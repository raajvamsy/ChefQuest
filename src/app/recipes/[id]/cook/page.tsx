import { notFound, redirect } from "next/navigation";
import { getRecipe } from "@/server/recipes";
import { getUser } from "@/server/auth";
import { getPrefs } from "@/server/prefs";
import { localizeRecipe } from "@/server/translations";
import { ephemeralDb, getDb, schema } from "@/server/db";
import { RestoreRecipe } from "@/components/restore-recipe";
import { photoStorageReady } from "@/server/storage";
import { and, eq } from "drizzle-orm";
import { CookMode } from "./cook-mode";

export const metadata = { title: "Cooking" };

export default async function CookPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ servings?: string; resume?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const base = await getRecipe(id);
  if (!base) { if (ephemeralDb()) return <RestoreRecipe id={id} />; notFound(); }
  const recipe = await localizeRecipe(base, (await getPrefs()).language);
  if (recipe.detailLevel !== "full" || !recipe.steps.length) redirect(`/recipes/${id}`);
  const user = await getUser();
  let resume: { id: string; step: number; servings: number } | null = null;
  if (user && sp.resume) {
    const db = await getDb();
    const [s] = await db.select().from(schema.cookSessions).where(and(eq(schema.cookSessions.id, sp.resume), eq(schema.cookSessions.userId, user.id))).limit(1);
    if (s && s.status === "cooking") resume = { id: s.id, step: s.currentStep, servings: s.servings };
  }
  const servings = resume?.servings ?? Math.min(20, Math.max(1, Number(sp.servings) || recipe.servings));
  return <CookMode recipe={recipe} servings={servings} resume={resume} signedIn={Boolean(user)} photosEnabled={photoStorageReady()} />;
}
