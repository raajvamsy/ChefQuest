import Link from "next/link";
import { BarChart3, ChevronRight, Clock } from "lucide-react";
import type { RecipeCard } from "@/server/recipes";

/** A card, with the English title kept when the words were translated. */
type Card = RecipeCard & { titleEn?: string };
import { formatMinutes } from "@/lib/recipe-utils";
import { DietMark } from "./ui/diet-mark";
import { RecipeImage } from "./recipe-image";

/** Time and difficulty as one quiet line. Plain text, so it never looks tappable. */
export function Meta({ minutes, difficulty, extra, size = "sm" }: { minutes: number; difficulty: string; extra?: string; size?: "sm" | "base" }) {
  const text = size === "base" ? "text-base" : "text-sm";
  const icon = size === "base" ? 18 : 15;
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${text} text-mute`}>
      <span className="inline-flex items-center gap-1.5"><Clock size={icon} className="text-leaf" aria-hidden />{formatMinutes(minutes)}</span>
      <span className="inline-flex items-center gap-1.5"><BarChart3 size={icon} className="text-leaf" aria-hidden />{difficulty}</span>
      {extra && <span className="inline-flex items-center gap-1.5">{extra}</span>}
    </p>
  );
}

/** Big card: one per screen section, used for "Tonight, try". */
export function FeatureCard({ r }: { r: Card }) {
  return (
    <Link href={`/recipes/${r.id}`} className="group block overflow-hidden rounded-card bg-white shadow-card focus-visible:outline-offset-4">
      <RecipeImage src={r.imageUrl} alt="" title={r.titleEn ?? r.title} className="h-52 w-full transition-transform duration-300 group-hover:scale-[1.02]" />
      <div className="p-4">
        <div className="flex items-start gap-2">
          <h3 className="flex-1 text-xl">{r.title}</h3>
          <span className="mt-1"><DietMark diet={r.diet} /></span>
        </div>
        <div className="mt-2"><Meta minutes={r.timeMinutes} difficulty={r.difficulty} /></div>
      </div>
    </Link>
  );
}

/** List row: photo, name, time. Description stays on the recipe page. */
export function RecipeRow({ r }: { r: Card }) {
  return (
    <Link href={`/recipes/${r.id}`} className="flex min-h-24 items-center gap-3.5 rounded-tile bg-white p-2.5 pr-3 shadow-card hover:shadow-pop">
      <RecipeImage src={r.imageUrl} alt="" title={r.titleEn ?? r.title} small className="size-20 shrink-0 rounded-ctl" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className="flex-1 text-lg leading-snug">{r.title}</h3>
          <span className="mt-1"><DietMark diet={r.diet} size={16} /></span>
        </div>
        <div className="mt-1.5"><Meta minutes={r.timeMinutes} difficulty={r.difficulty} /></div>
      </div>
      <ChevronRight size={20} className="shrink-0 text-control" aria-hidden />
    </Link>
  );
}

export function RecipeRowSkeleton() {
  return (
    <div className="flex min-h-24 items-center gap-3.5 rounded-tile bg-white p-2.5 shadow-card" aria-hidden>
      <div className="skeleton size-20 shrink-0 rounded-ctl" />
      <div className="flex-1 space-y-2"><div className="skeleton h-5 w-3/4 rounded" /><div className="skeleton h-4 w-1/3 rounded" /></div>
    </div>
  );
}
