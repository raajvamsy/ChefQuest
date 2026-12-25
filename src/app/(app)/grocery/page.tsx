import { ShoppingBasket } from "lucide-react";
import { getUser } from "@/server/auth";
import { groceryList } from "@/server/me";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { GroceryList } from "./grocery-list";

export const metadata = { title: "Grocery list" };

export default async function Grocery() {
  const user = await getUser();
  if (!user) {
    return (
      <>
        <h1 className="pt-4 text-3xl lg:pt-8">Grocery list</h1>
        <EmptyState icon={<ShoppingBasket size={28} />} title="One list for every recipe" body="Sign in, then tap Add to grocery list on a recipe. Items are grouped by where you find them in the shop."
          action={<ButtonLink href="/login?next=/grocery" full>Sign in</ButtonLink>} />
      </>
    );
  }
  const rows = await groceryList(user.id);
  return (
    <div className="pt-4 lg:max-w-3xl lg:pt-8">
      <h1 className="text-3xl">Grocery list</h1>
      <GroceryList items={rows.map((r) => ({ ...r.item, recipeTitle: r.recipeTitle }))} />
    </div>
  );
}
