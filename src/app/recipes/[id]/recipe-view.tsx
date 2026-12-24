"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BarChart3, Bookmark, BookmarkCheck, ChevronDown, Clock, ListOrdered, Play, Plus, ShoppingBasket } from "lucide-react";
import type { Recipe } from "@/server/recipes";
import { RecipeImage } from "@/components/recipe-image";
import { DietMark } from "@/components/ui/diet-mark";
import { Stepper } from "@/components/ui/stepper";
import { Button, IconButton, ButtonLink } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { addRecipeToList, newCollection, toggleInCollection, toggleSave } from "@/app/actions";
import { dietLabel, formatMinutes, scaleIngredient } from "@/lib/recipe-utils";

type Col = { id: string; name: string; has: boolean };
const SHOW = 6;

export function RecipeView({ recipe, lang = "en", signedIn, saved: savedInit, collections: colsInit }: { recipe: Recipe; lang?: string; signedIn: boolean; saved: boolean; collections: Col[] }) {
  const router = useRouter();
  const toast = useToast();
  const [servings, setServings] = useState(recipe.servings);
  const [all, setAll] = useState(false);
  const [saved, setSaved] = useState(savedInit);
  const [cols, setCols] = useState(colsInit);
  const [sheet, setSheet] = useState<null | "login" | "collections">(null);
  const [newName, setNewName] = useState("");
  const [pending, start] = useTransition();
  const f = servings / (recipe.servings || 1);
  const ready = recipe.detailLevel === "full" && recipe.steps.length > 0;
  const list = all ? recipe.ingredients : recipe.ingredients.slice(0, SHOW);
  const here = `/recipes/${recipe.id}`;

  function onSave() {
    if (!signedIn) return setSheet("login");
    const next = !saved;
    setSaved(next);
    start(async () => {
      const r = await toggleSave(recipe.id, next);
      if (!r.ok) { setSaved(!next); toast("Couldn’t save. Try again."); return; }
      toast(next ? "Saved" : "Removed from Saved", next ? { label: "Add to collection", onClick: () => setSheet("collections") } : undefined);
    });
  }

  function onList() {
    if (!signedIn) return setSheet("login");
    start(async () => {
      const r = await addRecipeToList(recipe.id, servings);
      if (r.ok) toast(`Added ${r.count} items to your grocery list`, { label: "View", onClick: () => router.push("/grocery") });
      else toast("Couldn’t add to the list. Try again.");
    });
  }

  return (
    <div lang={lang} className="mx-auto max-w-xl pb-32 lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-12 lg:px-8 lg:pb-12 lg:pt-8">
      <div className="relative lg:sticky lg:top-8">
        <RecipeImage src={recipe.imageUrl} alt={recipe.title} title={recipe.imageQuery || recipe.title} priority className="h-72 w-full sm:h-80 lg:h-[min(600px,calc(100dvh-4rem))] lg:rounded-card lg:shadow-card" />
        <div className="absolute inset-x-4 top-[max(12px,env(safe-area-inset-top))] flex justify-between">
          <IconButton label="Back" tone="float" onClick={() => (history.length > 1 ? router.back() : router.push("/home"))}><ArrowLeft size={24} /></IconButton>
          <IconButton label={saved ? "Saved, tap to remove" : "Save recipe"} aria-pressed={saved} tone="float" onClick={onSave} disabled={pending}>
            {saved ? <BookmarkCheck size={24} className="text-leaf" fill="currentColor" stroke="white" /> : <Bookmark size={24} />}
          </IconButton>
        </div>
      </div>

      <div className="relative -mt-7 rounded-t-sheet bg-bg px-5 pt-6 lg:mt-0 lg:rounded-none lg:px-0 lg:pt-2">
        <p className="flex items-center gap-2 text-sm text-mute"><DietMark diet={recipe.diet} size={16} />{dietLabel[recipe.diet]}{recipe.cuisine ? `, ${recipe.cuisine}` : ""}</p>
        <h1 className="mt-1.5 text-3xl lg:text-4xl">{recipe.title}</h1>
        {recipe.description && <p className="mt-2 text-base text-mute">{recipe.description}</p>}
        <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-base">
          <span className="inline-flex items-center gap-2"><Clock size={18} className="text-leaf" aria-hidden />{formatMinutes(recipe.timeMinutes)}</span>
          <span className="inline-flex items-center gap-2"><BarChart3 size={18} className="text-leaf" aria-hidden />{recipe.difficulty.charAt(0).toUpperCase() + recipe.difficulty.slice(1)}</span>
          {ready && <span className="inline-flex items-center gap-2"><ListOrdered size={18} className="text-leaf" aria-hidden />{recipe.steps.length} steps</span>}
        </p>

        {!ready ? (
          <p className="mt-8 rounded-tile bg-surface p-4 text-base">The full recipe isn’t ready yet. Check your connection and open it again in a moment.</p>
        ) : (
          <>
            <section className="mt-8" aria-labelledby="ing-h">
              <div className="flex items-center justify-between gap-3">
                <h2 id="ing-h" className="text-xl">Ingredients</h2>
                <div className="flex items-center gap-3"><span className="text-base text-mute">Servings</span><Stepper label="Servings" value={servings} onChange={setServings} /></div>
              </div>
              {servings !== recipe.servings && <p className="mt-1 text-right text-sm text-mute">Recipe is written for {recipe.servings}</p>}
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-tile bg-white px-4 shadow-card">
                {list.map((ing, n) => (
                  <li key={n} className="flex min-h-13 items-center justify-between gap-4 py-2.5 text-base">
                    <span>{ing.item}</span><b className="shrink-0 text-right font-bold tabular">{scaleIngredient(ing, f)}</b>
                  </li>
                ))}
              </ul>
              <div className="mt-1 flex items-center justify-between">
                {recipe.ingredients.length > SHOW ? (
                  <button onClick={() => setAll(!all)} aria-expanded={all} className="-ml-1 inline-flex min-h-12 items-center gap-1.5 px-1 text-base font-semibold text-leaf">
                    {all ? "Show fewer" : `Show ${recipe.ingredients.length - SHOW} more`}<ChevronDown size={20} className={all ? "rotate-180" : ""} aria-hidden />
                  </button>
                ) : <span />}
                <button onClick={onList} disabled={pending} className="inline-flex min-h-12 items-center gap-2 px-1 text-base font-semibold text-leaf">
                  <ShoppingBasket size={20} aria-hidden />Add to grocery list
                </button>
              </div>
            </section>

            <details className="group mt-6 rounded-tile bg-surface px-4 pb-px">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-base font-semibold">
                Read all {recipe.steps.length} steps first<ChevronDown size={20} className="transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <ol className="space-y-4 pb-5">
                {recipe.steps.map((s, n) => (
                  <li key={n} className="flex gap-3 text-base"><span className="w-6 shrink-0 font-bold text-leaf tabular">{n + 1}</span><span>{s.text}</span></li>
                ))}
              </ol>
              {recipe.tips.length > 0 && <p className="mb-4 rounded-ctl bg-white p-4 text-base shadow-card"><b>Tip: </b>{recipe.tips[0]}</p>}
            </details>

            {recipe.nutrition && (
              <details className="group mt-3 rounded-tile bg-surface px-4">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-base font-semibold">
                  Nutrition per serving<ChevronDown size={20} className="transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <dl className="grid grid-cols-4 gap-2 pb-4 text-center">
                  {([["Calories", recipe.nutrition.calories, "kcal"], ["Protein", recipe.nutrition.protein, "g"], ["Carbs", recipe.nutrition.carbs, "g"], ["Fat", recipe.nutrition.fat, "g"]] as const).map(([k, v, u]) => (
                    <div key={k} className="rounded-ctl bg-white px-1 py-3"><dt className="text-cap text-mute">{k}</dt><dd className="text-lg font-bold tabular">{Math.round(v)}<span className="text-cap font-medium text-mute"> {u}</span></dd></div>
                  ))}
                </dl>
                <p className="pb-4 text-cap text-mute">Estimates, not medical advice.</p>
              </details>
            )}
            {recipe.imageCredit && <p className="mt-4 text-cap text-mute">{recipe.imageCredit}</p>}
          </>
        )}

        {ready && (
          <div className="safe-b fixed inset-x-0 bottom-0 z-30 bg-white/95 px-5 pt-3 shadow-[0_-6px_24px_-8px_rgb(39_45_47/0.14)] backdrop-blur lg:sticky lg:mt-6 lg:bg-white lg:px-0 lg:pb-4 lg:shadow-none">
            <div className="mx-auto max-w-xl lg:max-w-none"><ButtonLink href={`${here}/cook?servings=${servings}`} full icon={<Play size={20} fill="currentColor" />}>Start cooking</ButtonLink></div>
          </div>
        )}
      </div>

      <Sheet open={sheet === "login"} onClose={() => setSheet(null)} title="Sign in to keep this">
        <p className="text-base text-mute">Sign in to save recipes and build your grocery list. You can still cook without signing in.</p>
        <ButtonLink href={`/login?next=${encodeURIComponent(here)}`} full className="mt-6">Sign in</ButtonLink>
      </Sheet>

      <Sheet open={sheet === "collections"} onClose={() => setSheet(null)} title="Add to a collection">
        <ul className="divide-y divide-surface">
          {cols.map((c) => (
            <li key={c.id}>
              <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 text-base">
                {c.name}
                <input type="checkbox" checked={c.has} className="size-6 accent-leaf"
                  onChange={(e) => { const v = e.target.checked; setCols(cols.map((x) => (x.id === c.id ? { ...x, has: v } : x))); start(async () => { await toggleInCollection(c.id, recipe.id, v); }); }} />
              </label>
            </li>
          ))}
        </ul>
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); const name = newName; start(async () => { const r = await newCollection(name, recipe.id); if (r.ok) { setCols([...cols, { id: String(r.id), name, has: true }]); setNewName(""); } else toast(r.error ?? "Couldn’t create it"); }); }}>
          <label htmlFor="newcol" className="sr-only">New collection name</label>
          <input id="newcol" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New collection, like Sunday lunch"
            className="h-12 min-w-0 flex-1 rounded-full border-2 border-transparent bg-surface px-5 text-base outline-none placeholder:text-mute focus:border-leaf focus:bg-white" />
          <Button type="submit" size="md" variant="secondary" aria-label="Create collection" disabled={!newName.trim()}><Plus size={22} /></Button>
        </form>
        <Link href="/saved" className="mt-4 inline-flex min-h-12 items-center text-base font-semibold text-leaf">Go to Saved</Link>
      </Sheet>
    </div>
  );
}
