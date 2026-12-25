"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_UTENSILS, PANTRY_KEY } from "@/lib/pantry";

const ITEMS = ["Onion", "Tomato", "Potato", "Eggs", "Rice", "Paneer", "Green chilli", "Curd", "Spinach", "Chickpeas"];

/** The first question of "Cook with what I have". Picks carry over into the app. */
export function PantryPicker() {
  const router = useRouter();
  const [items, setItems] = useState<string[]>([]);
  const need = 2 - items.length;
  function go() {
    try {
      const saved = JSON.parse(localStorage.getItem(PANTRY_KEY) || "null");
      localStorage.setItem(PANTRY_KEY, JSON.stringify({ tools: DEFAULT_UTENSILS, minutes: 0, ...saved, items }));
    } catch {}
    router.push("/cook-with");
  }
  return (
    <>
      <ul className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-3">
        {ITEMS.map((v) => {
          const on = items.includes(v);
          return (
            <li key={v}>
              <button type="button" aria-pressed={on} onClick={() => setItems((xs) => (on ? xs.filter((x) => x !== v) : [...xs, v]))}
                className={`inline-flex min-h-14 items-center gap-2 rounded-full border-2 px-5 text-lg transition-colors ${on ? "border-leaf bg-leaf-tint font-semibold" : "border-line bg-white hover:border-control"}`}>
                {on ? <Check size={18} strokeWidth={3} className="text-leaf" aria-hidden /> : <Plus size={18} className="text-mute" aria-hidden />}{v}
              </button>
            </li>
          );
        })}
      </ul>
      <Button size="xl" className="mt-10" disabled={need > 0} onClick={go}>
        {need > 0 ? `Pick ${need} more` : <>Find dishes<ArrowRight size={22} aria-hidden /></>}
      </Button>
    </>
  );
}
