"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Bell, Camera, Check, CircleAlert, List, Loader2, Pause, Play, RotateCcw, ShoppingBasket, Sun, SunDim, X } from "lucide-react";
import type { Recipe } from "@/server/recipes";
import { Sheet } from "@/components/ui/sheet";
import { Stepper } from "@/components/ui/stepper";
import { Button, IconButton } from "@/components/ui/button";
import { RecipeImage } from "@/components/recipe-image";
import { addGrocery, finishCooking, saveStep, startCooking } from "@/app/actions";
import { DishPhotoPicker } from "@/components/dish-photo-picker";
import { useToast } from "@/components/ui/toast";
import { scaleIngredient } from "@/lib/recipe-utils";

type Timer = { step: number; label: string; total: number; endsAt: number | null; left: number; done: boolean };
type Check = { verdict: "looks-good" | "not-yet" | "unsure"; message: string } | { error: string };

const spoken = (s: number) => (s < 60 ? `${s} sec` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} sec` : `${s / 60} min`);
const fmt = (s: number) => { const n = Math.max(0, Math.round(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };

function beep() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; g.gain.value = 0.2; o.connect(g); g.connect(ctx.destination);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
    navigator.vibrate?.([300, 150, 300]);
  } catch {}
}

async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

export function CookMode({ recipe, servings, resume, signedIn, photosEnabled = true }: { recipe: Recipe; servings: number; resume: { id: string; step: number } | null; signedIn: boolean; photosEnabled?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const total = recipe.steps.length;
  const key = `cq-cook-${recipe.id}`;
  // -1 is "Get ready". total is "Done".
  const [step, setStep] = useState<number>(resume ? resume.step : -1);
  const [sessionId, setSessionId] = useState<string | null>(resume?.id ?? null);
  const [timers, setTimers] = useState<Record<number, Timer>>({});
  const [, tick] = useState(0);
  const [sheet, setSheet] = useState<null | "ingredients" | "exit" | "missing">(null);
  const [gathered, setGathered] = useState<number[]>([]);
  const [awake, setAwake] = useState<"on" | "off" | "unsupported">("off");
  const [check, setCheck] = useState<Check | null>(null);
  const [checking, setChecking] = useState(false);
  const [alert, setAlert] = useState<string | null>(null);
  const [eaten, setEaten] = useState(1);
  const [saving, startSave] = useTransition();
  const [adding, startAdd] = useTransition();
  const lock = useRef<WakeLockSentinel | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const f = servings / (recipe.servings || 1);
  // On Get ready, a ticked item is one they have. Unticked items are flagged in the steps that use them.
  const missing = recipe.ingredients.map((_, n) => n).filter((n) => !gathered.includes(n));
  const startCookingSteps = () => (missing.length > 0 ? setSheet("missing") : go(0));
  function addMissingToList() {
    if (!signedIn) { toast("Sign in to keep a grocery list"); return; }
    startAdd(async () => {
      for (const n of missing) await addGrocery(recipe.ingredients[n].item);
      toast(`Added ${missing.length} ${missing.length === 1 ? "item" : "items"} to your grocery list`);
    });
  }

  // Restore progress after a reload.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (saved && Date.now() - saved.at < 6 * 3600_000) {
        if (!resume) setStep(saved.step);
        setTimers(saved.timers ?? {});
        setGathered(saved.gathered ?? []);
      }
    } catch {}
  }, [key, resume]);

  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify({ step, timers, gathered, at: Date.now() })); } catch {}
  }, [key, step, timers, gathered]);

  // Start a session on the server once, for history and "Continue cooking".
  useEffect(() => {
    if (!signedIn || sessionId) return;
    startCooking(recipe.id, servings).then((r) => { if (r.ok && r.sessionId) setSessionId(String(r.sessionId)); });
  }, [signedIn, sessionId, recipe.id, servings]);

  useEffect(() => {
    if (!sessionId || step < 0 || step >= total) return;
    const t = setTimeout(() => saveStep(sessionId, step), 600);
    return () => clearTimeout(t);
  }, [sessionId, step, total]);

  // Keep the screen awake while cooking.
  const requestLock = useCallback(async () => {
    if (!("wakeLock" in navigator)) { setAwake("unsupported"); return; }
    try {
      lock.current = await navigator.wakeLock.request("screen");
      setAwake("on");
      lock.current.addEventListener("release", () => setAwake("off"));
    } catch { setAwake("off"); }
  }, []);
  useEffect(() => {
    requestLock();
    const onVis = () => document.visibilityState === "visible" && requestLock();
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); lock.current?.release().catch(() => {}); };
  }, [requestLock]);

  // Timers run off deadlines, so they stay right if the phone sleeps or the tab is in the background.
  useEffect(() => {
    const id = setInterval(() => {
      tick((n) => n + 1);
      setTimers((ts) => {
        let changed = false;
        const next = { ...ts };
        for (const k of Object.keys(next)) {
          const t = next[+k];
          if (t.endsAt && !t.done && Date.now() >= t.endsAt) {
            next[+k] = { ...t, done: true, endsAt: null, left: 0 };
            changed = true;
            beep();
            setAlert(`${t.label} is done`);
          }
        }
        return changed ? next : ts;
      });
    }, 500);
    return () => clearInterval(id);
  }, []);

  const leftOf = (t: Timer) => (t.endsAt ? Math.max(0, (t.endsAt - Date.now()) / 1000) : t.left);
  const startTimer = (n: number) => {
    const s = recipe.steps[n];
    const cur = timers[n];
    const left = cur && !cur.done ? cur.left : s.timerSeconds ?? 60;
    setTimers({ ...timers, [n]: { step: n, label: s.timerLabel || `Step ${n + 1}`, total: s.timerSeconds ?? 60, endsAt: Date.now() + left * 1000, left, done: false } });
  };
  const pauseTimer = (n: number) => { const t = timers[n]; setTimers({ ...timers, [n]: { ...t, left: leftOf(t), endsAt: null } }); };
  const resetTimer = (n: number) => { const { [n]: _, ...rest } = timers; void _; setTimers(rest); };
  const addMinute = (n: number) => { const t = timers[n]; setTimers({ ...timers, [n]: t.endsAt ? { ...t, endsAt: t.endsAt + 60_000 } : { ...t, left: t.left + 60, done: false } }); };

  const go = useCallback((n: number) => { setCheck(null); setStep(Math.max(-1, Math.min(total, n))); window.scrollTo({ top: 0 }); }, [total]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (sheet) return; if (e.key === "ArrowRight") go(step + 1); if (e.key === "ArrowLeft") go(step - 1); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [go, step, sheet]);

  const running = useMemo(() => Object.values(timers).filter((t) => t.endsAt && t.step !== step), [timers, step]);

  async function onPhoto(file?: File) {
    if (!file) return;
    setChecking(true); setCheck(null);
    try {
      const image = await shrink(file);
      const res = await fetch("/api/check-photo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ step: recipe.steps[step].text, image }) });
      const data = await res.json();
      setCheck(res.ok ? data : { error: res.status === 503 ? "Photo checks aren’t set up yet." : "I couldn’t check that photo. Try again in good light." });
    } catch {
      setCheck({ error: "I couldn’t check that photo. Try again in good light." });
    } finally {
      setChecking(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function exit() { try { localStorage.removeItem(key); } catch {} router.push(`/recipes/${recipe.id}`); }

  const s = step >= 0 && step < total ? recipe.steps[step] : null;
  const t = s ? timers[step] : undefined;

  const stepLabel = step < 0 ? "Get ready" : step >= total ? "Done" : `Step ${step + 1} of ${total}`;
  const ring = t && s?.timerSeconds ? 1 - leftOf(t) / (t.total || s.timerSeconds) : 0;

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start lg:gap-12 lg:px-8 lg:pt-8">
        <aside className="relative lg:sticky lg:top-8">
          <RecipeImage src={recipe.imageUrl} alt="" title={recipe.imageQuery || recipe.title} className="h-44 w-full lg:h-56 lg:rounded-card lg:shadow-card" priority />
          <div className="absolute inset-x-4 top-[max(12px,env(safe-area-inset-top))] flex justify-between lg:top-3 lg:inset-x-3">
            <IconButton label="Stop cooking" tone="float" onClick={() => setSheet("exit")}><X size={24} /></IconButton>
            <IconButton label="All ingredients" tone="float" onClick={() => setSheet("ingredients")} className="lg:hidden"><List size={24} /></IconButton>
          </div>
          <div className="hidden lg:block">
            <p className="mt-5 font-display text-xl font-semibold">{recipe.title}</p>
            <p className="text-sm text-mute">Cooking for {servings}</p>
            {step >= 0 && <h2 className="mt-5 font-sans text-sm font-semibold text-mute">Ingredients</h2>}
            {step >= 0 && <ul className="mt-2 max-h-[calc(100dvh-32rem)] divide-y divide-line overflow-y-auto rounded-tile bg-surface px-4">
              {recipe.ingredients.map((ing, n) => (
                <li key={n} className="flex min-h-11 items-center justify-between gap-3 py-1.5 text-base">
                  <span className="flex items-center gap-2">{ing.item}{step >= 0 && missing.includes(n) && <span className="rounded-full bg-warn-tint px-2 py-0.5 text-cap font-semibold text-warn">Missing</span>}</span>
                  <b className="shrink-0 tabular">{scaleIngredient(ing, f)}</b>
                </li>
              ))}
            </ul>}
          </div>
        </aside>

        <div className="relative -mt-7 flex-1 rounded-t-sheet bg-bg px-5 pb-44 pt-5 lg:mt-0 lg:rounded-none lg:px-0 lg:pt-0">
          <p className="text-center text-sm font-semibold text-mute lg:hidden">{recipe.title}</p>
          <h1 className="sr-only">{stepLabel}</h1>
          <ol className="mt-3 flex justify-center gap-1.5 overflow-x-auto pb-1 lg:mt-0 lg:justify-start" aria-label={stepLabel}>
            {recipe.steps.map((_, n) => (
              <li key={n} aria-current={n === step ? "step" : undefined}>
                <button onClick={() => go(n)} aria-label={`Go to step ${n + 1}`}
                  className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold tabular ${n < step ? "bg-leaf-tint text-leaf" : n === step ? "bg-leaf text-white shadow-cta" : "border-[1.5px] border-line text-mute hover:bg-surface"}`}>
                  {n < step ? <Check size={16} strokeWidth={3} aria-hidden /> : n + 1}
                </button>
              </li>
            ))}
          </ol>

          {alert && (
            <div role="alert" className="mt-4 flex items-center gap-3 rounded-tile border-2 border-leaf bg-leaf-tint px-4 py-2">
              <Bell size={20} className="text-leaf" aria-hidden />
              <b className="flex-1 text-base">{alert}</b>
              <button onClick={() => setAlert(null)} className="min-h-11 px-2 font-semibold text-leaf">OK</button>
            </div>
          )}

          <main>
            {step < 0 && (
              <section className="pt-6">
                <h2 className="text-3xl">What do you have?</h2>
                <p className="mt-2 text-base text-mute">Tick each item you have ready. Anything you leave unticked is marked as missing in the steps that use it. Cooking for {servings}.</p>
                <ul className="mt-5 grid gap-2.5 lg:grid-cols-2">
                  {recipe.ingredients.map((ing, n) => {
                    const on = gathered.includes(n);
                    return (
                      <li key={n}>
                        <button onClick={() => setGathered((g) => (g.includes(n) ? g.filter((x) => x !== n) : [...g, n]))} aria-pressed={on}
                          className={`flex min-h-14 w-full items-center gap-3 rounded-tile border-2 px-4 text-left text-base ${on ? "border-leaf bg-leaf-tint" : "border-transparent bg-white shadow-card"}`}>
                          <span className={`grid size-6 shrink-0 place-items-center rounded-md border-2 ${on ? "border-leaf bg-leaf text-white" : "border-control"}`}>{on && <Check size={14} strokeWidth={3} />}</span>
                          <span className="flex-1">{ing.item}</span>
                          <b className="font-bold tabular">{scaleIngredient(ing, f)}</b>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-base text-mute" aria-live="polite">{missing.length === 0 ? "You have everything." : `${recipe.ingredients.length - missing.length} of ${recipe.ingredients.length} ticked`}</p>
                  {missing.length > 0 && <button onClick={() => setGathered(recipe.ingredients.map((_, n) => n))} className="min-h-11 px-1 text-base font-semibold text-leaf">I have everything</button>}
                </div>
                {recipe.equipment.length > 0 && <p className="mt-3 text-base text-mute">You’ll also need: {recipe.equipment.join(", ")}.</p>}
              </section>
            )}

            {s && (
              <section className="pt-6 lg:max-w-2xl" aria-live="polite">
                <p className="text-sm font-bold text-leaf">{stepLabel}</p>
                <p className="mt-1.5 font-display text-step font-semibold">{s.text}</p>

                {s.uses && s.uses.length > 0 && (
                  <div className="mt-6">
                    <h2 className="font-sans text-sm font-semibold text-mute">You need</h2>
                    <ul className="mt-2 divide-y divide-line rounded-tile bg-surface px-4">
                      {s.uses.filter((n) => recipe.ingredients[n]).map((n) => {
                        const ing = recipe.ingredients[n];
                        const gone = missing.includes(n);
                        return (
                          <li key={n} className="flex min-h-12 items-center justify-between gap-3 py-2 text-base">
                            <span className={`flex items-center gap-2 ${gone ? "text-mute" : ""}`}>{ing.item}{gone && <span className="rounded-full bg-warn-tint px-2 py-0.5 text-cap font-semibold text-warn">Missing</span>}</span>
                            <b className="tabular">{scaleIngredient(ing, f)}</b>
                          </li>
                        );
                      })}
                    </ul>
                    {s.uses.some((n) => missing.includes(n)) && (
                      <p className="mt-2 flex gap-2 rounded-tile bg-warn-tint p-3 text-base text-warn">
                        <CircleAlert size={20} className="mt-0.5 shrink-0" aria-hidden />
                        <span className="text-ink">You marked {s.uses.filter((n) => missing.includes(n)).map((n) => recipe.ingredients[n].item.split(",")[0].toLowerCase()).join(" and ")} as missing. Leave {s.uses.filter((n) => missing.includes(n)).length > 1 ? "them" : "it"} out of this step, or use something similar you have.</span>
                      </p>
                    )}
                  </div>
                )}

                {s.timerSeconds ? (
                  <div className={`mt-4 rounded-card p-4 ${t && t.endsAt ? "border-2 border-leaf bg-leaf-tint" : "bg-white shadow-card"}`}>
                    <div className="flex items-center gap-4">
                      <div className="relative grid size-20 shrink-0 place-items-center">
                        <svg viewBox="0 0 80 80" className="pointer-events-none absolute inset-0 -rotate-90" aria-hidden>
                          <circle cx="40" cy="40" r="35" fill="none" strokeWidth="6" className={t && t.endsAt ? "stroke-white" : "stroke-surface"} />
                          <circle cx="40" cy="40" r="35" fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-leaf transition-[stroke-dashoffset] duration-500" strokeDasharray={220} strokeDashoffset={220 * (1 - ring)} />
                        </svg>
                        {t && t.endsAt ? (
                          <button aria-label="Pause timer" onClick={() => pauseTimer(step)} className="grid size-14 place-items-center rounded-full bg-leaf text-white shadow-cta"><Pause size={24} fill="currentColor" /></button>
                        ) : (
                          <button aria-label={t && !t.done ? "Resume timer" : "Start timer"} onClick={() => startTimer(step)} className="grid size-14 place-items-center rounded-full bg-leaf text-white shadow-cta"><Play size={24} fill="currentColor" /></button>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-mute">{s.timerLabel || "Timer"}{" · "}<span className={t && t.endsAt ? "text-leaf" : ""}>{t?.done ? "Time’s up" : t?.endsAt ? "Running" : t ? "Paused" : "Not started"}</span></p>
                        <p className="font-display text-timer font-bold tabular" role="timer" aria-live="off">{fmt(t ? leftOf(t) : s.timerSeconds)}</p>
                      </div>
                    </div>
                    {!t || t.done ? (
                      <Button variant="secondary" full className="mt-4 text-leaf" onClick={() => startTimer(step)} icon={<Play size={20} fill="currentColor" />}>
                        {t?.done ? "Start again" : `Start ${spoken(s.timerSeconds)} timer`}
                      </Button>
                    ) : (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {t.endsAt
                          ? <button onClick={() => pauseTimer(step)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-base font-semibold shadow-card"><Pause size={16} aria-hidden />Pause</button>
                          : <button onClick={() => startTimer(step)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-leaf px-4 text-base font-semibold text-white"><Play size={16} fill="currentColor" aria-hidden />Resume</button>}
                        <button onClick={() => addMinute(step)} className="min-h-11 rounded-full bg-white px-4 text-base font-semibold shadow-card">+1 min</button>
                        <button onClick={() => resetTimer(step)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-base font-semibold shadow-card"><RotateCcw size={16} aria-hidden />Reset</button>
                      </div>
                    )}
                    {t && t.endsAt && <p className="mt-3 text-sm text-mute">You can move to the next step. This timer keeps running and rings when it’s done.</p>}
                  </div>
                ) : null}

                <div className="mt-4">
                    <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" id="photo" onChange={(e) => onPhoto(e.target.files?.[0])} />
                    <label htmlFor="photo" className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-line px-4 text-base font-semibold hover:bg-surface">
                      {checking ? <Loader2 size={20} className="animate-spin text-leaf" /> : <Camera size={20} className="text-leaf" />}
                      {checking ? "Checking your photo…" : s.visualCheck ? "Not sure it’s right? Check with a photo" : "Check this step with a photo"}
                    </label>
                    {check && (
                      <div className={`mt-3 rounded-tile p-4 text-base ${"error" in check ? "bg-surface" : check.verdict === "looks-good" ? "bg-good-tint text-good" : "bg-warn-tint text-warn"}`}>
                        {"error" in check ? check.error : (<><b className="block">{check.verdict === "looks-good" ? "Looks right" : check.verdict === "not-yet" ? "Not quite yet" : "I can’t tell from this photo"}</b><span className="text-ink">{check.message}</span></>)}
                      </div>
                    )}
                </div>
              </section>
            )}

            {step >= total && (
              <section className="pt-8 text-center">
                <div className="mx-auto grid size-20 place-items-center rounded-full bg-leaf text-white shadow-cta"><Check size={40} strokeWidth={3} /></div>
                <h2 className="mt-5 text-3xl">Enjoy your {recipe.title.toLowerCase()}</h2>
                {signedIn && recipe.nutrition ? (
                  <>
                    <p className="mt-3 text-base text-mute">How many servings did you eat? This adds it to your week in Profile.</p>
                    <div className="mt-5 flex justify-center"><Stepper label="Servings eaten" value={eaten} onChange={setEaten} max={servings} /></div>
                  </>
                ) : <p className="mt-3 text-base text-mute">Nice work. Sign in next time to keep a history of what you cook.</p>}
                <DishPhotoPicker recipeId={recipe.id} signedIn={signedIn} enabled={photosEnabled} />
              </section>
            )}
          </main>
        </div>

        <footer className="safe-b fixed inset-x-0 bottom-0 bg-white/95 pt-3 shadow-[0_-6px_24px_-8px_rgb(39_45_47/0.14)] backdrop-blur">
          <div className="mx-auto max-w-xl px-5 lg:grid lg:max-w-6xl lg:grid-cols-[380px_minmax(0,1fr)] lg:gap-12 lg:px-8"><div className="hidden lg:block" /><div className="lg:max-w-2xl">
            {running.length > 0 && (
              <div className="mb-3 flex gap-2 overflow-x-auto" aria-label="Other timers">
                {running.map((rt) => (
                  <button key={rt.step} onClick={() => go(rt.step)} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-leaf-tint px-4 text-sm text-ink">
                    <span className="size-2 rounded-full bg-leaf" aria-hidden />{rt.label}<b className="tabular">{fmt(leftOf(rt))}</b>
                  </button>
                ))}
              </div>
            )}
            {awake === "off" ? (
              <button onClick={requestLock} className="mb-1 flex min-h-10 items-center gap-2 text-cap font-semibold text-leaf"><SunDim size={16} aria-hidden />Screen may turn off. Tap to keep it on.</button>
            ) : (
              <p className="mb-2 flex items-center gap-2 text-cap text-mute">
                <Sun size={16} aria-hidden />{awake === "on" ? "Screen stays on while you cook" : "Your browser may turn the screen off. Tap the screen now and then."}
              </p>
            )}
            <div className="flex gap-3">
              {step > -1 && step < total + 1 && (
                <button aria-label="Previous step" onClick={() => go(step - 1)} className="grid size-16 shrink-0 place-items-center rounded-full bg-surface hover:bg-surface-2"><ArrowLeft size={26} /></button>
              )}
              {step < total ? (
                <Button size="xl" full onClick={() => (step < 0 ? startCookingSteps() : go(step + 1))} icon={null}>
                  {step < 0 ? "Start step 1" : step === total - 1 ? "Finish" : "Next step"}<ArrowRight size={24} aria-hidden />
                </Button>
              ) : (
                <Button size="xl" full disabled={saving} onClick={() => startSave(async () => {
                  if (sessionId) await finishCooking(sessionId, signedIn && recipe.nutrition ? eaten : 0);
                  try { localStorage.removeItem(key); } catch {}
                  router.push(signedIn ? "/profile" : "/home");
                })}>{signedIn && recipe.nutrition ? "Save and finish" : "Finish"}</Button>
              )}
            </div>
          </div></div>
        </footer>
      </div>

      <Sheet open={sheet === "ingredients"} onClose={() => setSheet(null)} title={`Ingredients for ${servings}`}>
        <ul className="divide-y divide-line">
          {recipe.ingredients.map((ing, n) => (
            <li key={n} className="flex min-h-12 items-center justify-between gap-4 text-base">
              <span>{ing.item}</span><b className="tabular">{scaleIngredient(ing, f)}</b>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet open={sheet === "missing"} onClose={() => setSheet(null)} title={`${missing.length} ${missing.length === 1 ? "item isn’t" : "items aren’t"} ticked`}>
        <p className="text-base text-mute">I’ll mark these as missing in the steps that use them, so you can leave them out or swap in something similar.</p>
        <ul className="mt-4 divide-y divide-line rounded-tile bg-surface px-4">
          {missing.map((n) => <li key={n} className="flex min-h-12 items-center justify-between gap-3 py-2 text-base"><span>{recipe.ingredients[n].item}</span><b className="tabular">{scaleIngredient(recipe.ingredients[n], f)}</b></li>)}
        </ul>
        <div className="mt-6 flex flex-col gap-3">
          <Button full onClick={() => { setSheet(null); go(0); }}>Start without them</Button>
          <Button variant="secondary" full onClick={() => { setGathered(recipe.ingredients.map((_, n) => n)); setSheet(null); go(0); }}>I have them, start</Button>
          <Button variant="ghost" full disabled={adding} onClick={addMissingToList} icon={<ShoppingBasket size={20} />}>Add them to my grocery list</Button>
        </div>
      </Sheet>

      <Sheet open={sheet === "exit"} onClose={() => setSheet(null)} title="Stop cooking?">
        <p className="text-base text-mute">Your place and any running timers will be cleared.</p>
        <div className="mt-6 flex flex-col gap-3">
          <Button full onClick={() => setSheet(null)}>Keep cooking</Button>
          <Button variant="secondary" full onClick={exit}>Stop cooking</Button>
        </div>
      </Sheet>
    </div>
  );
}
