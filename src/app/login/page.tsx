import Link from "next/link";
import { redirect } from "next/navigation";
import { demoLoginAllowed, getUser, googleConfigured } from "@/server/auth";
import { safeNext } from "@/lib/safe-next";
import { buttonClass } from "@/components/ui/button";

export const metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  "sign-in-expired": "That sign-in took too long. Try again.",
  "google-refused": "Google didn’t complete the sign-in. Try again.",
  "email-not-verified": "Your Google email isn’t verified yet.",
  "google-not-set-up": "Google sign-in isn’t set up on this server yet.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getUser()) redirect(next);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <Link href="/" className="font-display text-2xl font-bold">Chef<span className="text-leaf">Quest</span></Link>
      <h1 className="mt-8 text-3xl">Sign in to keep your recipes</h1>
      <p className="mt-2 text-base text-mute">Save dishes, build grocery lists and see what you cooked this week.</p>
      {sp.error && <p role="alert" className="mt-6 rounded-ctl bg-leaf-tint p-4 text-base text-mirchi">{ERRORS[sp.error] ?? "Sign-in didn’t work. Try again."}</p>}
      <div className="mt-8 space-y-3">
        {googleConfigured() && (
          <a href={`/api/auth/google?next=${encodeURIComponent(next)}`} className={buttonClass("secondary", "lg", "w-full border-[1.5px] border-control !bg-white")}>
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Continue with Google
          </a>
        )}
        {demoLoginAllowed() && (
          <form action="/api/auth/demo" method="post">
            <input type="hidden" name="next" value={next} />
            <button className={buttonClass("primary", "lg", "w-full")}>Continue as a test cook</button>
            <p className="mt-2 text-sm text-mute">Only on this test setup. It isn’t shown on the live site.</p>
          </form>
        )}
        {!googleConfigured() && !demoLoginAllowed() && <p className="text-base text-mute">Sign-in is being set up. You can still search and cook without an account.</p>}
      </div>
      <Link href="/home" className="mt-6 inline-flex min-h-12 items-center text-base font-semibold text-leaf">Cook without signing in</Link>
      <p className="mt-8 text-sm text-mute">By signing in you agree to our <Link className="underline" href="/terms">terms</Link> and <Link className="underline" href="/privacy">privacy policy</Link>.</p>
    </main>
  );
}
