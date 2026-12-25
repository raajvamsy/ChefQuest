import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { getUser } from "@/server/auth";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { Trailer } from "@/components/landing/trailer";
import { CookScene } from "@/components/landing/cook-scene";
import { PantryPicker } from "@/components/landing/pantry-picker";

export default async function Landing() {
  const user = await getUser();
  const start = user ? "/home" : "/onboarding";
  const startLabel = user ? "Open the app" : "Start cooking";
  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <Link href="/" className="font-display text-2xl font-bold">Chef<span className="text-leaf">Quest</span></Link>
        <nav className="flex items-center gap-1" aria-label="Site">
          {!user && <Link href="/login" className={buttonClass("ghost", "md")}>Sign in</Link>}
          <ButtonLink href={start} size="md" className="max-md:hidden">{startLabel}</ButtonLink>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl pt-8 text-center md:pt-6">
          <h1 className="px-5 text-[40px] leading-[1.02] md:text-[72px]">Cook any dish,<br /><span className="text-leaf">one step at a time.</span></h1>
          <div className="mt-6 md:mt-2"><Trailer /></div>
          <ButtonLink href={start} size="xl" variant="secondary" className="mt-3 md:hidden">{startLabel}</ButtonLink>
        </section>

        <CookScene />

        <section className="flex min-h-svh flex-col items-center justify-center px-5 py-20 text-center">
          <h2 className="text-4xl md:text-[56px]">What do you have?</h2>
          <PantryPicker />
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24 text-center">
          <Image src="/film/paneer.webp" alt="Paneer butter masala in a pan" width={1440} height={810} sizes="(min-width: 768px) 900px, 100vw" className="mx-auto w-full max-w-[900px]" />
          <h2 className="mt-2 text-4xl md:text-[56px]">Paneer butter masala</h2>
          <p className="mt-3 text-lg text-mute">The dish in the film. 7 steps, 40 minutes.</p>
          <div className="mt-8"><ButtonLink href="/recipes/paneer-butter-masala" size="xl" icon={null}>Cook this<ArrowRight size={22} aria-hidden /></ButtonLink></div>
          <p className="mt-6 text-sm text-mute">Free. Works in your phone’s browser. Photos are checked and not kept.</p>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-mute">
        <span>© {new Date().getFullYear()} ChefQuest</span>
        <nav className="flex gap-2" aria-label="Legal"><Link href="/privacy" className="inline-flex min-h-11 items-center px-2">Privacy</Link><Link href="/terms" className="inline-flex min-h-11 items-center px-2">Terms</Link></nav>
      </footer>
    </div>
  );
}
