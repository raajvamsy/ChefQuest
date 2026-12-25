import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "./db";
import { aiAvailable, translateCards, translateRecipe } from "./ai";
import { langInfo, type Lang } from "@/lib/languages";
import type { Recipe } from "./recipes";

/**
 * Recipes are written once in English and shared by everyone. Other languages are a translation
 * stored next to the English row, made the first time anyone asks for that language, then reused.
 * If the AI is busy, the English words are shown.
 */
export async function localizeCards<T extends { id: string; title: string; description: string }>(cards: T[], lang: Lang): Promise<(T & { titleEn?: string })[]> {
  if (lang === "en" || !cards.length) return cards;
  const db = await getDb();
  const ids = cards.map((c) => c.id);
  const have = await db.select().from(schema.recipeTranslations)
    .where(and(eq(schema.recipeTranslations.lang, lang), inArray(schema.recipeTranslations.recipeId, ids)));
  const byId = new Map(have.map((t) => [t.recipeId, t]));
  const missing = cards.filter((c) => !byId.has(c.id));
  if (missing.length && aiAvailable()) {
    try {
      const done = await translateCards(langInfo(lang).name, missing.map((c) => ({ id: c.id, title: c.title, description: c.description })));
      const rows = done.filter((d) => ids.includes(d.id)).map((d) => ({ recipeId: d.id, lang, title: d.title, description: d.description }));
      if (rows.length) await db.insert(schema.recipeTranslations).values(rows).onConflictDoNothing();
      for (const r of rows) byId.set(r.recipeId, { ...r, ingredientNames: null, steps: null, tips: null, equipment: null, createdAt: new Date() });
    } catch (e) {
      console.error("[translate] cards failed", e instanceof Error ? e.message : e);
    }
  }
  return cards.map((c) => {
    const t = byId.get(c.id);
    // titleEn keeps the English name, which picks the drawn card for the kind of dish.
    return t ? { ...c, title: t.title, description: t.description, titleEn: c.title } : c;
  });
}

/** The full recipe in their language: title, description, ingredient names, steps, tips. Amounts stay as they are. */
export async function localizeRecipe(recipe: Recipe, lang: Lang): Promise<Recipe> {
  if (lang === "en" || recipe.detailLevel !== "full" || !recipe.steps.length) return recipe;
  const db = await getDb();
  let [t] = await db.select().from(schema.recipeTranslations)
    .where(and(eq(schema.recipeTranslations.recipeId, recipe.id), eq(schema.recipeTranslations.lang, lang))).limit(1);
  if ((!t || !t.steps) && aiAvailable()) {
    try {
      const out = await translateRecipe(langInfo(lang).name, {
        title: recipe.title, description: recipe.description,
        ingredients: recipe.ingredients.map((i) => i.item),
        steps: recipe.steps.map((s) => ({ text: s.text, timerLabel: s.timerLabel ?? null })),
        tips: recipe.tips, equipment: recipe.equipment,
      });
      const row = { recipeId: recipe.id, lang, title: out.title, description: out.description, ingredientNames: out.ingredients, steps: out.steps, tips: out.tips, equipment: out.equipment };
      [t] = await db.insert(schema.recipeTranslations).values(row)
        .onConflictDoUpdate({ target: [schema.recipeTranslations.recipeId, schema.recipeTranslations.lang], set: row }).returning();
    } catch (e) {
      console.error("[translate] recipe failed", e instanceof Error ? e.message : e);
    }
  }
  if (!t) return recipe;
  return {
    ...recipe,
    title: t.title, description: t.description,
    ingredients: recipe.ingredients.map((ing, n) => ({ ...ing, item: t.ingredientNames?.[n] || ing.item })),
    steps: recipe.steps.map((s, n) => ({ ...s, text: t.steps?.[n]?.text || s.text, timerLabel: t.steps?.[n]?.timerLabel ?? s.timerLabel })),
    tips: t.tips ?? recipe.tips,
    equipment: t.equipment ?? recipe.equipment,
  };
}
