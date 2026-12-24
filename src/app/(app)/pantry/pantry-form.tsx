"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const COMMON = ["Onion", "Tomato", "Potato", "Paneer", "Eggs", "Rice", "Toor dal", "Spinach", "Chicken", "Curd"];

export function PantryForm() {
  const router = useRouter();
  const [items, setItems] = useState<string[]>([]);
  const [text, setText] = useState("");
  const add = (v: string) => {
    const t = v.trim();
    if (t && !items.some((i) => i.toLowerCase() === t.toLowerCase())) setItems([...items, t]);
    setText("");
  };
  const suggestions = COMMON.filter((c) => !items.some((i) => i.toLowerCase() === c.toLowerCase())).slice(0, 6);

  return (
    <div className="mt-6">
      <form onSubmit={(e) => { e.preventDefault(); add(text); }} className="flex gap-2">
        <label htmlFor="ing" className="sr-only">Ingredient</label>
        <input id="ing" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type an ingredient" autoComplete="off"
          className="h-14 min-w-0 flex-1 rounded-full border-2 border-transparent bg-surface px-5 text-[17px] outline-none placeholder:text-mute focus:border-leaf focus:bg-white" />
        <Button type="submit" variant="secondary" aria-label="Add ingredient" className="w-14 px-0"><Plus size={24} /></Button>
      </form>

      {items.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Your ingredients">
          {items.map((i) => (
            <li key={i}>
              <button onClick={() => setItems(items.filter((x) => x !== i))} aria-label={`Remove ${i}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-leaf px-4 text-base font-medium text-white">
                {i}<X size={18} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-sm font-semibold">Quick add</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button key={s} onClick={() => add(s)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-base hover:bg-surface-2">
            <Plus size={16} aria-hidden />{s}
          </button>
        ))}
      </div>

      <div className="fixed inset-x-0 bottom-[84px] z-30 mx-auto max-w-xl px-5 pb-3">
        <Button full disabled={items.length < 2} onClick={() => router.push(`/search?with=${encodeURIComponent(items.join(","))}`)}>
          {items.length < 2 ? `Add ${2 - items.length} more` : `Find recipes with ${items.length} ingredients`}
        </Button>
      </div>
    </div>
  );
}
