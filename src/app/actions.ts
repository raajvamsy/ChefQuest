"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { destroySession, getUser } from "@/server/auth";
import * as me from "@/server/me";
import { getRecipe } from "@/server/recipes";
import { setGuestPrefs } from "@/server/prefs";

type Result = { ok: true; [k: string]: unknown } | { ok: false; needsLogin?: boolean; error?: string };
const needLogin: Result = { ok: false, needsLogin: true };

export async function toggleSave(recipeId: string, saved: boolean): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  await me.setSaved(u.id, recipeId, saved);
  revalidatePath("/saved");
  return { ok: true };
}

export async function addRecipeToList(recipeId: string, servings: number): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  const r = await getRecipe(recipeId); if (!r) return { ok: false, error: "Recipe not found" };
  const count = await me.addRecipeToGrocery(u.id, r, servings);
  revalidatePath("/grocery");
  return { ok: true, count };
}

export async function addGrocery(name: string): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  if (!name.trim()) return { ok: false, error: "Type an item first" };
  await me.addGroceryItem(u.id, name);
  revalidatePath("/grocery");
  return { ok: true };
}

export async function checkGrocery(id: string, checked: boolean): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  await me.setGroceryChecked(u.id, id, checked);
  revalidatePath("/grocery");
  return { ok: true };
}

export async function removeGrocery(id: string): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  await me.removeGroceryItem(u.id, id);
  revalidatePath("/grocery");
  return { ok: true };
}

export async function clearBought(): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  await me.clearCheckedGrocery(u.id);
  revalidatePath("/grocery");
  return { ok: true };
}

export async function newCollection(name: string, recipeId?: string): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  if (!name.trim()) return { ok: false, error: "Give the collection a name" };
  const c = await me.createCollection(u.id, name);
  if (recipeId) await me.setInCollection(u.id, c.id, recipeId, true);
  revalidatePath("/saved");
  return { ok: true, id: c.id };
}

export async function toggleInCollection(collectionId: string, recipeId: string, inIt: boolean): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  await me.setInCollection(u.id, collectionId, recipeId, inIt);
  revalidatePath("/saved");
  return { ok: true };
}

export async function renameCollectionAction(id: string, name: string): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  if (!name.trim()) return { ok: false, error: "Give the collection a name" };
  await me.renameCollection(u.id, id, name);
  revalidatePath("/saved");
  return { ok: true };
}

export async function deleteCollectionAction(id: string) {
  const u = await getUser(); if (!u) redirect("/login");
  await me.deleteCollection(u.id, id);
  revalidatePath("/saved");
  redirect("/saved");
}

export async function startCooking(recipeId: string, servings: number): Promise<Result> {
  const u = await getUser(); if (!u) return { ok: true, sessionId: null };
  const s = await me.startCookSession(u.id, recipeId, servings);
  return { ok: true, sessionId: s.id };
}

export async function saveStep(sessionId: string, step: number): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  await me.updateCookStep(u.id, sessionId, step);
  return { ok: true };
}

export async function finishCooking(sessionId: string, servingsEaten: number): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  await me.finishCookSession(u.id, sessionId, servingsEaten);
  revalidatePath("/profile");
  return { ok: true };
}

const Prefs = z.object({
  diet: z.enum(["veg", "egg", "non-veg"]).optional(),
  cuisines: z.array(z.string().max(40)).max(12).optional(),
  skill: z.enum(["new", "home", "confident"]).optional(),
  onboarded: z.boolean().optional(),
});

export async function savePreferences(input: z.infer<typeof Prefs>): Promise<Result> {
  const p = Prefs.parse(input);
  const u = await getUser();
  if (u) await me.updateProfile(u.id, p);
  else await setGuestPrefs(p);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function signOut() {
  await destroySession();
  redirect("/");
}

export async function deleteMyAccount() {
  const u = await getUser(); if (!u) redirect("/");
  await me.deleteAccount(u.id);
  await destroySession();
  redirect("/");
}

/** Saves a photo of a dish they cooked. The browser has already shrunk it. */
export async function uploadDishPhoto(form: FormData): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  const file = form.get("photo");
  const recipeId = String(form.get("recipeId") ?? "");
  if (!(file instanceof File) || !recipeId) return { ok: false, error: "Choose a photo first" };
  if (file.size > me.MAX_PHOTO_BYTES) return { ok: false, error: "That photo is too large. Try a smaller one." };
  const res = await me.addDishPhoto(u.id, recipeId, new Uint8Array(await file.arrayBuffer()), {
    width: Number(form.get("width")) || undefined, height: Number(form.get("height")) || undefined,
  });
  if ("error" in res) return { ok: false, error: res.error };
  revalidatePath("/profile");
  revalidatePath("/profile/dishes");
  return { ok: true, id: res.id };
}

export async function removeDishPhoto(id: string): Promise<Result> {
  const u = await getUser(); if (!u) return needLogin;
  await me.deleteDishPhoto(u.id, id);
  revalidatePath("/profile");
  revalidatePath("/profile/dishes");
  return { ok: true };
}
