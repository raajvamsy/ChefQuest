import "server-only";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Diet } from "./db/schema";
import { aiAvailable, correctQuery, generateDetails, generateFromPantry, generateSummaries } from "./ai";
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
      const p = row.pantry;
      const hint = p
        ? `${row.description} Use ONLY these ingredients: ${p.ingredients.join(", ")}, plus salt, oil or ghee, water, sugar, turmeric, chilli powder, mustard and cumin seeds. Cook ONLY with: ${p.utensils.join(", ") || "one pan and one pot"}.${p.maxMinutes ? ` Total time must be ${p.maxMinutes} minutes or less.` : ""} List only those utensils as equipment.`
        : row.description;
      const d = await generateDetails(row.title, row.diet, hint);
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

const BASICS = ["salt", "oil", "ghee", "water", "sugar", "turmeric", "chilli powder", "red chilli", "mustard", "cumin", "jeera", "hing", "asafoetida", "garam masala", "curry leaves"];
const isBasic = (item: string) => BASICS.some((b) => item.toLowerCase().includes(b));
const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, "").split(",")[0].trim();

export type PantryCard = RecipeCard & { uses: string[]; missing: string[]; utensils: string[] };
export type PantryResult = { ideas: PantryCard[]; aiMissing?: boolean; failed?: boolean; saved: PantryCard[] };

/** Recipes already in the app that need only what they have, or one or two more items. */
async function savedMatches(have: string[], diets: Diet[]): Promise<PantryCard[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.recipes).where(and(eq(schema.recipes.detailLevel, "full"), inArray(schema.recipes.diet, diets)));
  const SAME: string[][] = [["rava", "rawa", "semolina", "sooji", "suji"], ["curd", "yogurt", "yoghurt", "dahi"], ["coriander leaves", "coriander", "cilantro", "kothimeera"], ["besan", "gram flour"], ["green chilli", "green chillies", "chilli", "chillies"], ["tomato", "tomatoes"], ["onion", "onions"], ["chickpeas", "chana", "chole"], ["okra", "bhindi"], ["spinach", "palak"], ["wheat flour", "atta"], ["eggs", "egg"]];
  const words = have.flatMap((h) => { const w = h.toLowerCase(); return SAME.find((g) => g.includes(w)) ?? [w]; });
  const has = (item: string) => { const n = norm(item); return words.some((w) => n.includes(w)); };
  return rows.map((r) => {
    const needed = r.ingredients.filter((i) => !isBasic(i.item));
    const uses = needed.filter((i) => has(i.item)).map((i) => norm(i.item));
    const missing = needed.filter((i) => !has(i.item)).map((i) => norm(i.item));
    return { id: r.id, title: r.title, description: r.description, cuisine: r.cuisine, diet: r.diet, timeMinutes: r.timeMinutes, difficulty: r.difficulty, imageUrl: r.imageUrl, uses, missing, utensils: r.equipment };
  }).filter((r) => r.uses.length >= 1 && r.missing.length <= 2).sort((a, b) => a.missing.length - b.missing.length || b.uses.length - a.uses.length).slice(0, 4);
}

export async function pantryIdeas(opts: { ingredients: string[]; utensils: string[]; maxMinutes: number | null; diet?: Diet | null }): Promise<PantryResult> {
  const db = await getDb();
  const ingredients = [...new Set(opts.ingredients.map((s) => s.trim().toLowerCase()).filter(Boolean))].sort();
  const utensils = [...new Set(opts.utensils.map((s) => s.trim()).filter(Boolean))].sort();
  const diets = allowedDiets(opts.diet);
  const saved = await savedMatches(ingredients, diets);
  if (!aiAvailable()) return { ideas: [], aiMissing: true, saved };

  const key = `pantry|${ingredients.join(",")}|${utensils.join(",")}|${opts.maxMinutes ?? ""}|${diets.join(",")}`;
  const sig = Math.abs([...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)).toString(36);
  const cached = await db.select().from(schema.searchCache).where(eq(schema.searchCache.key, key)).limit(1);
  let ids = cached[0]?.recipeIds;
  if (!ids) {
    try {
      const ideas = (await generateFromPantry({ ingredients, utensils, maxMinutes: opts.maxMinutes, diet: opts.diet })).filter((s) => diets.includes(s.diet));
      const rows = ideas.map((s) => ({
        id: slugify(`${s.title}-${sig}`), title: s.title, description: s.description, cuisine: s.cuisine, diet: s.diet,
        timeMinutes: s.timeMinutes, difficulty: s.difficulty, imageQuery: s.imageQuery || s.title,
        pantry: { ingredients, utensils, maxMinutes: opts.maxMinutes, uses: s.uses },
        equipment: s.utensils.length ? s.utensils : utensils,
      }));
      if (!rows.length) return { ideas: [], failed: true, saved };
      await db.insert(schema.recipes).values(rows).onConflictDoNothing({ target: schema.recipes.id });
      ids = rows.map((r) => r.id);
      await db.insert(schema.searchCache).values({ key, recipeIds: ids }).onConflictDoNothing();
    } catch (e) {
      console.error("[pantry] AI failed", e);
      return { ideas: [], failed: true, saved };
    }
  }
  const out = await db.select().from(schema.recipes).where(inArray(schema.recipes.id, ids));
  const order = new Map(ids.map((id, n) => [id, n]));
  out.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  const cards = await withPhotos(out.map((r) => ({ id: r.id, title: r.title, description: r.description, cuisine: r.cuisine, diet: r.diet, timeMinutes: r.timeMinutes, difficulty: r.difficulty, imageUrl: r.imageUrl })));
  return {
    ideas: cards.map((c, n) => {
      const r = out[n];
      return { ...c, uses: r.pantry?.uses?.length ? r.pantry.uses : ingredients, missing: [], utensils: r.equipment };
    }),
    saved,
  };
}

/** Complete recipes for browsing on Home. */
export async function readyRecipes(diet?: Diet | null, limit = 6): Promise<RecipeCard[]> {
  const db = await getDb();
  return db.select(cardCols).from(schema.recipes)
    .where(and(eq(schema.recipes.detailLevel, "full"), inArray(schema.recipes.diet, allowedDiets(diet))))
    .orderBy(schema.recipes.title).limit(limit);
}
