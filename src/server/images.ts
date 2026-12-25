import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { dishType, typePhotoQuery } from "@/lib/dish-type";

type Photo = { url: string; credit: string };

/** One Pexels search, saved in the database so the same words are never searched twice, by anyone. */
async function pexels(query: string): Promise<Photo | null> {
  const key = process.env.PEXELS_API_KEY;
  const q = query.trim().toLowerCase();
  if (!key || !q) return null;
  const db = await getDb();
  const [saved] = await db.select().from(schema.photoCache).where(eq(schema.photoCache.query, q)).limit(1);
  if (saved) return saved.url ? { url: saved.url, credit: saved.credit } : null;
  try {
    const u = new URL("https://api.pexels.com/v1/search");
    u.searchParams.set("query", q);
    u.searchParams.set("per_page", "5");
    u.searchParams.set("orientation", "landscape");
    const res = await fetch(u, { headers: { Authorization: key }, signal: AbortSignal.timeout(8000) });
    if (res.status === 429) return null; // over the hourly limit: try again later, remember nothing
    if (!res.ok) return null;
    const data = await res.json();
    // Prefer a photo whose description mentions the first word of the search.
    const first = q.split(" ")[0];
    const photos: { alt?: string; photographer: string; src: { large: string } }[] = data?.photos ?? [];
    const p = photos.find((x) => (x.alt ?? "").toLowerCase().includes(first)) ?? photos[0];
    const photo = p?.src?.large ? { url: p.src.large, credit: `Photo by ${p.photographer} on Pexels` } : null;
    await db.insert(schema.photoCache).values({ query: q, url: photo?.url ?? "", credit: photo?.credit ?? "" }).onConflictDoNothing();
    return photo;
  } catch {
    return null;
  }
}

/**
 * Finds a photo for a dish: by its own name first, then by the kind of dish (curry, dosa, biryani).
 * Returns null when Pexels has nothing, and the card is drawn instead.
 */
export async function findPhoto(title: string, imageQuery?: string | null): Promise<Photo | null> {
  const name = (imageQuery || title).trim();
  return (await pexels(`${name} food`)) ?? (await pexels(typePhotoQuery[dishType(title)]));
}
