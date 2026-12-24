import "server-only";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Recipe } from "./recipes";

const r = schema.recipes;
const card = { id: r.id, title: r.title, description: r.description, cuisine: r.cuisine, diet: r.diet, timeMinutes: r.timeMinutes, difficulty: r.difficulty, imageUrl: r.imageUrl };

// ---------- saved & collections ----------
export async function isSaved(userId: string, recipeId: string) {
  const db = await getDb();
  const rows = await db.select().from(schema.saves).where(and(eq(schema.saves.userId, userId), eq(schema.saves.recipeId, recipeId))).limit(1);
  return rows.length > 0;
}

export async function setSaved(userId: string, recipeId: string, saved: boolean) {
  const db = await getDb();
  if (saved) await db.insert(schema.saves).values({ userId, recipeId }).onConflictDoNothing();
  else await db.delete(schema.saves).where(and(eq(schema.saves.userId, userId), eq(schema.saves.recipeId, recipeId)));
}

export async function savedRecipes(userId: string) {
  const db = await getDb();
  return db.select(card).from(schema.saves).innerJoin(r, eq(schema.saves.recipeId, r.id))
    .where(eq(schema.saves.userId, userId)).orderBy(desc(schema.saves.createdAt));
}

export async function listCollections(userId: string) {
  const db = await getDb();
  const cols = await db.select().from(schema.collections).where(eq(schema.collections.userId, userId)).orderBy(schema.collections.createdAt);
  if (!cols.length) return [];
  const items = await db.select({ collectionId: schema.collectionItems.collectionId, recipeId: r.id, imageUrl: r.imageUrl })
    .from(schema.collectionItems).innerJoin(r, eq(schema.collectionItems.recipeId, r.id))
    .where(inArray(schema.collectionItems.collectionId, cols.map((c) => c.id)));
  return cols.map((c) => {
    const mine = items.filter((i) => i.collectionId === c.id);
    return { ...c, count: mine.length, cover: mine.find((i) => i.imageUrl)?.imageUrl ?? null, recipeIds: mine.map((m) => m.recipeId) };
  });
}

export async function createCollection(userId: string, name: string) {
  const db = await getDb();
  const [row] = await db.insert(schema.collections).values({ userId, name: name.trim().slice(0, 60) }).returning();
  return row;
}

export async function renameCollection(userId: string, id: string, name: string) {
  const db = await getDb();
  await db.update(schema.collections).set({ name: name.trim().slice(0, 60) }).where(and(eq(schema.collections.id, id), eq(schema.collections.userId, userId)));
}

export async function deleteCollection(userId: string, id: string) {
  const db = await getDb();
  await db.delete(schema.collections).where(and(eq(schema.collections.id, id), eq(schema.collections.userId, userId)));
}

async function ownsCollection(userId: string, id: string) {
  const db = await getDb();
  const rows = await db.select({ id: schema.collections.id }).from(schema.collections).where(and(eq(schema.collections.id, id), eq(schema.collections.userId, userId))).limit(1);
  return rows.length > 0;
}

export async function setInCollection(userId: string, collectionId: string, recipeId: string, inIt: boolean) {
  if (!(await ownsCollection(userId, collectionId))) throw new Error("Not found");
  const db = await getDb();
  if (inIt) {
    await db.insert(schema.collectionItems).values({ collectionId, recipeId }).onConflictDoNothing();
    await setSaved(userId, recipeId, true);
  } else {
    await db.delete(schema.collectionItems).where(and(eq(schema.collectionItems.collectionId, collectionId), eq(schema.collectionItems.recipeId, recipeId)));
  }
}

export async function collectionWithRecipes(userId: string, id: string) {
  const db = await getDb();
  const [col] = await db.select().from(schema.collections).where(and(eq(schema.collections.id, id), eq(schema.collections.userId, userId))).limit(1);
  if (!col) return null;
  const recipes = await db.select(card).from(schema.collectionItems).innerJoin(r, eq(schema.collectionItems.recipeId, r.id))
    .where(eq(schema.collectionItems.collectionId, id)).orderBy(desc(schema.collectionItems.createdAt));
  return { ...col, recipes };
}

// ---------- grocery ----------
export async function groceryList(userId: string) {
  const db = await getDb();
  return db.select({ item: schema.groceryItems, recipeTitle: r.title }).from(schema.groceryItems)
    .leftJoin(r, eq(schema.groceryItems.recipeId, r.id))
    .where(eq(schema.groceryItems.userId, userId)).orderBy(schema.groceryItems.createdAt);
}

export async function addRecipeToGrocery(userId: string, recipe: Recipe, servings: number) {
  const db = await getDb();
  const f = servings / (recipe.servings || 1);
  const skip = /^(salt|water)\b/i;
  const rows = recipe.ingredients.filter((i) => !skip.test(i.item)).map((i) => ({
    userId, recipeId: recipe.id, name: i.item, amount: i.amount != null ? Math.round(i.amount * f * 100) / 100 : null,
    unit: i.unit ?? null, note: i.note ?? null, aisle: i.aisle ?? "Other",
  }));
  await db.delete(schema.groceryItems).where(and(eq(schema.groceryItems.userId, userId), eq(schema.groceryItems.recipeId, recipe.id)));
  if (rows.length) await db.insert(schema.groceryItems).values(rows);
  return rows.length;
}

export async function addGroceryItem(userId: string, name: string) {
  const db = await getDb();
  await db.insert(schema.groceryItems).values({ userId, name: name.trim().slice(0, 80) });
}

export async function setGroceryChecked(userId: string, id: string, checked: boolean) {
  const db = await getDb();
  await db.update(schema.groceryItems).set({ checked }).where(and(eq(schema.groceryItems.id, id), eq(schema.groceryItems.userId, userId)));
}

export async function clearCheckedGrocery(userId: string) {
  const db = await getDb();
  await db.delete(schema.groceryItems).where(and(eq(schema.groceryItems.userId, userId), eq(schema.groceryItems.checked, true)));
}

export async function removeGroceryItem(userId: string, id: string) {
  const db = await getDb();
  await db.delete(schema.groceryItems).where(and(eq(schema.groceryItems.id, id), eq(schema.groceryItems.userId, userId)));
}

// ---------- cooking ----------
export async function startCookSession(userId: string, recipeId: string, servings: number) {
  const db = await getDb();
  await db.update(schema.cookSessions).set({ status: "stopped", finishedAt: new Date() })
    .where(and(eq(schema.cookSessions.userId, userId), eq(schema.cookSessions.status, "cooking")));
  const [row] = await db.insert(schema.cookSessions).values({ userId, recipeId, servings }).returning();
  return row;
}

export async function updateCookStep(userId: string, sessionId: string, step: number) {
  const db = await getDb();
  await db.update(schema.cookSessions).set({ currentStep: step }).where(and(eq(schema.cookSessions.id, sessionId), eq(schema.cookSessions.userId, userId)));
}

export async function finishCookSession(userId: string, sessionId: string, servingsEaten: number) {
  const db = await getDb();
  const [s] = await db.update(schema.cookSessions).set({ status: "done", finishedAt: new Date() })
    .where(and(eq(schema.cookSessions.id, sessionId), eq(schema.cookSessions.userId, userId))).returning();
  if (!s) return;
  const [rec] = await db.select({ n: r.nutrition }).from(r).where(eq(r.id, s.recipeId));
  const n = rec?.n;
  if (n && servingsEaten > 0) {
    await db.insert(schema.mealLogs).values({
      userId, recipeId: s.recipeId, servingsEaten,
      calories: n.calories * servingsEaten, protein: n.protein * servingsEaten, carbs: n.carbs * servingsEaten, fat: n.fat * servingsEaten,
    });
  }
}

export async function activeCookSession(userId: string) {
  const db = await getDb();
  const rows = await db.select({ s: schema.cookSessions, title: r.title, stepCount: sql<number>`jsonb_array_length(${r.steps})` })
    .from(schema.cookSessions).innerJoin(r, eq(schema.cookSessions.recipeId, r.id))
    .where(and(eq(schema.cookSessions.userId, userId), eq(schema.cookSessions.status, "cooking")))
    .orderBy(desc(schema.cookSessions.startedAt)).limit(1);
  const row = rows[0];
  if (!row) return null;
  if (Date.now() - row.s.startedAt.getTime() > 12 * 3600_000) return null;
  return row;
}

export async function cookHistory(userId: string) {
  const db = await getDb();
  return db.select({ id: schema.cookSessions.id, finishedAt: schema.cookSessions.finishedAt, servings: schema.cookSessions.servings, recipe: card })
    .from(schema.cookSessions).innerJoin(r, eq(schema.cookSessions.recipeId, r.id))
    .where(and(eq(schema.cookSessions.userId, userId), eq(schema.cookSessions.status, "done")))
    .orderBy(desc(schema.cookSessions.finishedAt)).limit(50);
}

export async function nutritionWeek(userId: string) {
  const db = await getDb();
  const since = new Date(Date.now() - 7 * 86_400_000);
  const [t] = await db.select({
    meals: sql<number>`count(*)::int`, calories: sql<number>`coalesce(sum(${schema.mealLogs.calories}),0)::float`,
    protein: sql<number>`coalesce(sum(${schema.mealLogs.protein}),0)::float`, carbs: sql<number>`coalesce(sum(${schema.mealLogs.carbs}),0)::float`,
    fat: sql<number>`coalesce(sum(${schema.mealLogs.fat}),0)::float`,
  }).from(schema.mealLogs).where(and(eq(schema.mealLogs.userId, userId), gte(schema.mealLogs.cookedAt, since)));
  return t;
}

// ---------- profile ----------
export async function updateProfile(userId: string, p: Partial<Pick<typeof schema.users.$inferInsert, "diet" | "cuisines" | "skill" | "onboarded" | "name">>) {
  const db = await getDb();
  await db.update(schema.users).set(p).where(eq(schema.users.id, userId));
}

export async function deleteAccount(userId: string) {
  const db = await getDb();
  await db.delete(schema.users).where(eq(schema.users.id, userId));
}
