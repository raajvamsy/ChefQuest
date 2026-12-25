"use client";
import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Check, Plus, ShoppingBasket, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Button, ButtonLink } from "@/components/ui/button";
import { addGrocery, checkGrocery, clearBought, removeGrocery } from "@/app/actions";
import { formatAmount } from "@/lib/recipe-utils";

type Item = { id: string; name: string; amount: number | null; unit: string | null; note: string | null; aisle: string; checked: boolean; recipeTitle: string | null };
const ORDER = ["Vegetables & fruit", "Dairy & eggs", "Meat & fish", "Grains & flours", "Spices & masalas", "Oils & condiments", "Other"];

export function GroceryList({ items }: { items: Item[] }) {
  const [list, setOptimistic] = useOptimistic(items, (cur: Item[], u: { id: string; checked?: boolean; remove?: boolean }) =>
    u.remove ? cur.filter((i) => i.id !== u.id) : cur.map((i) => (i.id === u.id ? { ...i, checked: u.checked ?? i.checked } : i)));
  const [text, setText] = useState("");
  const [, start] = useTransition();
  const left = list.filter((i) => !i.checked);
  const done = list.filter((i) => i.checked);
  const groups = ORDER.map((a) => ({ aisle: a, items: left.filter((i) => (i.aisle || "Other") === a) })).filter((g) => g.items.length);

  const qty = (i: Item) => (i.amount != null ? `${formatAmount(i.amount)}${i.unit ? ` ${i.unit}` : ""}` : i.note ?? "");
  const row = (i: Item) => (
    <li key={i.id} className="flex items-center gap-1 pl-4 pr-1">
      <button role="checkbox" aria-checked={i.checked} onClick={() => start(async () => { setOptimistic({ id: i.id, checked: !i.checked }); await checkGrocery(i.id, !i.checked); })}
        className="flex min-h-14 flex-1 items-center gap-3 py-2 text-left">
        <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${i.checked ? "border-leaf bg-leaf text-white" : "border-control"}`}>{i.checked && <Check size={14} strokeWidth={3} />}</span>
        <span className="min-w-0 flex-1">
          <span className={`block text-base ${i.checked ? "text-mute line-through" : ""}`}>{i.name}</span>
          {i.recipeTitle && !i.checked && <span className="block text-sm text-mute">For {i.recipeTitle}</span>}
        </span>
        <b className={`shrink-0 text-base tabular ${i.checked ? "font-normal text-mute" : ""}`}>{qty(i)}</b>
      </button>
      <button aria-label={`Remove ${i.name}`} onClick={() => start(async () => { setOptimistic({ id: i.id, remove: true }); await removeGrocery(i.id); })}
        className="grid size-12 shrink-0 place-items-center rounded-full text-mute hover:bg-surface"><Trash2 size={20} /></button>
    </li>
  );

  return (
    <>
      <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = text; setText(""); start(async () => { await addGrocery(t); }); }}>
        <label htmlFor="add" className="sr-only">Add an item</label>
        <input id="add" value={text} onChange={(e) => setText(e.target.value)} placeholder="Add an item, like milk" autoComplete="off"
          className="h-14 min-w-0 flex-1 rounded-full border-2 border-transparent bg-surface px-5 text-[17px] outline-none placeholder:text-mute focus:border-leaf focus:bg-white" />
        <Button type="submit" aria-label="Add item" className="w-14 shrink-0 px-0!" disabled={!text.trim()}><Plus size={24} /></Button>
      </form>

      {list.length === 0 ? (
        <EmptyState icon={<ShoppingBasket size={28} />} title="Your list is empty" body="Open a recipe and tap Add to grocery list, or type an item above."
          action={<ButtonLink href="/home" variant="secondary" full>Find a recipe</ButtonLink>} />
      ) : (
        <>
          <p className="mt-4 text-sm text-mute">{left.length === 0 ? "Everything’s in the basket." : `${left.length} to buy`}</p>
          {groups.map((g) => (
            <section key={g.aisle} className="mt-5" aria-labelledby={g.aisle}>
              <h2 id={g.aisle} className="font-sans text-sm font-semibold text-mute">{g.aisle}</h2>
              <ul className="mt-2 divide-y divide-line rounded-tile bg-white shadow-card">{g.items.map(row)}</ul>
            </section>
          ))}
          {done.length > 0 && (
            <section className="mt-8">
              <div className="flex items-center justify-between">
                <h2 className="font-sans text-sm font-semibold text-mute">In the basket</h2>
                <button onClick={() => start(async () => { done.forEach((d) => setOptimistic({ id: d.id, remove: true })); await clearBought(); })}
                  className="min-h-12 px-1 text-base font-semibold text-leaf">Clear {done.length}</button>
              </div>
              <ul className="mt-2 divide-y divide-line rounded-tile bg-surface">{done.map(row)}</ul>
            </section>
          )}
          <p className="mt-8 text-sm text-mute">Salt and water are left off. <Link href="/home" className="font-semibold text-leaf underline">Add another recipe</Link></p>
        </>
      )}
    </>
  );
}
