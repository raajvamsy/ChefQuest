import "server-only";
import { cookies } from "next/headers";
import { getUser } from "./auth";
import type { Diet } from "./db/schema";
import { isLang, type Lang } from "@/lib/languages";

export type Prefs = { diet: Diet | null; cuisines: string[]; skill: "new" | "home" | "confident" | null; onboarded: boolean; language: Lang };
const COOKIE = "cq_prefs";

/** Signed-in cooks keep preferences in the database; guests keep them in a cookie until they sign in. */
export async function getPrefs(): Promise<Prefs> {
  const u = await getUser();
  if (u) return { diet: u.diet ?? null, cuisines: u.cuisines ?? [], skill: u.skill ?? null, onboarded: u.onboarded, language: isLang(u.language) ? u.language : "en" };
  const raw = (await cookies()).get(COOKIE)?.value;
  try {
    const p = raw ? JSON.parse(raw) : {};
    return { diet: p.diet ?? null, cuisines: Array.isArray(p.cuisines) ? p.cuisines : [], skill: p.skill ?? null, onboarded: Boolean(p.onboarded), language: isLang(p.language) ? p.language : "en" };
  } catch {
    return { diet: null, cuisines: [], skill: null, onboarded: false, language: "en" };
  }
}

export async function setGuestPrefs(p: Partial<Prefs>) {
  const jar = await cookies();
  const cur = await getPrefs();
  jar.set(COOKIE, JSON.stringify({ ...cur, ...p }), { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365, httpOnly: true });
}

/** After sign-in, keep the answers a guest already gave. */
export async function adoptGuestPrefs(user: { id: string; onboarded: boolean }) {
  if (user.onboarded) return true;
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return false;
  try {
    const p = JSON.parse(raw);
    if (!p.onboarded) return false;
    const { updateProfile } = await import("./me");
    await updateProfile(user.id, { diet: p.diet ?? null, cuisines: p.cuisines ?? [], skill: p.skill ?? null, onboarded: true, language: isLang(p.language) ? p.language : "en" });
    return true;
  } catch {
    return false;
  }
}
