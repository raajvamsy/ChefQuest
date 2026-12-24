import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Pencil, SearchX } from "lucide-react";
import { getPrefs } from "@/server/prefs";
import { pantryIdeas, type PantryCard } from "@/server/recipes";
import { localizeCards } from "@/server/translations";
import { listParam } from "@/lib/pantry";
import { RecipeImage } from "@/components/recipe-image";
import { DietMark } from "@/components/ui/diet-mark";
import { Meta } from "@/components/recipe-card";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { RecipeCarrier } from "@/components/recipe-carrier";
import { ephemeralDb } from "@/server/db";

export const metadata = { title: "Recipes from what you have" };

type SP = Promise<{ i?: string; u?: string; t?: string }>;

export default async function Results({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const items = listParam(sp.i);
  const tools = listParam(sp.u);
  const minutes = Number(sp.t) || null;
  return (
    <div className="pt-2 lg:pt-6">
      <Link href="/cook-with" aria-label="Change what you have" className="-ml-3 inline-grid size-12 place-items-center rounded-full hover:bg-surface"><ArrowLeft size={24} /></Link>
      <h1 className="mt-2 text-3xl lg:text-4xl">Recipes from what you have</h1>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-base text-mute">
        <span>{items.length} ingredients, {tools.length} utensils{minutes ? `, up to ${minutes} min` : ""}</span>
        <Link href="/cook-with" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-leaf"><Pencil size={16} aria-hidden />Change</Link>
      </div>
      <Suspense key={JSON.stringify(sp)} fallback={<Loading n={items.length} />}>
        <Ideas items={items} tools={tools} minutes={minutes} />
      </Suspense>
    </div>
  );
}

function Loading({ n }: { n: number }) {
  return (
    <div className="mt-6" role="status" aria-label="Finding recipes">
      <p className="text-base text-mute">Thinking of dishes that use your {n} ingredients…</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 4 }, (_, k) => (
          <div key={k} className="overflow-hidden rounded-card bg-white shadow-card"><div className="skeleton h-40" /><div className="space-y-2 p-4"><div className="skeleton h-5 w-3/4 rounded" /><div className="skeleton h-4 w-1/2 rounded" /></div></div>
        ))}
      </div>
    </div>
  );
}

function IdeaCard({ r, need }: { r: PantryCard & { titleEn?: string }; need?: boolean }) {
  return (
    <Link href={`/recipes/${r.id}`} className="group flex flex-col overflow-hidden rounded-card bg-white shadow-card hover:shadow-pop">
      <RecipeImage src={r.imageUrl} alt="" title={r.titleEn ?? r.title} className="h-40 w-full" />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start gap-2">
          <h3 className="flex-1 text-lg leading-snug">{r.title}</h3>
          <span className="mt-1"><DietMark diet={r.diet} size={16} /></span>
        </div>
        {r.description && <p className="mt-1 line-clamp-2 text-sm text-mute">{r.description}</p>}
        <div className="mt-2"><Meta minutes={r.timeMinutes} difficulty={r.difficulty} /></div>
        {r.uses.length > 0 && <p className="mt-3 text-sm"><b className="font-semibold">Uses </b><span className="text-mute">{r.uses.join(", ")}</span></p>}
        {need && r.missing.length > 0 && <p className="mt-1 text-sm"><b className="font-semibold text-warn">Also needs </b><span className="text-mute">{r.missing.join(", ")}</span></p>}
      </div>
    </Link>
  );
}

async function Ideas({ items, tools, minutes }: { items: string[]; tools: string[]; minutes: number | null }) {
  if (items.length < 2) {
    return <EmptyState icon={<SearchX size={28} />} title="Pick 2 or more ingredients" body="Tell me what you have and I’ll suggest dishes that use it." action={<ButtonLink href="/cook-with" full>Pick ingredients</ButtonLink>} />;
  }
  const prefs = await getPrefs();
  const res = await pantryIdeas({ ingredients: items, utensils: tools, maxMinutes: minutes, diet: prefs.diet });
  const [ideas, saved] = await Promise.all([localizeCards(res.ideas, prefs.language), localizeCards(res.saved, prefs.language)]);
  const showSetup = process.env.VERCEL_ENV !== "production";

  return (
    <>
      {ephemeralDb() && <RecipeCarrier recipes={res.ideas.map((r) => ({
        id: r.id, title: r.title, description: r.description, cuisine: r.cuisine, diet: r.diet, timeMinutes: r.timeMinutes, difficulty: r.difficulty,
        imageUrl: r.imageUrl, equipment: r.utensils, pantry: { uses: r.uses, utensils: r.utensils }, detailLevel: "summary",
      }))} />}
      {res.aiMissing && (
        <div className="mt-6 flex gap-3 rounded-card border-2 border-line bg-white p-4">
          <KeyRound size={22} className="mt-0.5 shrink-0 text-leaf" aria-hidden />
          <div className="text-base">
            <b className="block">New recipe ideas aren’t switched on yet</b>
            <span className="text-mute">ChefQuest needs its AI service to write recipes for exactly what you have.{res.saved.length ? " Meanwhile, these ready-made recipes use some of your ingredients." : ""}</span>
            {showSetup && <span className="mt-2 block text-sm text-mute">Setup: add <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink">GROQ_API_KEY</code>, <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink">GEMINI_API_KEY</code> or <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink">OPENROUTER_API_KEY</code> to the Vercel project’s environment variables, then redeploy.</span>}
          </div>
        </div>
      )}
      {res.failed && <p className="mt-6 rounded-tile bg-surface p-4 text-base">I couldn’t think of dishes just now. Try again in a moment, or change your ingredients.</p>}
      {res.busy && (
        <p className="mt-6 rounded-tile bg-surface p-4 text-base">
          {res.ideas.length ? "Lots of people are cooking right now, so these are dishes other cooks found with similar ingredients. " : "Lots of people are cooking right now, so I can’t think up new dishes. "}
          Try again in a minute for fresh ideas.
        </p>
      )}
      {res.capped && (
        <p className="mt-6 rounded-tile bg-surface p-4 text-base">
          You’ve asked for a lot of new dishes today. {res.ideas.length ? "These come from what other cooks found with similar ingredients. " : ""}Fresh ideas are back tomorrow.
        </p>
      )}

      {res.ideas.length > 0 && (
        <section className="mt-6" aria-labelledby="ideas">
          <h2 id="ideas" className="font-sans text-base font-semibold">{ideas.length} {ideas.length === 1 ? "dish" : "dishes"} you can make now</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{ideas.map((r) => <li key={r.id} className="flex"><IdeaCard r={r} /></li>)}</ul>
        </section>
      )}

      {res.saved.length > 0 && (
        <section className="mt-8" aria-labelledby="saved">
          <h2 id="saved" className="font-sans text-base font-semibold">{res.ideas.length ? "Also from ChefQuest’s recipes" : "Ready-made recipes that use your ingredients"}</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{saved.map((r) => <li key={r.id} className="flex"><IdeaCard r={r} need /></li>)}</ul>
        </section>
      )}

      {!res.ideas.length && !res.saved.length && !res.aiMissing && !res.failed && !res.busy && !res.capped && (
        <EmptyState icon={<SearchX size={28} />} title="No dishes fit all of that" body="Try adding a few more ingredients or another utensil." action={<ButtonLink href="/cook-with" full>Change what you have</ButtonLink>} />
      )}
    </>
  );
}
