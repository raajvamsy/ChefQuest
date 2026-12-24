"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Languages } from "lucide-react";
import { savePreferences } from "@/app/actions";
import { LANGUAGES, langInfo, type Lang } from "@/lib/languages";
import { Sheet } from "@/components/ui/sheet";

/** "Recipes in English": opens a list of languages and saves the choice at once. */
export function LanguagePicker({ value, variant = "line" }: { value: Lang; variant?: "line" | "row" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState(value);
  const [busy, start] = useTransition();
  const cur = langInfo(lang);
  const choose = (code: Lang) => {
    setLang(code);
    setOpen(false);
    start(async () => { await savePreferences({ language: code }); router.refresh(); });
  };

  return (
    <>
      {variant === "line" ? (
        <button onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center gap-2 text-sm text-mute hover:text-ink">
          <Languages size={16} aria-hidden />Recipes in {cur.code === "en" ? "English" : `${cur.native} (${cur.name})`}
          <span className="font-semibold text-leaf">{busy ? "Saving…" : "Change"}</span>
        </button>
      ) : (
        <button onClick={() => setOpen(true)} className="mt-2 flex min-h-16 w-full items-center gap-4 rounded-tile bg-white px-4 py-3 text-left shadow-card hover:shadow-pop">
          <Languages size={22} className="text-leaf" aria-hidden />
          <span className="flex-1 text-base">Recipes in <b className="font-semibold">{cur.native}</b>{cur.code !== "en" && <span className="text-mute"> ({cur.name})</span>}
            <span className="block text-sm text-mute">Dish names, ingredients and steps. Buttons and menus stay in English.</span></span>
          <span className="text-base font-semibold text-leaf">{busy ? "Saving…" : "Change"}</span>
        </button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Language for recipes">
        <p className="text-base text-mute">Dish names, ingredients and steps come in this language. Buttons and menus stay in English.</p>
        <ul className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Language">
          {LANGUAGES.map((l) => (
            <li key={l.code}>
              <button role="radio" aria-checked={lang === l.code} onClick={() => choose(l.code)} lang={l.code}
                className={`flex min-h-16 w-full items-center gap-2 rounded-tile px-4 py-2 text-left ${lang === l.code ? "border-2 border-leaf bg-leaf-tint" : "border-2 border-transparent bg-surface hover:bg-surface-2"}`}>
                <span className="flex-1"><b className="block text-lg font-semibold leading-snug">{l.native}</b><span className="text-sm text-mute" lang="en">{l.name}</span></span>
                {lang === l.code && <Check size={20} className="text-leaf" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
