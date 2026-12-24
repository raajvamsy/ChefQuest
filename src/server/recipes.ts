import "server-only";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Diet } from "./db/schema";
import { aiAvailable, correctQuery, generateDetails, generateSummaries } from "./ai";
import { findPhoto } from "./images";
import { allowedDiets, slugify } from "@/lib/recipe-utils";

export type Recipe = typeof schema.recipes.$inferSelect;
export type RecipeCard = Pick<Recipe, "id" | "title" | "description" | "cuisine" | "diet" | "timeMinutes" | "difficulty" | "imageUrl">;

const cardCols = {
  id: schema.recipes.id, title: schema.recipes.title, description: schema.recipes.description, cuisine: schema.recipes.cuisine,
  diet: schema.recipes.diet, timeMinutes: schema.recipes.timeMinutes, difficulty: schema.recipes.difficulty, imageUrl: schema.recipes.imageUrl,
};

export type SearchResult = { recipes: RecipeCard[]; correctedFrom?: string; query: string; aiMissing?: boolean; failed?: boolean };

export async function searchRecipes(opts: { q: string; diet?: Diet | null; ingredients?: string[] }): Promise<SearchResult> {
  const db = await getDb();
  const ingredients = (opts.ingredients ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const raw = opts.q.trim() || ingredients.join(", ");
  const diets = allowedDiets(opts.diet);
  const query = ingredients.length ? raw : await correctQuery(raw);
  const correctedFrom = query.toLowerCase() !== raw.toLowerCase() ? raw : undefined;
  const key = `${query.toLowerCase()}|${diets.join(",")}|${[...ingredients].sort().join(",")}`;

  const cached = await db.select().from(schema.searchCache).where(eq(schema.searchCache.key, key)).limit(1);
  if (cached[0]) {
    const rows = await db.select(cardCols).from(schema.recipes).where(inArray(schema.recipes.id, cached[0].recipeIds));
    const order = new Map(cached[0].recipeIds.map((id, n) => [id, n]));
    rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    return { recipes: rows, correctedFrom, query };
  }

  const words = (ingredients.length ? ingredients : [query]).filter((w) => w.length > 1);
  const local = words.length
    ? await db.select(cardCols).from(schema.recipes)
        .where(and(inArray(schema.recipes.diet, diets), or(...words.map((w) => ilike(schema.recipes.title, `%${w}%`)), ...words.map((w) => sql`${schema.recipes.ingredients}::text ilike ${"%" + w + "%"}`))))
        .limit(12)
    : [];

  if (!aiAvailable()) return { recipes: local, correctedFrom, query, aiMissing: true };

  try {
    const summaries = await generateSummaries({ query, diet: opts.diet, ingredients });
    const fresh = summaries.filter((s) => diets.includes(s.diet));
    const rows = fresh.map((s) => ({
      id: slugify(`${s.title}-${s.diet}`), title: s.title, description: s.description, cuisine: s.cuisine, diet: s.diet,
      timeMinutes: s.timeMinutes, difficulty: s.difficulty, imageQuery: s.imageQuery || s.title,
    }));
    if (rows.length) await db.insert(schema.recipes).values(rows).onConflictDoNothing({ target: schema.recipes.id });
    const ids = [...new Set([...local.map((r) => r.id), ...rows.map((r) => r.id)])].slice(0, 12);
    await db.insert(schema.searchCache).values({ key, recipeIds: ids, correctedQuery: query }).onConflictDoNothing();
    const out = await db.select(cardCols).from(schema.recipes).where(inArray(schema.recipes.id, ids));
    const order = new Map(ids.map((id, n) => [id, n]));
    out.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    return { recipes: out, correctedFrom, query };
  } catch (e) {
    console.error("[search] AI failed", e);
    return { recipes: local, correctedFrom, query, failed: local.length === 0 };
  }
}

/** Loads a recipe, filling in steps and a photo the first time it is opened. */
export async function getRecipe(id: string): Promise<Recipe | null> {
  const db = await getDb();
  const [row] = await db.select().from(schema.recipes).where(eq(schema.recipes.id, id)).limit(1);
  if (!row) return null;
  const patch: Partial<Recipe> = {};
  if (row.detailLevel === "summary" && aiAvailable()) {
    try {
      const d = await generateDetails(row.title, row.diet, row.description);
      Object.assign(patch, { ...d, detailLevel: "full" as const });
    } catch (e) {
      console.error("[recipe] details failed", e);
    }
  }
  if (!row.imageUrl) {
    const p = await findPhoto(row.imageQuery || row.title);
    if (p) Object.assign(patch, { imageUrl: p.url, imageCredit: p.credit });
  }
  if (Object.keys(patch).length) {
    const [upd] = await db.update(schema.recipes).set(patch).where(eq(schema.recipes.id, id)).returning();
    return upd;
  }
  return row;
}

/** Fills missing photos for a list of cards, a few at a time. */
export async function withPhotos(cards: RecipeCard[]): Promise<RecipeCard[]> {
  if (!process.env.PEXELS_API_KEY) return cards;
  const db = await getDb();
  return Promise.all(cards.map(async (c) => {
    if (c.imageUrl) return c;
    const p = await findPhoto(c.title);
    if (!p) return c;
    await db.update(schema.recipes).set({ imageUrl: p.url, imageCredit: p.credit }).where(eq(schema.recipes.id, c.id));
    return { ...c, imageUrl: p.url };
  }));
}

/** One suggestion for tonight, from recipes that are already complete. */
export async function tonightPick(diet?: Diet | null): Promise<RecipeCard | null> {
  const db = await getDb();
  const rows = await db.select(cardCols).from(schema.recipes)
    .where(and(eq(schema.recipes.detailLevel, "full"), inArray(schema.recipes.diet, allowedDiets(diet))))
    .orderBy(desc(schema.recipes.source), schema.recipes.id).limit(30);
  if (!rows.length) return null;
  const day = Math.floor(Date.now() / 86_400_000);
  const withImg = rows.filter((r) => r.imageUrl);
  const pool = withImg.length ? withImg : rows;
  return pool[day % pool.length];
}
