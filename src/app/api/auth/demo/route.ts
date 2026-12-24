import { NextResponse, type NextRequest } from "next/server";
import { adoptGuestPrefs } from "@/server/prefs";
import { createSession, demoLoginAllowed, upsertUser } from "@/server/auth";
import { safeNext } from "@/lib/safe-next";

/** Local-only sign-in so the app can be tried without Google keys. Off in production. */
export async function POST(req: NextRequest) {
  if (!demoLoginAllowed()) return NextResponse.json({ error: "Not available" }, { status: 404 });
  const form = await req.formData();
  const next = safeNext(String(form.get("next") ?? ""));
  const user = await upsertUser({ email: "cook@chefquest.local", name: "Home cook" });
  await createSession(user.id);
  const onboarded = await adoptGuestPrefs(user);
  return NextResponse.redirect(new URL(onboarded ? next : `/onboarding?next=${encodeURIComponent(next)}`, req.url), 303);
}
