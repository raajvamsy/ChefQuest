import Link from "next/link";
import { ChevronRight, Refrigerator, RotateCcw } from "lucide-react";
import { SearchBox } from "@/components/search-box";
import { FeatureCard } from "@/components/recipe-card";
import { DietMark } from "@/components/ui/diet-mark";
import { getUser } from "@/server/auth";
import { getPrefs } from "@/server/prefs";
import { tonightPick, withPhotos } from "@/server/recipes";
import { activeCookSession } from "@/server/me";

export const metadata = { title: "Cook" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const dietLine = { veg: "Vegetarian recipes only", egg: "Vegetarian and egg recipes", "non-veg": "All recipes" } as const;

export default async function Home() {
  const [user, prefs] = await Promise.all([getUser(), getPrefs()]);
  const [pick, active] = await Promise.all([tonightPick(prefs.diet), user ? activeCookSession(user.id) : null]);
  const [tonight] = pick ? await withPhotos([pick]) : [null];
  const first = user?.name?.split(" ")[0];

  return (
    <div className="pt-4">
      <p className="text-sm text-mute">{greeting()}{first ? `, ${first}` : ""}</p>
      <h1 className="mt-1 text-3xl">What do you want to cook?</h1>

      <div className="mt-6"><SearchBox /></div>

      <Link href="/onboarding?edit=1" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-mute hover:text-ink">
        {prefs.diet ? <DietMark diet={prefs.diet} size={16} /> : null}
        {prefs.diet ? dietLine[prefs.diet] : "Set what you eat"}
        <span className="sr-only">, change</span>
      </Link>

      {active ? (
        <Link href={`/recipes/${active.s.recipeId}/cook?resume=${active.s.id}`}
          className="mt-5 flex min-h-16 items-center gap-4 rounded-card border-2 border-leaf bg-leaf-tint px-4 py-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-leaf text-white"><RotateCcw size={22} aria-hidden /></span>
          <span className="flex-1"><b className="block text-base font-semibold">Continue cooking</b>
            <span className="text-sm text-mute">{active.title}, step {active.s.currentStep + 1} of {active.stepCount}</span></span>
          <ChevronRight className="text-leaf" aria-hidden />
        </Link>
      ) : (
        <Link href="/pantry" className="mt-5 flex min-h-16 items-center gap-4 rounded-card bg-surface px-4 py-3 hover:bg-surface-2">
          <Refrigerator size={28} className="shrink-0 text-leaf" aria-hidden />
          <span className="flex-1"><b className="block text-base font-semibold">Cook with what I have</b>
            <span className="text-sm text-mute">Tell me your ingredients</span></span>
          <ChevronRight className="text-mute" aria-hidden />
        </Link>
      )}

      {tonight && (
        <section className="mt-8" aria-labelledby="tonight">
          <h2 id="tonight" className="mb-3 font-sans text-base font-semibold">Tonight, try</h2>
          <FeatureCard r={tonight} />
        </section>
      )}
    </div>
  );
}
