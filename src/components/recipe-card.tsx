import Link from "next/link";
import { BarChart3, Clock } from "lucide-react";
import type { RecipeCard as Card } from "@/server/recipes";
import { formatMinutes } from "@/lib/recipe-utils";
import { DietMark } from "./ui/diet-mark";
import { RecipeImage } from "./recipe-image";

export function Meta({ minutes, difficulty, extra, size = "sm" }: { minutes: number; difficulty: string; extra?: string; size?: "sm" | "base" }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-mute ${size === "base" ? "text-base" : "text-sm"}`}>
      <span className="inline-flex items-center gap-1.5"><Clock size={17} aria-hidden />{formatMinutes(minutes)}</span>
      <span className="inline-flex items-center gap-1.5"><BarChart3 size={17} aria-hidden />{difficulty}</span>
      {extra && <span>{extra}</span>}
    </div>
  );
}

/** Big card: one per screen section, used for "Tonight, try". */
export function FeatureCard({ r }: { r: Card }) {
  return (
    <Link href={`/recipes/${r.id}`} className="group block rounded-card focus-visible:outline-offset-4">
      <RecipeImage src={r.imageUrl} alt="" className="h-56 w-full rounded-card" />
      <div className="mt-3 flex items-start gap-2">
        <h3 className="flex-1 text-xl group-hover:underline">{r.title}</h3>
        <span className="mt-1"><DietMark diet={r.diet} /></span>
      </div>
      <div className="mt-1"><Meta minutes={r.timeMinutes} difficulty={r.difficulty} /></div>
    </Link>
  );
}

/** List row: photo, name, time. Description stays on the recipe page. */
export function RecipeRow({ r }: { r: Card }) {
  return (
    <Link href={`/recipes/${r.id}`} className="flex min-h-24 items-center gap-4 rounded-card py-2 hover:bg-surface/60">
      <RecipeImage src={r.imageUrl} alt="" className="size-20 shrink-0 rounded-ctl" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className="flex-1 text-lg leading-snug">{r.title}</h3>
          <span className="mt-1"><DietMark diet={r.diet} size={16} /></span>
        </div>
        <div className="mt-1"><Meta minutes={r.timeMinutes} difficulty={r.difficulty} /></div>
      </div>
    </Link>
  );
}

export function RecipeRowSkeleton() {
  return (
    <div className="flex min-h-24 items-center gap-4 py-2" aria-hidden>
      <div className="skeleton size-20 shrink-0 rounded-ctl" />
      <div className="flex-1 space-y-2"><div className="skeleton h-5 w-3/4 rounded" /><div className="skeleton h-4 w-1/3 rounded" /></div>
    </div>
  );
}
