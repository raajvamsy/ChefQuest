import Link from "next/link";
import { Bookmark, FolderOpen } from "lucide-react";
import { getUser } from "@/server/auth";
import { listCollections, savedRecipes } from "@/server/me";
import { RecipeRow } from "@/components/recipe-card";
import { RecipeImage } from "@/components/recipe-image";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { NewCollection } from "./new-collection";

export const metadata = { title: "Saved" };

export default async function Saved() {
  const user = await getUser();
  if (!user) {
    return (
      <>
        <h1 className="pt-4 text-3xl lg:pt-8">Saved</h1>
        <EmptyState icon={<Bookmark size={28} />} title="Keep recipes you like" body="Sign in, then tap the bookmark on any recipe to find it here."
          action={<ButtonLink href="/login?next=/saved" full>Sign in</ButtonLink>} />
      </>
    );
  }
  const [recipes, cols] = await Promise.all([savedRecipes(user.id), listCollections(user.id)]);
  return (
    <div className="pt-4 lg:pt-8">
      <h1 className="text-3xl">Saved</h1>
      {recipes.length === 0 ? (
        <EmptyState icon={<Bookmark size={28} />} title="Nothing saved yet" body="Tap the bookmark on any recipe to keep it here."
          action={<ButtonLink href="/home" full>Find a recipe</ButtonLink>} />
      ) : (
        <>
          <section className="mt-6" aria-labelledby="cols">
            <div className="flex items-center justify-between">
              <h2 id="cols" className="text-xl">Collections</h2>
              <NewCollection />
            </div>
            {cols.length === 0 ? (
              <p className="mt-2 text-base text-mute">Group recipes, like “Weekday dinners”. Make one, then add recipes from their page.</p>
            ) : (
              <ul className="mt-3 grid grid-cols-2 gap-3">
                {cols.map((c) => (
                  <li key={c.id}>
                    <Link href={`/saved/${c.id}`} className="block">
                      {c.cover ? <RecipeImage src={c.cover} alt="" className="aspect-[4/3] w-full rounded-tile" />
                        : <div className="grid aspect-[4/3] place-items-center rounded-tile bg-surface text-mute"><FolderOpen size={28} aria-hidden /></div>}
                      <p className="mt-2 text-base font-semibold">{c.name}</p>
                      <p className="text-sm text-mute">{c.count} {c.count === 1 ? "recipe" : "recipes"}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="mt-8" aria-labelledby="all">
            <h2 id="all" className="text-xl">All saved</h2>
            <ul className="mt-2 grid gap-3 lg:grid-cols-2">{recipes.map((r) => <li key={r.id}><RecipeRow r={r} /></li>)}</ul>
          </section>
        </>
      )}
    </div>
  );
}
