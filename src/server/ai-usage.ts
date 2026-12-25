import "server-only";
import { createHash } from "crypto";
import { headers } from "next/headers";
import { sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { getUser } from "./auth";

const USER_CAP = Number(process.env.AI_DAILY_CAP_USER || 20);
const GUEST_CAP = Number(process.env.AI_DAILY_CAP_GUEST || 6);

/** Who is asking: their account, or a hashed address for guests. */
async function actor(): Promise<{ id: string; cap: number }> {
  const u = await getUser().catch(() => null);
  if (u) return { id: `u:${u.id}`, cap: USER_CAP };
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";
  return { id: `g:${createHash("sha256").update(ip).digest("hex").slice(0, 16)}`, cap: GUEST_CAP };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Takes one new-AI-request slot for today. Returns false once this person's daily share is used up. */
export async function takeAiSlot(): Promise<boolean> {
  const db = await getDb();
  const a = await actor();
  const [row] = await db.insert(schema.aiUsage).values({ actor: a.id, day: today(), count: 1 })
    .onConflictDoUpdate({ target: [schema.aiUsage.actor, schema.aiUsage.day], set: { count: sql`${schema.aiUsage.count} + 1` } })
    .returning({ count: schema.aiUsage.count });
  return (row?.count ?? 1) <= a.cap;
}
