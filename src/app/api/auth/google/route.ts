import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { googleConfigured } from "@/server/auth";
import { safeNext } from "@/lib/safe-next";

export async function GET(req: NextRequest) {
  if (!googleConfigured()) return NextResponse.redirect(new URL("/login?error=google-not-set-up", req.url));
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const state = randomBytes(16).toString("base64url");
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  u.searchParams.set("redirect_uri", new URL("/api/auth/callback/google", req.nextUrl.origin).toString());
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", "openid email profile");
  u.searchParams.set("state", state);
  u.searchParams.set("prompt", "select_account");
  const res = NextResponse.redirect(u);
  const opts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 };
  res.cookies.set("cq_oauth_state", state, opts);
  res.cookies.set("cq_oauth_next", next, opts);
  return res;
}

