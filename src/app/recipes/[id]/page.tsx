import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getRecipe } from "@/server/recipes";
import { getUser } from "@/server/auth";
import { isSaved, listCollections } from "@/server/me";
import { RecipeView } from "./recipe-view";
import { ephemeralDb } from "@/server/db";
import { RestoreRecipe } from "@/components/restore-recipe";
import { RecipeCarrier } from "@/components/recipe-carrier";
import type { CarriedRecipe } from "@/lib/carry";

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params;
  const r = await getRecipe(id);
  return r ? { title: r.title, description: r.description } : { title: "Recipe" };
}

export default async function RecipePage({ params }: P) {
  const { id } = await params;
  const [recipe, user] = await Promise.all([getRecipe(id), getUser()]);
  if (!recipe) { if (ephemeralDb()) return <RestoreRecipe id={id} />; notFound(); }
  const [saved, collections] = user ? await Promise.all([isSaved(user.id, id), listCollections(user.id)]) : [false, []];
  return (
    <>
    {ephemeralDb() && <RecipeCarrier recipes={[recipe as unknown as CarriedRecipe]} />}
    <RecipeView
      recipe={recipe}
      signedIn={Boolean(user)}
      saved={saved}
      collections={collections.map((c) => ({ id: c.id, name: c.name, has: c.recipeIds.includes(id) }))}
    />
    </>
  );
}
