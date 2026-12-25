import { Suspense } from "react";
import { ArrowLeft, SearchX } from "lucide-react";
import { SearchBox } from "@/components/search-box";
import { RecipeRow, RecipeRowSkeleton } from "@/components/recipe-card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconLink, ButtonLink } from "@/components/ui/button";
import { getPrefs } from "@/server/prefs";
import { searchRecipes, withPhotos } from "@/server/recipes";
import { localizeCards } from "@/server/translations";
import { langInfo } from "@/lib/languages";
import { ephemeralDb, getDb, schema } from "@/server/db";
import { RecipeCarrier } from "@/components/recipe-carrier";
import { and, eq, inArray } from "drizzle-orm";
import { allowedDiets } from "@/lib/recipe-utils";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; with?: string }> }) {
  const { q = "", with: withParam = "" } = await searchParams;
  const ingredients = withParam.split(",").map((s) => s.trim()).filter(Boolean);
  const { language } = await getPrefs();
  return (
    <div className="pt-2">
      <div className="flex items-center gap-1">
        <IconLink href={ingredients.length ? "/cook-with" : "/home"} label="Back" className="-ml-3"><ArrowLeft size={24} /></IconLink>
        <div className="flex-1">{ingredients.length ? <h1 className="text-2xl">With {ingredients.join(", ")}</h1> : <SearchBox key={q} defaultValue={q} locale={langInfo(language).locale} />}</div>
      </div>
      <Suspense key={q + withParam} fallback={<Loading />}>
        <Results q={q} ingredients={ingredients} />
      </Suspense>
    </div>
  );
}

function Loading() {
  return (
    <div className="mt-6" role="status" aria-label="Finding recipes">
      <p className="mb-2 text-sm text-mute">Finding recipes…</p>
      <div className="grid gap-3 lg:grid-cols-2">{Array.from({ length: 5 }, (_, n) => <RecipeRowSkeleton key={n} />)}</div>
    </div>
  );
}

async function Results({ q, ingredients }: { q: string; ingredients: string[] }) {
  if (!q.trim() && !ingredients.length) return <p className="mt-8 text-base text-mute">Type a dish name or tap the microphone.</p>;
  const prefs = await getPrefs();
  const res = await searchRecipes({ q, diet: prefs.diet, ingredients });
  const english = await withPhotos(res.recipes);
  const recipes = await localizeCards(english, prefs.language);

  if (!recipes.length) {
    if (res.aiMissing || res.failed || res.busy || res.capped) {
      const db = await getDb();
      const fallback = await withPhotos(await db.select().from(schema.recipes)
        .where(and(eq(schema.recipes.detailLevel, "full"), inArray(schema.recipes.diet, allowedDiets(prefs.diet)))).limit(8));
      return (
        <div className="mt-6">
          <p className="rounded-ctl bg-surface p-4 text-base">{res.busy
            ? "Lots of people are cooking right now, so I can’t look up new dishes. Try again in a minute. These recipes are ready to cook."
            : res.capped
              ? "You’ve looked up a lot of new dishes today. New ones are back tomorrow. These recipes are ready to cook."
              : "Searching for new dishes isn’t working right now. These recipes are ready to cook."}</p>
          <ul className="mt-4 grid gap-3 lg:grid-cols-2">{fallback.map((r) => <li key={r.id}><RecipeRow r={r} /></li>)}</ul>
        </div>
      );
    }
    return (
      <EmptyState icon={<SearchX size={28} />} title={`No recipes for “${res.query}”`} body="Try the dish’s other name, or search by a main ingredient like paneer or dal."
        action={<ButtonLink href="/cook-with" variant="secondary" full>Cook with what I have</ButtonLink>} />
    );
  }

  return (
    <div className="mt-5">
      {ephemeralDb() && <RecipeCarrier recipes={english.map((r) => ({ ...r, detailLevel: "summary" }))} />}
      {res.correctedFrom && <p className="mb-2 text-sm text-mute">Showing results for <b className="text-ink">{res.query}</b>. You typed {res.correctedFrom}.</p>}
      <ul className="grid gap-3 lg:grid-cols-2">{recipes.map((r) => <li key={r.id}><RecipeRow r={r} /></li>)}</ul>
    </div>
  );
}
