import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Camera } from "lucide-react";
import { getUser } from "@/server/auth";
import { dishPhotos } from "@/server/me";
import { IconLink, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { RemovePhoto } from "./remove-photo";

export const metadata = { title: "My dishes" };

export default async function MyDishes() {
  const user = await getUser();
  if (!user) redirect("/login?next=/profile/dishes");
  const photos = await dishPhotos(user.id);
  const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return (
    <div className="pt-2 lg:pt-6">
      <IconLink href="/profile" label="Back to Profile" className="-ml-3"><ArrowLeft size={24} /></IconLink>
      <h1 className="mt-2 text-3xl lg:text-4xl">My dishes</h1>
      <p className="mt-1 text-base text-mute">{photos.length ? `${photos.length} ${photos.length === 1 ? "dish" : "dishes"} you cooked. Only you can see these.` : "Only you can see these photos."}</p>
      {photos.length ? (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
          {photos.map((p) => (
            <li key={p.id} className="group relative overflow-hidden rounded-card bg-white shadow-card">
              <Link href={`/recipes/${p.recipeId}`} className="block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/dish-photos/${p.id}`} alt={p.title} loading="lazy" className="aspect-square w-full bg-surface object-cover" />
                <span className="block px-3 pb-3 pt-2">
                  <span className="line-clamp-2 text-base font-semibold leading-snug">{p.title}</span>
                  <span className="text-sm text-mute">{fmt.format(p.createdAt)}</span>
                </span>
              </Link>
              <RemovePhoto id={p.id} title={p.title} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={<Camera size={28} />} title="No dish photos yet" body="When you finish cooking a recipe, add a photo of what you made. It shows up here."
          action={<ButtonLink href="/cook-with" full>Cook something</ButtonLink>} />
      )}
    </div>
  );
}
