import Link from "next/link";
import { Camera, ChevronRight, History, LogIn, UtensilsCrossed } from "lucide-react";
import { getUser } from "@/server/auth";
import { getPrefs } from "@/server/prefs";
import { cookHistory, dishPhotos, nutritionWeek } from "@/server/me";
import { DietMark } from "@/components/ui/diet-mark";
import { ButtonLink } from "@/components/ui/button";
import { dietLabel } from "@/lib/recipe-utils";
import { AccountActions } from "./account-actions";
import { LanguagePicker } from "@/components/language-picker";

export const metadata = { title: "Profile" };
const skillLabel = { new: "New to cooking", home: "Cooks at home often", confident: "Confident cook" } as const;

export default async function Profile() {
  const [user, prefs] = await Promise.all([getUser(), getPrefs()]);
  const [week, history, photos] = user ? await Promise.all([nutritionWeek(user.id), cookHistory(user.id), dishPhotos(user.id, 4)]) : [null, [], []];

  return (
    <div className="pt-4 lg:max-w-3xl lg:pt-8">
      <h1 className="text-3xl">{user ? user.name : "Profile"}</h1>
      {user ? <p className="mt-1 text-base text-mute">{user.email}</p> : (
        <div className="mt-4 rounded-card bg-surface p-5">
          <p className="text-base">Sign in to save recipes, keep a grocery list and see what you cooked.</p>
          <ButtonLink href="/login?next=/profile" className="mt-4" icon={<LogIn size={20} />}>Sign in</ButtonLink>
        </div>
      )}

      {user && (
        <section className="mt-8" aria-labelledby="week">
          <h2 id="week" className="text-xl">This week</h2>
          {week && week.meals > 0 ? (
            <>
              <p className="mt-1 text-base text-mute">{week.meals} {week.meals === 1 ? "meal" : "meals"} cooked in the last 7 days</p>
              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {([["Calories", week.calories, "kcal"], ["Protein", week.protein, "g"], ["Carbs", week.carbs, "g"], ["Fat", week.fat, "g"]] as const).map(([k, v, u]) => (
                  <div key={k} className="rounded-tile bg-surface p-4"><dt className="text-sm text-mute">{k}</dt><dd className="mt-1 text-2xl font-bold tabular">{Math.round(v)}<span className="text-sm font-medium text-mute"> {u}</span></dd></div>
                ))}
              </dl>
              <p className="mt-2 text-cap text-mute">From the servings you logged when you finished cooking. Estimates only.</p>
            </>
          ) : <p className="mt-1 text-base text-mute">Finish a recipe in cooking mode and it shows up here.</p>}
        </section>
      )}

      {user && (
        <section className="mt-8" aria-labelledby="dishes">
          <div className="flex items-center justify-between"><h2 id="dishes" className="text-xl">My dishes</h2>
            {photos.length > 0 && <Link href="/profile/dishes" className="inline-flex min-h-12 items-center gap-1 text-base font-semibold text-leaf">See all<ChevronRight size={18} aria-hidden /></Link>}</div>
          {photos.length ? (
            <ul className="mt-2 grid grid-cols-4 gap-2">
              {photos.map((p) => (
                <li key={p.id}><Link href="/profile/dishes" className="block overflow-hidden rounded-tile">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/dish-photos/${p.id}`} alt={p.title} loading="lazy" className="aspect-square w-full bg-surface object-cover" />
                </Link></li>
              ))}
            </ul>
          ) : <p className="mt-1 flex items-center gap-2 text-base text-mute"><Camera size={18} aria-hidden />Add a photo when you finish cooking, and your dishes collect here.</p>}
        </section>
      )}

      <section className="mt-8" aria-labelledby="prefs">
        <h2 id="prefs" className="text-xl">Your cooking</h2>
        <Link href="/onboarding?edit=1&next=/profile" className="mt-2 flex min-h-16 items-center gap-4 rounded-tile bg-white px-4 py-3 shadow-card hover:shadow-pop">
          <span className="flex-1 space-y-1 text-base">
            <span className="flex items-center gap-2">{prefs.diet ? <><DietMark diet={prefs.diet} size={16} />{dietLabel[prefs.diet]}</> : "What you eat: not set"}</span>
            <span className="block text-sm text-mute">{[prefs.cuisines.slice(0, 3).join(", "), prefs.skill ? skillLabel[prefs.skill] : ""].filter(Boolean).join(". ") || "Cuisines and experience: not set"}</span>
          </span>
          <span className="text-base font-semibold text-leaf">Change</span>
        </Link>
        <LanguagePicker value={prefs.language} variant="row" />
      </section>

      {user && (
        <section className="mt-8" aria-labelledby="hist">
          <div className="flex items-center justify-between"><h2 id="hist" className="text-xl">Recently cooked</h2>
            {history.length > 3 && <Link href="/profile/history" className="inline-flex min-h-12 items-center gap-1 text-base font-semibold text-leaf">See all<ChevronRight size={18} aria-hidden /></Link>}</div>
          {history.length ? (
            <ul className="mt-1 divide-y divide-surface">
              {history.slice(0, 3).map((h) => (
                <li key={h.id}><Link href={`/recipes/${h.recipe.id}`} className="flex min-h-14 items-center gap-3 py-2 text-base"><History size={20} className="text-mute" aria-hidden /><span className="flex-1">{h.recipe.title}</span>
                  <span className="text-sm text-mute">{h.finishedAt ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(h.finishedAt) : ""}</span></Link></li>
              ))}
            </ul>
          ) : <p className="mt-1 flex items-center gap-2 text-base text-mute"><UtensilsCrossed size={18} aria-hidden />Nothing yet.</p>}
        </section>
      )}

      <nav className="mt-10 border-t border-line pt-4 text-base" aria-label="About">
        <Link href="/privacy" className="flex min-h-12 items-center">Privacy policy</Link>
        <Link href="/terms" className="flex min-h-12 items-center">Terms of use</Link>
      </nav>
      {user && <AccountActions />}
    </div>
  );
}
