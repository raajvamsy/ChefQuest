import Link from "next/link";
import { ArrowRight, Camera, ListChecks, Mic, Timer } from "lucide-react";
import { getUser } from "@/server/auth";
import { ButtonLink, buttonClass } from "@/components/ui/button";

const HERO = "https://images.pexels.com/photos/29148133/pexels-photo-29148133/free-photo-of-traditional-indian-thali-meal-with-naan-bread.jpeg?auto=compress&cs=tinysrgb&w=1600";

export default async function Landing() {
  const user = await getUser();
  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <Link href="/" className="font-display text-2xl font-bold">Chef<span className="text-leaf">Quest</span></Link>
        <nav className="flex items-center gap-1" aria-label="Site">
          <a href="#how" className="hidden min-h-12 items-center px-3 text-base font-medium sm:inline-flex">How it works</a>
          {user ? <ButtonLink href="/home" size="md">Open the app</ButtonLink> : <Link href="/login" className={buttonClass("ghost", "md")}>Sign in</Link>}
        </nav>
      </header>

      <section className="bg-night text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-10 md:grid-cols-2 md:py-16">
          <div>
            <h1 className="text-[40px] leading-[1.05] md:text-[56px]">Cook any dish, one step at a time.</h1>
            <p className="mt-5 max-w-md text-lg text-night-mute">Say a dish or what’s in your fridge. ChefQuest gives you the recipe, runs the timers and checks your progress from a photo.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={user ? "/home" : "/onboarding"} variant="haldi" icon={null}>Start cooking<ArrowRight size={20} aria-hidden /></ButtonLink>
              <ButtonLink href="/recipes/paneer-butter-masala" variant="secondary" className="!bg-night-2 !text-white hover:!bg-night-line">See a recipe</ButtonLink>
            </div>
            <p className="mt-4 text-sm text-night-mute">Free. Works in your phone’s browser, and you can add it to your home screen.</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={HERO} alt="A thali with paneer curry, dal and naan" className="aspect-[4/3] w-full rounded-card object-cover" />
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-5 py-14">
        <h2 className="text-3xl">How it works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {[
            { Icon: Mic, t: "Say what you want", d: "Type or speak a dish, even with a spelling slip. Or list what you have and get recipes that use it." },
            { Icon: Timer, t: "Cook with one step on screen", d: "Large text you can read from the stove, the amounts for that step, and a timer named after it." },
            { Icon: ListChecks, t: "Shop from one list", d: "Add a recipe’s ingredients in one tap. Items are grouped the way you walk through the shop." },
          ].map(({ Icon, t, d }, n) => (
            <li key={t}>
              <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-full bg-leaf-tint text-leaf"><Icon size={24} aria-hidden /></span><span className="text-sm font-semibold text-mute">Step {n + 1}</span></div>
              <h3 className="mt-4 text-xl">{t}</h3>
              <p className="mt-2 text-base text-mute">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-surface">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-2">
          <div className="on-dark mx-auto w-full max-w-sm rounded-[32px] bg-night p-5 text-white shadow-xl" aria-label="Example of cooking mode">
            <p className="text-center text-sm text-night-mute">Paneer butter masala, step 3 of 7</p>
            <p className="mt-5 text-base font-bold text-haldi">Step 3</p>
            <p className="mt-1 font-display text-2xl font-semibold leading-snug">Add the onions and fry until deep golden brown.</p>
            <div className="mt-5 flex items-center justify-between rounded-card bg-night-2 p-4">
              <div><p className="text-sm text-night-mute">Fry the onions</p><p className="font-display text-4xl font-bold tabular">10:00</p></div>
              <span className="rounded-full bg-haldi px-5 py-3 font-semibold text-ink">Start timer</span>
            </div>
          </div>
          <div>
            <h2 className="text-3xl">Not sure it’s done? Show it.</h2>
            <p className="mt-4 text-lg text-mute">On steps where colour or texture matter, take a photo of the pan. ChefQuest tells you if it looks right or what to do next.</p>
            <p className="mt-6 inline-flex items-center gap-2 text-base font-semibold"><Camera size={20} className="text-leaf" aria-hidden />Photos are checked and not kept.</p>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-mute">
        <span>© {new Date().getFullYear()} ChefQuest</span>
        <nav className="flex gap-2" aria-label="Legal"><Link href="/privacy" className="inline-flex min-h-11 items-center px-2">Privacy</Link><Link href="/terms" className="inline-flex min-h-11 items-center px-2">Terms</Link></nav>
      </footer>
    </div>
  );
}
