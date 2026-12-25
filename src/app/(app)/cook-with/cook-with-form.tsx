"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Plus, Search, X } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { DietMark } from "@/components/ui/diet-mark";
import { DEFAULT_UTENSILS, PANTRY, PANTRY_KEY, TIMES, UTENSILS } from "@/lib/pantry";

type Diet = "veg" | "egg" | "non-veg";
const dietLine = { veg: "Vegetarian recipes only", egg: "Vegetarian and egg recipes", "non-veg": "All recipes" } as const;

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-4 text-base transition-colors ${on ? "border-leaf bg-leaf-tint font-semibold text-ink" : "border-line bg-white hover:border-control"}`}>
      {on ? <Check size={16} strokeWidth={3} className="text-leaf" aria-hidden /> : <Plus size={16} className="text-mute" aria-hidden />}
      {children}
    </button>
  );
}

export function CookWithForm({ diet }: { diet: Diet | null }) {
  const router = useRouter();
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [items, setItems] = useState<string[]>([]);
  const [tools, setTools] = useState<string[]>(DEFAULT_UTENSILS);
  const [minutes, setMinutes] = useState(0);
  const [q, setQ] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PANTRY_KEY) || "null");
      // Restoring from localStorage has to wait until after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) { setItems(saved.items ?? []); setTools(saved.tools ?? DEFAULT_UTENSILS); setMinutes(saved.minutes ?? 0); }
    } catch {}
  }, []);
  useEffect(() => { try { localStorage.setItem(PANTRY_KEY, JSON.stringify({ items, tools, minutes })); } catch {} }, [items, tools, minutes]);

  const has = (v: string) => items.some((i) => i.toLowerCase() === v.toLowerCase());
  const toggle = (v: string) => setItems((xs) => (xs.some((i) => i.toLowerCase() === v.toLowerCase()) ? xs.filter((i) => i.toLowerCase() !== v.toLowerCase()) : [...xs, v]));
  const toggleTool = (v: string) => setTools((xs) => (xs.includes(v) ? xs.filter((x) => x !== v) : [...xs, v]));

  const term = q.trim().toLowerCase();
  const groups = useMemo(() => PANTRY.map((g) => ({ ...g, items: g.items.filter((i) => !term || i.toLowerCase().includes(term)) })).filter((g) => g.items.length), [term]);
  const known = PANTRY.some((g) => g.items.some((i) => i.toLowerCase() === term));
  const custom = items.filter((i) => !PANTRY.some((g) => g.items.some((x) => x.toLowerCase() === i.toLowerCase())));

  function addTerm() {
    const v = q.trim();
    if (!v) return;
    const exact = PANTRY.flatMap((g) => g.items).find((i) => i.toLowerCase() === term);
    const only = groups.length === 1 && groups[0].items.length === 1 ? groups[0].items[0] : null;
    const pick = exact ?? only ?? v.charAt(0).toUpperCase() + v.slice(1);
    if (!has(pick)) toggle(pick);
    setQ("");
  }

  function go() {
    const p = new URLSearchParams({ i: items.join(","), u: tools.join(",") });
    if (minutes) p.set("t", String(minutes));
    router.push(`/cook-with/results?${p}`);
  }

  const titles = ["What ingredients do you have?", "What can you cook with?", "How much time do you have?"];
  const next = stage === 0
    ? { label: items.length < 2 ? `Pick ${2 - items.length} more` : `Next: utensils`, disabled: items.length < 2, run: () => setStage(1) }
    : stage === 1
      ? { label: tools.length ? "Next: time" : "Pick at least one", disabled: !tools.length, run: () => setStage(2) }
      : { label: `Show recipes`, disabled: false, run: go };

  return (
    <div className="pt-2 lg:pt-6">
      <div className="flex items-center gap-2">
        {stage === 0
          ? <Link href="/home" aria-label="Back" className="-ml-3 grid size-12 place-items-center rounded-full hover:bg-surface"><ArrowLeft size={24} /></Link>
          : <IconButton label="Back" className="-ml-3" onClick={() => setStage((s) => (s - 1) as 0 | 1)}><ArrowLeft size={24} /></IconButton>}
        <ol className="flex flex-1 gap-1.5" aria-label={`Step ${stage + 1} of 3`}>
          {[0, 1, 2].map((n) => <li key={n} className={`h-1.5 flex-1 rounded-full ${n <= stage ? "bg-leaf" : "bg-line"}`} />)}
        </ol>
        <span className="w-16 text-right text-sm font-semibold text-mute">{stage + 1} of 3</span>
      </div>

      <h1 className="mt-5 text-3xl lg:text-4xl">{titles[stage]}</h1>

      {stage === 0 && (
        <>
          <p className="mt-2 text-base text-mute">Pick 2 or more. Salt, oil and basic spices are already counted.</p>
          <form onSubmit={(e) => { e.preventDefault(); addTerm(); }} className="relative mt-5">
            <label htmlFor="ing" className="sr-only">Find or add an ingredient</label>
            <Search size={20} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-mute" aria-hidden />
            <input id="ing" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find or add an ingredient" autoComplete="off"
              className="h-14 w-full rounded-full border-2 border-transparent bg-surface pl-13 pr-5 text-[17px] outline-none placeholder:text-mute focus:border-leaf focus:bg-white" />
          </form>
          {term && !known && <button onClick={addTerm} className="mt-2 inline-flex min-h-11 items-center gap-2 px-1 text-base font-semibold text-leaf"><Plus size={18} aria-hidden />Add “{q.trim()}”</button>}

          {items.length > 0 && (
            <div className="mt-5 rounded-card bg-leaf-tint p-4">
              <div className="flex items-center justify-between">
                <p className="text-base font-semibold">You have {items.length}</p>
                <button onClick={() => setItems([])} className="min-h-11 px-1 text-sm font-semibold text-leaf">Clear all</button>
              </div>
              <ul className="mt-2 flex flex-wrap gap-2" aria-label="Your ingredients">
                {items.map((i) => (
                  <li key={i}>
                    <button onClick={() => toggle(i)} aria-label={`Remove ${i}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-3.5 text-base shadow-card">
                      {i}<X size={16} className="text-mute" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:gap-x-10">
            {groups.map((g) => (
              <section key={g.group} aria-labelledby={`g-${g.group}`}>
                <h2 id={`g-${g.group}`} className="font-sans text-sm font-semibold text-mute">{g.group}</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {g.items.map((i) => <Chip key={i} on={has(i)} onClick={() => toggle(i)}>{i}</Chip>)}
                </div>
              </section>
            ))}
            {custom.length > 0 && !term && (
              <section>
                <h2 className="font-sans text-sm font-semibold text-mute">Added by you</h2>
                <div className="mt-2 flex flex-wrap gap-2">{custom.map((i) => <Chip key={i} on onClick={() => toggle(i)}>{i}</Chip>)}</div>
              </section>
            )}
          </div>
        </>
      )}

      {stage === 1 && (
        <>
          <p className="mt-2 text-base text-mute">Recipes will only use what you pick here.</p>
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {UTENSILS.map((u) => {
              const on = tools.includes(u);
              return (
                <button key={u} onClick={() => toggleTool(u)} aria-pressed={on}
                  className={`flex min-h-16 items-center gap-3 rounded-tile border-2 px-4 text-left text-base ${on ? "border-leaf bg-leaf-tint font-semibold" : "border-transparent bg-white shadow-card"}`}>
                  <span className={`grid size-6 shrink-0 place-items-center rounded-md border-2 ${on ? "border-leaf bg-leaf text-white" : "border-control"}`}>{on && <Check size={14} strokeWidth={3} />}</span>
                  {u}
                </button>
              );
            })}
          </div>
        </>
      )}

      {stage === 2 && (
        <>
          <p className="mt-2 text-base text-mute">Including chopping and prep.</p>
          <div role="radiogroup" aria-label="Time" className="mt-6 flex flex-wrap gap-2">
            {TIMES.map((t) => (
              <button key={t.value} role="radio" aria-checked={minutes === t.value} onClick={() => setMinutes(t.value)}
                className={`min-h-12 rounded-full border-2 px-5 text-base ${minutes === t.value ? "border-leaf bg-leaf-tint font-semibold" : "border-line bg-white hover:border-control"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="mt-8 rounded-card bg-surface p-4">
            <p className="text-sm font-semibold text-mute">Your recipes will use</p>
            <p className="mt-1 text-base">{items.join(", ")}</p>
            <p className="mt-3 text-sm font-semibold text-mute">Cooked with</p>
            <p className="mt-1 text-base">{tools.join(", ")}</p>
            <Link href="/onboarding?edit=1" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm text-mute hover:text-ink">
              {diet && <DietMark diet={diet} size={16} />}{diet ? dietLine[diet] : "All recipes"}<span className="font-semibold text-leaf">Change</span>
            </Link>
          </div>
        </>
      )}

      <div className="h-28 lg:h-0" />
      <div className="fixed inset-x-0 bottom-[84px] z-30 bg-gradient-to-t from-white via-white/95 to-white/0 px-5 pb-3 pt-6 lg:sticky lg:bottom-0 lg:mt-8 lg:px-0 lg:pb-6 lg:pt-8">
        <div className="mx-auto max-w-xl lg:mx-0 lg:max-w-sm">
          <Button full disabled={next.disabled} onClick={next.run}>{next.label}{!next.disabled && <ArrowRight size={20} aria-hidden />}</Button>
        </div>
      </div>
    </div>
  );
}
