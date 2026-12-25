import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { getDb, schema } from "./db";

export const SESSION_COOKIE = "cq_session";
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export type User = typeof schema.users.$inferSelect;

export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Local sign-in without Google, for development. Never on in production unless ALLOW_DEMO_LOGIN=1. */
export const demoLoginAllowed = () =>
  process.env.ALLOW_DEMO_LOGIN === "1" || (process.env.NODE_ENV !== "production" && !googleConfigured());

export async function createSession(userId: string) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + THIRTY_DAYS);
  await db.insert(schema.sessions).values({ id: hash(token), userId, expiresAt });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.id, hash(token)));
  }
  jar.delete(SESSION_COOKIE);
}

export const getUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const rows = await db
    .select({ user: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(eq(schema.sessions.id, hash(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  return rows[0]?.user ?? null;
});

export async function upsertUser(p: { email: string; name: string; picture?: string | null }) {
  const db = await getDb();
  const [row] = await db
    .insert(schema.users)
    .values({ email: p.email.toLowerCase(), name: p.name, picture: p.picture ?? null })
    .onConflictDoUpdate({ target: schema.users.email, set: { name: p.name, picture: p.picture ?? null } })
    .returning();
  return row;
}
