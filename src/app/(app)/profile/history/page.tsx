import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getUser } from "@/server/auth";
import { cookHistory } from "@/server/me";
import { RecipeRow } from "@/components/recipe-card";
import { IconLink } from "@/components/ui/button";

export const metadata = { title: "Cooking history" };

export default async function HistoryPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/profile/history");
  const rows = await cookHistory(user.id);
  const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="pt-2">
      <IconLink href="/profile" label="Back to Profile" className="-ml-3"><ArrowLeft size={24} /></IconLink>
      <h1 className="mt-2 text-3xl">Cooking history</h1>
      <ul className="mt-4 divide-y divide-surface">
        {rows.map((h) => (
          <li key={h.id}>
            <RecipeRow r={h.recipe} />
            <p className="-mt-1 pb-2 pl-24 text-sm text-mute">{h.finishedAt ? fmt.format(h.finishedAt) : ""}, for {h.servings}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
