import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FolderOpen } from "lucide-react";
import { getUser } from "@/server/auth";
import { collectionWithRecipes } from "@/server/me";
import { RecipeRow } from "@/components/recipe-card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconLink, ButtonLink } from "@/components/ui/button";
import { CollectionMenu } from "./collection-menu";

export default async function CollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!user) redirect(`/login?next=/saved/${id}`);
  const col = await collectionWithRecipes(user.id, id);
  if (!col) notFound();
  return (
    <div className="pt-2">
      <div className="flex items-center justify-between">
        <IconLink href="/saved" label="Back to Saved" className="-ml-3"><ArrowLeft size={24} /></IconLink>
        <CollectionMenu id={col.id} name={col.name} />
      </div>
      <h1 className="mt-2 text-3xl">{col.name}</h1>
      {col.recipes.length === 0 ? (
        <EmptyState icon={<FolderOpen size={28} />} title="No recipes here yet" body="Open a recipe, tap the bookmark, then choose Add to collection."
          action={<ButtonLink href="/saved" variant="secondary" full>Back to Saved</ButtonLink>} />
      ) : (
        <ul className="mt-4 grid gap-3 lg:grid-cols-2">{col.recipes.map((r) => <li key={r.id}><RecipeRow r={r} /></li>)}</ul>
      )}
    </div>
  );
}
