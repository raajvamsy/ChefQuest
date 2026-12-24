"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Camera, Check, List, Loader2, Pause, Play, RotateCcw, Sun, SunDim, X } from "lucide-react";
import type { Recipe } from "@/server/recipes";
import { Sheet } from "@/components/ui/sheet";
import { Stepper } from "@/components/ui/stepper";
import { Button } from "@/components/ui/button";
import { finishCooking, saveStep, startCooking } from "@/app/actions";
import { scaleIngredient } from "@/lib/recipe-utils";

type Timer = { step: number; label: string; total: number; endsAt: number | null; left: number; done: boolean };
type Check = { verdict: "looks-good" | "not-yet" | "unsure"; message: string } | { error: string };

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.round(s % 60))).padStart(2, "0")}`;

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

export function CookMode({ recipe, servings, resume, signedIn }: { recipe: Recipe; servings: number; resume: { id: string; step: number } | null; signedIn: boolean }) {
  const router = useRouter();
  const total = recipe.steps.length;
  const key = `cq-cook-${recipe.id}`;
  // -1 is "Get ready". total is "Done".
  const [step, setStep] = useState<number>(resume ? resume.step : -1);
  const [sessionId, setSessionId] = useState<string | null>(resume?.id ?? null);
  const [timers, setTimers] = useState<Record<number, Timer>>({});
  const [, tick] = useState(0);
  const [sheet, setSheet] = useState<null | "ingredients" | "exit">(null);
  const [gathered, setGathered] = useState<number[]>([]);
  const [awake, setAwake] = useState<"on" | "off" | "unsupported">("off");
  const [check, setCheck] = useState<Check | null>(null);
  const [checking, setChecking] = useState(false);
  const [alert, setAlert] = useState<string | null>(null);
  const [eaten, setEaten] = useState(1);
  const [saving, startSave] = useTransition();
  const lock = useRef<WakeLockSentinel | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const f = servings / (recipe.servings || 1);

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

  return (
    <div className="on-dark min-h-dvh bg-night text-white">
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col pt-[max(8px,env(safe-area-inset-top))]">
        <header className="flex items-center px-1">
          <button aria-label="Stop cooking" onClick={() => setSheet("exit")} className="grid size-12 place-items-center rounded-full hover:bg-night-2"><X size={26} /></button>
          <div className="flex-1 text-center">
            <p className="text-base font-semibold leading-tight">{recipe.title}</p>
            <p className="text-sm text-night-mute">{step < 0 ? "Get ready" : step >= total ? "Done" : `Step ${step + 1} of ${total}`}</p>
          </div>
          <button aria-label="All ingredients" onClick={() => setSheet("ingredients")} className="grid size-12 place-items-center rounded-full hover:bg-night-2"><List size={26} /></button>
        </header>
        <div className="flex gap-1.5 px-5 pt-3" aria-hidden>
          {recipe.steps.map((_, n) => <i key={n} className={`h-1.5 flex-1 rounded-full ${n < step ? "bg-[#7fb89a]" : n === step ? "bg-white" : "bg-[#5a8371]"}`} />)}
        </div>

        {alert && (
          <div role="alert" className="mx-5 mt-4 flex items-center gap-3 rounded-ctl bg-haldi px-4 py-2 text-ink">
            <b className="flex-1 text-base">{alert}</b>
            <button onClick={() => setAlert(null)} className="min-h-11 px-2 font-semibold">OK</button>
          </div>
        )}

        <main className="flex-1 px-5 pb-40">
          {step < 0 && (
            <section className="pt-7">
              <h1 className="text-3xl">Get ready</h1>
              <p className="mt-2 text-base text-night-mute">Put these out before you start. Tap each one as you go. Cooking for {servings}.</p>
              <ul className="mt-5 space-y-2">
                {recipe.ingredients.map((ing, n) => {
                  const on = gathered.includes(n);
                  return (
                    <li key={n}>
                      <button onClick={() => setGathered(on ? gathered.filter((x) => x !== n) : [...gathered, n])} aria-pressed={on}
                        className={`flex min-h-14 w-full items-center gap-3 rounded-ctl px-4 text-left text-base ${on ? "bg-night-2 text-night-mute" : "bg-night-2"}`}>
                        <span className={`grid size-6 shrink-0 place-items-center rounded-md border-2 ${on ? "border-[#7fb89a] bg-[#7fb89a] text-night" : "border-night-mute"}`}>{on && <Check size={16} strokeWidth={3} />}</span>
                        <span className={`flex-1 ${on ? "line-through" : ""}`}>{ing.item}</span>
                        <b className="font-bold text-haldi tabular">{scaleIngredient(ing, f)}</b>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {recipe.equipment.length > 0 && <p className="mt-5 text-base text-night-mute">You’ll also need: {recipe.equipment.join(", ")}.</p>}
            </section>
          )}

          {s && (
            <section className="pt-7" aria-live="polite">
              <p className="text-base font-bold text-haldi">Step {step + 1}</p>
              <p className="mt-2 font-display text-step font-semibold">{s.text}</p>

              {s.uses && s.uses.length > 0 && (
                <div className="mt-6">
                  <h2 className="font-sans text-sm font-semibold text-night-mute">You need</h2>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {s.uses.filter((n) => recipe.ingredients[n]).map((n) => {
                      const ing = recipe.ingredients[n];
                      return <li key={n} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-night-2 px-3.5 text-base"><b className="text-haldi">{scaleIngredient(ing, f)}</b>{ing.item}</li>;
                    })}
                  </ul>
                </div>
              )}

              {s.timerSeconds ? (
                <div className="mt-6 flex items-center gap-4 rounded-card bg-night-2 p-4">
                  <div className="flex-1">
                    <p className="text-sm text-night-mute">{s.timerLabel || "Timer"}</p>
                    <p className="font-display text-timer font-bold tabular" role="timer" aria-live="off">{fmt(t ? leftOf(t) : s.timerSeconds)}</p>
                    {t?.done && <p className="text-sm font-semibold text-haldi">Time’s up</p>}
                  </div>
                  {!t || t.done ? (
                    <Button variant="haldi" onClick={() => startTimer(step)} icon={<Play size={18} fill="currentColor" />}>{t?.done ? "Again" : "Start timer"}</Button>
                  ) : t.endsAt ? (
                    <div className="flex gap-2">
                      <button onClick={() => addMinute(step)} className="min-h-14 rounded-ctl bg-night-line px-3 text-base font-semibold">+1 min</button>
                      <Button variant="haldi" onClick={() => pauseTimer(step)} icon={<Pause size={18} fill="currentColor" />}>Pause</Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button aria-label="Reset timer" onClick={() => resetTimer(step)} className="grid size-14 place-items-center rounded-ctl bg-night-line"><RotateCcw size={22} /></button>
                      <Button variant="haldi" onClick={() => startTimer(step)} icon={<Play size={18} fill="currentColor" />}>Resume</Button>
                    </div>
                  )}
                </div>
              ) : null}

              {s.visualCheck && (
                <div className="mt-4">
                  <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" id="photo" onChange={(e) => onPhoto(e.target.files?.[0])} />
                  <label htmlFor="photo" className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-ctl px-1 text-base font-semibold">
                    {checking ? <Loader2 size={22} className="animate-spin text-haldi" /> : <Camera size={22} className="text-haldi" />}
                    {checking ? "Checking your photo…" : "Not sure? Check with a photo"}
                  </label>
                  {check && (
                    <div className={`mt-2 rounded-ctl p-4 text-base ${"error" in check ? "bg-night-2" : check.verdict === "looks-good" ? "bg-[#1f5c40]" : "bg-[#4a3a12]"}`}>
                      {"error" in check ? check.error : (<><b className="block">{check.verdict === "looks-good" ? "Looks right" : check.verdict === "not-yet" ? "Not quite yet" : "I can’t tell from this photo"}</b>{check.message}</>)}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {step >= total && (
            <section className="pt-10 text-center">
              <div className="mx-auto grid size-20 place-items-center rounded-full bg-haldi text-ink"><Check size={40} strokeWidth={3} /></div>
              <h1 className="mt-5 text-3xl">Enjoy your {recipe.title.toLowerCase()}</h1>
              {signedIn && recipe.nutrition ? (
                <>
                  <p className="mt-3 text-base text-night-mute">How many servings did you eat? This adds it to your week in Profile.</p>
                  <div className="mt-5 flex justify-center rounded-ctl"><div className="rounded-ctl bg-white text-ink"><Stepper label="Servings eaten" value={eaten} onChange={setEaten} max={servings} /></div></div>
                </>
              ) : <p className="mt-3 text-base text-night-mute">Nice work. Sign in next time to keep a history of what you cook.</p>}
            </section>
          )}
        </main>

        <footer className="safe-b fixed inset-x-0 bottom-0 bg-gradient-to-t from-night from-70% to-transparent pt-6">
          <div className="mx-auto max-w-xl px-5">
            {running.length > 0 && (
              <div className="mb-3 flex gap-2 overflow-x-auto" aria-label="Other timers">
                {running.map((rt) => (
                  <button key={rt.step} onClick={() => go(rt.step)} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-night-2 px-4 text-sm">
                    <span className="size-2 rounded-full bg-haldi" aria-hidden />{rt.label}<b className="tabular">{fmt(leftOf(rt))}</b>
                  </button>
                ))}
              </div>
            )}
            {awake === "off" ? (
              <button onClick={requestLock} className="mb-1 flex min-h-11 items-center gap-2 text-cap font-semibold text-haldi"><SunDim size={16} aria-hidden />Screen may turn off. Tap to keep it on.</button>
            ) : (
              <p className="mb-2 flex items-center gap-2 text-cap text-night-mute">
                <Sun size={16} aria-hidden />{awake === "on" ? "Screen stays on while you cook" : "Your browser may turn the screen off. Tap the screen now and then."}
              </p>
            )}
            <div className="flex gap-3">
              {step > -1 && step < total + 1 && (
                <button aria-label="Previous step" onClick={() => go(step - 1)} className="grid size-16 shrink-0 place-items-center rounded-[18px] bg-night-2 hover:bg-night-line"><ArrowLeft size={28} /></button>
              )}
              {step < total ? (
                <Button variant="light" size="xl" full onClick={() => go(step + 1)} icon={null}>
                  {step < 0 ? "Start step 1" : step === total - 1 ? "Finish" : "Next step"}<ArrowRight size={24} aria-hidden />
                </Button>
              ) : (
                <Button variant="haldi" size="xl" full disabled={saving} onClick={() => startSave(async () => {
                  if (sessionId) await finishCooking(sessionId, signedIn && recipe.nutrition ? eaten : 0);
                  try { localStorage.removeItem(key); } catch {}
                  router.push(signedIn ? "/profile" : "/home");
                })}>{signedIn && recipe.nutrition ? "Save and finish" : "Finish"}</Button>
              )}
            </div>
          </div>
        </footer>
      </div>

      <Sheet dark open={sheet === "ingredients"} onClose={() => setSheet(null)} title={`Ingredients for ${servings}`}>
        <ul>
          {recipe.ingredients.map((ing, n) => (
            <li key={n} className="flex min-h-12 items-center justify-between gap-4 border-b border-night-line text-base">
              <span>{ing.item}</span><b className="text-haldi tabular">{scaleIngredient(ing, f)}</b>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet dark open={sheet === "exit"} onClose={() => setSheet(null)} title="Stop cooking?">
        <p className="text-base text-night-mute">Your place and any running timers will be cleared.</p>
        <div className="mt-6 flex flex-col gap-3">
          <Button variant="light" full onClick={() => setSheet(null)}>Keep cooking</Button>
          <Button variant="secondary" full className="!bg-night-2 !text-white" onClick={exit}>Stop cooking</Button>
        </div>
      </Sheet>
    </div>
  );
}
