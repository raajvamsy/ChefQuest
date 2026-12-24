import { NextResponse, type NextRequest } from "next/server";
import { adoptGuestPrefs } from "@/server/prefs";
import { createSession, upsertUser } from "@/server/auth";

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expected = req.cookies.get("cq_oauth_state")?.value;
  const next = req.cookies.get("cq_oauth_next")?.value || "/home";
  const fail = (why: string) => NextResponse.redirect(new URL(`/login?error=${why}`, req.url));
  if (!code || !state || state !== expected) return fail("sign-in-expired");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: new URL("/api/auth/callback/google", url.origin).toString(), grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) return fail("google-refused");
  const { access_token } = await tokenRes.json();
  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${access_token}` } });
  if (!infoRes.ok) return fail("google-refused");
  const info = await infoRes.json();
  if (!info.email || info.email_verified === false) return fail("email-not-verified");

  const user = await upsertUser({ email: info.email, name: info.name || info.email.split("@")[0], picture: info.picture });
  await createSession(user.id);
  const onboarded = await adoptGuestPrefs(user);
  const res = NextResponse.redirect(new URL(onboarded ? next : `/onboarding?next=${encodeURIComponent(next)}`, req.url));
  res.cookies.delete("cq_oauth_state");
  res.cookies.delete("cq_oauth_next");
  return res;
}
