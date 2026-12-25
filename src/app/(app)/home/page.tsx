import Link from "next/link";
import { ChevronRight, Refrigerator, RotateCcw } from "lucide-react";
import { SearchBox } from "@/components/search-box";
import { Greeting } from "@/components/greeting";
import { LanguagePicker } from "@/components/language-picker";
import { langInfo } from "@/lib/languages";
import { FeatureCard, RecipeRow } from "@/components/recipe-card";
import { DietMark } from "@/components/ui/diet-mark";
import { getUser } from "@/server/auth";
import { getPrefs } from "@/server/prefs";
import { readyRecipes, tonightPick, withPhotos } from "@/server/recipes";
import { activeCookSession } from "@/server/me";
import { localizeCards } from "@/server/translations";

export const metadata = { title: "Cook" };

const dietLine = { veg: "Vegetarian recipes only", egg: "Vegetarian and egg recipes", "non-veg": "All recipes" } as const;

export default async function Home() {
  const [user, prefs] = await Promise.all([getUser(), getPrefs()]);
  const [pick, active, ready] = await Promise.all([tonightPick(prefs.diet), user ? activeCookSession(user.id) : null, readyRecipes(prefs.diet, 7)]);
  const [photoPick] = pick ? await withPhotos([pick]) : [null];
  const shown = await localizeCards([...(photoPick ? [photoPick] : []), ...ready.filter((r) => r.id !== photoPick?.id).slice(0, 6)], prefs.language);
  const tonight = photoPick ? shown[0] : null;
  const more = photoPick ? shown.slice(1) : shown;
  const first = user?.name?.split(" ")[0];

  return (
    <div className="pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start lg:gap-10 lg:pt-8">
      <div>
        <Greeting name={first} />
        <h1 className="mt-1 text-3xl lg:text-4xl">What do you want to cook?</h1>

        {active && (
          <Link href={`/recipes/${active.s.recipeId}/cook?resume=${active.s.id}`}
            className="mt-5 flex min-h-16 items-center gap-4 rounded-card border-2 border-leaf bg-leaf-tint px-4 py-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-leaf text-white"><RotateCcw size={22} aria-hidden /></span>
            <span className="flex-1"><b className="block text-base font-semibold">Continue cooking</b>
              <span className="text-sm text-mute">{active.title}, step {active.s.currentStep + 1} of {active.stepCount}</span></span>
            <ChevronRight className="text-leaf" aria-hidden />
          </Link>
        )}

        <Link href="/cook-with" className="group mt-5 block rounded-card bg-leaf p-5 text-white shadow-cta hover:bg-leaf-dark">
          <span className="flex items-center gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15"><Refrigerator size={26} aria-hidden /></span>
            <span className="flex-1">
              <b className="block font-display text-xl font-semibold">Cook with what I have</b>
              <span className="text-base text-white/90">Pick your ingredients and utensils, get recipes that use only those.</span>
            </span>
            <ChevronRight size={24} className="shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </Link>

        <p className="mt-6 text-sm font-semibold text-mute">Or find a dish by name</p>
        <div className="mt-2"><SearchBox locale={langInfo(prefs.language).locale} /></div>

        <div className="mt-2 flex flex-wrap items-center gap-x-6">
        <Link href="/onboarding?edit=1" className="inline-flex min-h-11 items-center gap-2 text-sm text-mute hover:text-ink">
          {prefs.diet ? <DietMark diet={prefs.diet} size={16} /> : null}
          {prefs.diet ? dietLine[prefs.diet] : "Set what you eat"}
          <span className="font-semibold text-leaf">Change</span>
        </Link>
        <LanguagePicker value={prefs.language} />
        </div>
      </div>

      {tonight && (
        <section className="mt-8 lg:mt-0" aria-labelledby="tonight">
          <h2 id="tonight" className="mb-3 font-sans text-base font-semibold">Tonight, try</h2>
          <FeatureCard r={tonight} />
        </section>
      )}

      {more.length > 0 && (
        <section className="mt-10 lg:col-span-2 lg:mt-2" aria-labelledby="ready">
          <h2 id="ready" className="mb-3 font-sans text-base font-semibold">Ready to cook</h2>
          <ul className="grid gap-3 lg:grid-cols-2">{more.map((r) => <li key={r.id}><RecipeRow r={r} /></li>)}</ul>
        </section>
      )}
    </div>
  );
}
