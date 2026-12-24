import "server-only";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Diet } from "./db/schema";
import { AiBusyError, aiAvailable, generateDetails, generateFromPantry, generateSummaries } from "./ai";
import { takeAiSlot } from "./ai-usage";
import { canonicalList, namesFor, pantryKey, searchText, similarity, timeBucket } from "@/lib/pantry-key";
import { findPhoto } from "./images";
import { allowedDiets, slugify } from "@/lib/recipe-utils";

export type Recipe = typeof schema.recipes.$inferSelect;
export type RecipeCard = Pick<Recipe, "id" | "title" | "description" | "cuisine" | "diet" | "timeMinutes" | "difficulty" | "imageUrl">;

const cardCols = {
  id: schema.recipes.id, title: schema.recipes.title, description: schema.recipes.description, cuisine: schema.recipes.cuisine,
  diet: schema.recipes.diet, timeMinutes: schema.recipes.timeMinutes, difficulty: schema.recipes.difficulty, imageUrl: schema.recipes.imageUrl,
};

export type SearchResult = { recipes: RecipeCard[]; correctedFrom?: string; query: string; aiMissing?: boolean; failed?: boolean; busy?: boolean; capped?: boolean };

/** Why new AI recipes could not be made this time, if they couldn't. */
type AiStop = { aiMissing?: boolean; failed?: boolean; busy?: boolean; capped?: boolean };
async function runAi<T>(fn: () => Promise<T>): Promise<{ value?: T; stop?: AiStop }> {
  if (!aiAvailable()) return { stop: { aiMissing: true } };
  if (!(await takeAiSlot())) return { stop: { capped: true } };
  try {
    return { value: await fn() };
  } catch (e) {
    if (e instanceof AiBusyError) return { stop: { busy: true } };
    console.error("[ai] failed", e);
    return { stop: { failed: true } };
  }
}

async function cardsInOrder(ids: string[]): Promise<RecipeCard[]> {
  if (!ids.length) return [];
  const db = await getDb();
  const rows = await db.select(cardCols).from(schema.recipes).where(inArray(schema.recipes.id, ids));
  const order = new Map(ids.map((id, n) => [id, n]));
  return rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

async function remember(key: string, kind: "search" | "pantry", diets: Diet[], ids: string[], correctedQuery?: string) {
  if (!ids.length) return;
  const db = await getDb();
  await db.insert(schema.searchCache).values({ key, kind, diets: diets.join(","), recipeIds: ids, correctedQuery })
    .onConflictDoUpdate({ target: schema.searchCache.key, set: { recipeIds: ids, lastUsedAt: new Date() } });
}

async function cacheHit(key: string) {
  const db = await getDb();
  const [row] = await db.select().from(schema.searchCache).where(eq(schema.searchCache.key, key)).limit(1);
  if (row) await db.update(schema.searchCache).set({ hits: sql`${schema.searchCache.hits} + 1`, lastUsedAt: new Date() }).where(eq(schema.searchCache.key, key));
  return row ?? null;
}

/**
 * Search by dish name. Shared by all users, in this order:
 * exact saved search, a saved search spelled almost the same, recipes already in the library, then AI.
 */
export async function searchRecipes(opts: { q: string; diet?: Diet | null; ingredients?: string[] }): Promise<SearchResult> {
  const db = await getDb();
  const ingredients = canonicalList(opts.ingredients ?? []);
  const raw = opts.q.trim() || ingredients.join(", ");
  const q = searchText(raw);
  const diets = allowedDiets(opts.diet);
  const keyFor = (text: string) => `search|${text}|${diets.join(",")}|${ingredients.join(",")}`;
  const key = keyFor(q);
  const fixed = (c?: string | null) => (c && searchText(c) !== q ? c : undefined);

  const exact = await cacheHit(key);
  if (exact) return { recipes: await cardsInOrder(exact.recipeIds), query: exact.correctedQuery || raw, correctedFrom: fixed(exact.correctedQuery) ? raw : undefined };

  if (!ingredients.length && q.length > 2) {
    const saved = await db.select({ key: schema.searchCache.key, ids: schema.searchCache.recipeIds, corrected: schema.searchCache.correctedQuery })
      .from(schema.searchCache).where(and(eq(schema.searchCache.kind, "search"), eq(schema.searchCache.diets, diets.join(","))))
      .orderBy(desc(schema.searchCache.lastUsedAt)).limit(3000);
    let best: { score: number; ids: string[]; text: string } | null = null;
    for (const r of saved) {
      const [, text, , ings] = r.key.split("|");
      if (ings) continue;
      const score = Math.max(similarity(q, text), r.corrected ? similarity(q, searchText(r.corrected)) : 0);
      if (score >= 0.6 && (!best || score > best.score)) best = { score, ids: r.ids, text: r.corrected || text };
    }
    if (best) {
      await remember(key, "search", diets, best.ids, best.text);
      return { recipes: await cardsInOrder(best.ids), query: best.text, correctedFrom: fixed(best.text) ? raw : undefined };
    }
  }

  const words = (ingredients.length ? ingredients : [q]).filter((w) => w.length > 1);
  const local = words.length
    ? await db.select(cardCols).from(schema.recipes)
        .where(and(inArray(schema.recipes.diet, diets), or(...words.map((w) => ilike(schema.recipes.title, `%${w}%`)), ...words.map((w) => sql`${schema.recipes.ingredients}::text ilike ${"%" + w + "%"}`))))
        .limit(12)
    : [];
  if (local.length >= 6) {
    await remember(key, "search", diets, local.map((r) => r.id));
    return { recipes: local, query: raw };
  }

  const { value: summaries, stop } = await runAi(() => generateSummaries({ query: raw, diet: opts.diet, ingredients }));
  if (!summaries) return { recipes: local, query: raw, ...stop, failed: stop?.failed && local.length === 0 };

  const rows = summaries.filter((s) => diets.includes(s.diet)).map((s) => ({
    id: slugify(`${s.title}-${s.diet}`), title: s.title, description: s.description, cuisine: s.cuisine, diet: s.diet,
    timeMinutes: s.timeMinutes, difficulty: s.difficulty, imageQuery: s.imageQuery || s.title,
  }));
  if (rows.length) await db.insert(schema.recipes).values(rows).onConflictDoNothing({ target: schema.recipes.id });
  const ids = [...new Set([...rows.map((r) => r.id), ...local.map((r) => r.id)])].slice(0, 12);
  const corrected = summaries.corrected && searchText(summaries.corrected) !== q ? summaries.corrected : undefined;
  await remember(key, "search", diets, ids, corrected);
  if (corrected) await remember(keyFor(searchText(corrected)), "search", diets, ids, corrected);
  return { recipes: await cardsInOrder(ids), query: corrected ?? raw, correctedFrom: corrected ? raw : undefined };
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
      // Written from the dish's own needs, not one person's list, so the same steps suit everyone it is shown to.
      const uses = p?.uses?.length ? p.uses : p?.ingredients ?? [];
      const tools = row.equipment.length ? row.equipment : p?.utensils ?? [];
      const hint = p
        ? `${row.description} Use ONLY these ingredients: ${uses.join(", ")}, plus salt, oil or ghee, water, sugar, turmeric, chilli powder, mustard and cumin seeds. Cook ONLY with: ${tools.join(", ") || "one pan and one pot"}.${row.timeMinutes ? ` Total time must be about ${row.timeMinutes} minutes.` : ""} List only those utensils as equipment.`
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
export type PantryResult = { ideas: PantryCard[]; saved: PantryCard[] } & AiStop;

/** Complete recipes in the library that need only what they have, or one or two more items. */
async function savedMatches(have: string[], diets: Diet[]): Promise<PantryCard[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.recipes).where(and(eq(schema.recipes.detailLevel, "full"), inArray(schema.recipes.diet, diets)));
  const words = have.flatMap(namesFor);
  const has = (item: string) => { const n = norm(item); return words.some((w) => n.includes(w)); };
  return rows.map((r) => {
    const needed = r.ingredients.filter((i) => !isBasic(i.item));
    const uses = needed.filter((i) => has(i.item)).map((i) => norm(i.item));
    const missing = needed.filter((i) => !has(i.item)).map((i) => norm(i.item));
    return { id: r.id, title: r.title, description: r.description, cuisine: r.cuisine, diet: r.diet, timeMinutes: r.timeMinutes, difficulty: r.difficulty, imageUrl: r.imageUrl, uses, missing, utensils: r.equipment };
  }).filter((r) => r.uses.length >= 1 && r.missing.length <= 2).sort((a, b) => a.missing.length - b.missing.length || b.uses.length - a.uses.length).slice(0, 4);
}

/**
 * Ideas made earlier for anyone, that this person can cook too: every ingredient the dish
 * needs is one they picked, every utensil it needs is one they have, and it fits their time.
 */
async function reusableIdeas(have: string[], tools: string[], bucket: number | null, diets: Diet[]) {
  const db = await getDb();
  const haveSet = new Set(have);
  const toolSet = new Set(tools);
  const rows = await db.select().from(schema.recipes)
    .where(and(sql`${schema.recipes.pantry} is not null`, inArray(schema.recipes.diet, diets)));
  return rows.filter((r) => {
    const uses = canonicalList(r.pantry?.uses ?? []);
    if (!uses.length || !uses.every((u) => haveSet.has(u) || isBasic(u))) return false;
    const needs = canonicalList(r.equipment);
    if (needs.length && toolSet.size && !needs.every((t) => toolSet.has(t))) return false;
    return !bucket || !r.timeMinutes || r.timeMinutes <= bucket + 5;
  }).sort((a, b) => (b.pantry?.uses?.length ?? 0) - (a.pantry?.uses?.length ?? 0) || a.id.localeCompare(b.id));
}

const WANT = 4;

/**
 * "Cook with what I have". Shared by all users, in this order: the same picks made by anyone before,
 * dishes made for other picks that this person can also cook, then AI only for what is still missing.
 */
export async function pantryIdeas(opts: { ingredients: string[]; utensils: string[]; maxMinutes: number | null; diet?: Diet | null }): Promise<PantryResult> {
  const db = await getDb();
  const ingredients = canonicalList(opts.ingredients);
  const utensils = [...new Set(opts.utensils.map((s) => s.trim()).filter(Boolean))].sort();
  const tools = canonicalList(utensils);
  const bucket = timeBucket(opts.maxMinutes);
  const diets = allowedDiets(opts.diet);
  const key = pantryKey({ ingredients, utensils, maxMinutes: opts.maxMinutes, diets });
  const saved = await savedMatches(ingredients, diets);

  const exact = await cacheHit(key);
  let ids: string[] = exact?.recipeIds ?? [];
  let stop: AiStop | undefined;

  if (!exact) {
    const reuse = (await reusableIdeas(ingredients, tools, bucket, diets)).slice(0, WANT);
    ids = reuse.map((r) => r.id);
    if (reuse.length < 3) {
      const res = await runAi(() => generateFromPantry({
        ingredients, utensils, maxMinutes: bucket ?? opts.maxMinutes, diet: opts.diet,
        count: Math.max(2, WANT - reuse.length), avoid: reuse.map((r) => r.title),
      }));
      stop = res.stop;
      const rows = (res.value ?? []).filter((s) => diets.includes(s.diet)).map((s) => {
        const uses = canonicalList(s.uses).filter((u) => ingredients.includes(u));
        return {
          id: slugify(`${s.title}-${s.diet}-${uses.join("-")}`), title: s.title, description: s.description, cuisine: s.cuisine, diet: s.diet,
          timeMinutes: s.timeMinutes, difficulty: s.difficulty, imageQuery: s.imageQuery || s.title,
          pantry: { ingredients, utensils, maxMinutes: bucket, uses: uses.length ? uses : ingredients },
          equipment: s.utensils.length ? s.utensils : utensils,
        };
      });
      if (rows.length) await db.insert(schema.recipes).values(rows).onConflictDoNothing({ target: schema.recipes.id });
      ids = [...new Set([...ids, ...rows.map((r) => r.id)])].slice(0, WANT);
    }
    // Only remember a full answer, so a combination that hit a limit gets new ideas next time.
    if (ids.length >= 3) await remember(key, "pantry", diets, ids);
  }

  const out = await db.select().from(schema.recipes).where(inArray(schema.recipes.id, ids));
  const order = new Map(ids.map((id, n) => [id, n]));
  out.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  const cards = await withPhotos(out.map((r) => ({ id: r.id, title: r.title, description: r.description, cuisine: r.cuisine, diet: r.diet, timeMinutes: r.timeMinutes, difficulty: r.difficulty, imageUrl: r.imageUrl })));
  const ideas = cards.map((c, n) => {
    const r = out[n];
    return { ...c, uses: r.pantry?.uses?.length ? r.pantry.uses : ingredients, missing: [], utensils: r.equipment };
  });
  return { ideas, saved, ...(ideas.length ? { ...stop, failed: false, aiMissing: false } : stop) };
}

/** Complete recipes for browsing on Home. */
export async function readyRecipes(diet?: Diet | null, limit = 6): Promise<RecipeCard[]> {
  const db = await getDb();
  return db.select(cardCols).from(schema.recipes)
    .where(and(eq(schema.recipes.detailLevel, "full"), inArray(schema.recipes.diet, allowedDiets(diet))))
    .orderBy(schema.recipes.title).limit(limit);
}
