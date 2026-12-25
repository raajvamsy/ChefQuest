"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import type { Diet } from "@/server/db/schema";
import type { Prefs } from "@/server/prefs";
import { DietMark } from "@/components/ui/diet-mark";
import { Button } from "@/components/ui/button";
import { savePreferences } from "@/app/actions";
import { LANGUAGES, type Lang } from "@/lib/languages";

const DIETS: { v: Diet; t: string; d: string }[] = [
  { v: "veg", t: "Vegetarian", d: "No meat, fish or eggs" },
  { v: "egg", t: "Vegetarian with eggs", d: "Eggs are fine, no meat or fish" },
  { v: "non-veg", t: "Non-vegetarian", d: "Meat, fish and eggs" },
];
const CUISINES = ["Andhra", "Telangana", "Tamil", "Kerala", "Karnataka", "North Indian", "Punjabi", "Gujarati", "Bengali", "Maharashtrian", "Indo-Chinese", "Italian"];
const SKILLS = [
  { v: "new", t: "I’m new to cooking", d: "Explain every step simply" },
  { v: "home", t: "I cook at home often", d: "Normal instructions" },
  { v: "confident", t: "I’m confident", d: "Keep it short" },
] as const;

export function Onboarding({ initial, next, editing }: { initial: Prefs; next: string; editing: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState(0);
  const [diet, setDiet] = useState<Diet | null>(initial.diet);
  const [cuisines, setCuisines] = useState<string[]>(initial.cuisines);
  const [skill, setSkill] = useState<Prefs["skill"]>(initial.skill);
  const [language, setLanguage] = useState<Lang>(initial.language);
  const [pending, start] = useTransition();
  const finish = () => start(async () => {
    await savePreferences({ diet: diet ?? undefined, cuisines, skill: skill ?? undefined, language, onboarded: true });
    router.push(next);
    router.refresh();
  });

  const steps = [
    { title: "Which language should recipes be in?", body: "Dish names, ingredients and steps come in this language. Buttons and menus stay in English for now.", ok: true },
    { title: "What do you eat?", body: "We only suggest recipes that fit. You can change this later in Profile.", ok: Boolean(diet) },
    { title: "Which food do you cook most?", body: "Pick any. We use this for suggestions, never to hide recipes.", ok: true },
    { title: "How much cooking have you done?", body: "This sets how much detail the steps give you.", ok: Boolean(skill) },
  ];
  const cur = steps[q];
  const last = q === steps.length - 1;

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(12px,env(safe-area-inset-top))]">
      <div className="flex items-center gap-2">
        {q > 0 ? <button aria-label="Back" onClick={() => setQ(q - 1)} className="-ml-3 grid size-12 place-items-center rounded-full hover:bg-surface"><ArrowLeft size={24} /></button> : <span className="size-12 -ml-3" />}
        <div className="flex flex-1 gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={q + 1} aria-label={`Question ${q + 1} of ${steps.length}`}>
          {steps.map((_, n) => <i key={n} className={`h-1.5 flex-1 rounded-full ${n <= q ? "bg-leaf" : "bg-line"}`} />)}
        </div>
        <button onClick={() => (editing ? router.back() : finish())} className="min-h-12 px-3 text-base font-semibold text-leaf">{editing ? "Cancel" : "Skip"}</button>
      </div>

      <h1 className="mt-10 text-3xl">{cur.title}</h1>
      <p className="mt-2 text-base text-mute">{cur.body}</p>

      <div className="mt-6 flex-1 pb-32">
        {q === 0 && (
          <div role="radiogroup" aria-label="Language" className="grid grid-cols-2 gap-2">
            {LANGUAGES.map((l) => (
              <button key={l.code} role="radio" aria-checked={language === l.code} onClick={() => setLanguage(l.code)} lang={l.code}
                className={`flex min-h-16 items-center gap-2 rounded-tile px-4 py-2 text-left ${language === l.code ? "border-2 border-leaf bg-leaf-tint" : "border-2 border-transparent bg-white shadow-card"}`}>
                <span className="flex-1"><b className="block text-lg font-semibold leading-snug">{l.native}</b><span className="text-sm text-mute" lang="en">{l.name}</span></span>
                {language === l.code && <Check size={20} className="text-leaf" aria-hidden />}
              </button>
            ))}
          </div>
        )}
        {q === 1 && (
          <div role="radiogroup" aria-label="What you eat" className="space-y-3">
            {DIETS.map((o) => (
              <button key={o.v} role="radio" aria-checked={diet === o.v} onClick={() => setDiet(o.v)}
                className={`flex min-h-19 w-full items-center gap-4 rounded-tile px-4 py-3 text-left ${diet === o.v ? "border-2 border-leaf bg-leaf-tint" : "border-2 border-transparent bg-white shadow-card"}`}>
                <DietMark diet={o.v} />
                <span className="flex-1"><b className="block text-lg font-semibold">{o.t}</b><span className="text-sm text-mute">{o.d}</span></span>
                <span className={`size-6 shrink-0 rounded-full ${diet === o.v ? "border-[7px] border-leaf" : "border-2 border-control"}`} aria-hidden />
              </button>
            ))}
          </div>
        )}
        {q === 2 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Cuisines">
            {CUISINES.map((c) => {
              const on = cuisines.includes(c);
              return (
                <button key={c} aria-pressed={on} onClick={() => setCuisines(on ? cuisines.filter((x) => x !== c) : [...cuisines, c])}
                  className={`inline-flex min-h-12 items-center gap-1.5 rounded-full px-4 text-base font-medium ${on ? "bg-leaf text-white shadow-cta" : "bg-surface hover:bg-surface-2"}`}>
                  {on && <Check size={18} aria-hidden />}{c}
                </button>
              );
            })}
          </div>
        )}
        {q === 3 && (
          <div role="radiogroup" aria-label="Cooking experience" className="space-y-3">
            {SKILLS.map((o) => (
              <button key={o.v} role="radio" aria-checked={skill === o.v} onClick={() => setSkill(o.v)}
                className={`flex min-h-19 w-full items-center gap-4 rounded-tile px-4 py-3 text-left ${skill === o.v ? "border-2 border-leaf bg-leaf-tint" : "border-2 border-transparent bg-white shadow-card"}`}>
                <span className="flex-1"><b className="block text-lg font-semibold">{o.t}</b><span className="text-sm text-mute">{o.d}</span></span>
                <span className={`size-6 shrink-0 rounded-full ${skill === o.v ? "border-[7px] border-leaf" : "border-2 border-control"}`} aria-hidden />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="safe-b fixed inset-x-0 bottom-0 bg-white px-5 pt-3">
        <div className="mx-auto max-w-xl">
          <Button full disabled={!cur.ok || pending} onClick={() => (last ? finish() : setQ(q + 1))}>
            {last ? (pending ? "Saving…" : "Start cooking") : q === 2 && !cuisines.length ? "Skip this" : "Continue"}
          </Button>
        </div>
      </div>
    </main>
  );
}
