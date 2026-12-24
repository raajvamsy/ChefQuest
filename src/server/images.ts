import "server-only";

/** Finds a food photo on Pexels for a dish. Needs PEXELS_API_KEY (free at pexels.com/api). */
export async function findPhoto(query: string): Promise<{ url: string; credit: string } | null> {
  const key = process.env.PEXELS_API_KEY;
  if (!key || !query.trim()) return null;
  try {
    const u = new URL("https://api.pexels.com/v1/search");
    u.searchParams.set("query", `${query} food`);
    u.searchParams.set("per_page", "1");
    u.searchParams.set("orientation", "landscape");
    const res = await fetch(u, { headers: { Authorization: key }, next: { revalidate: 86400 } });
    if (!res.ok) return null;
    const data = await res.json();
    const p = data?.photos?.[0];
    if (!p?.src?.large) return null;
    return { url: p.src.large as string, credit: `Photo by ${p.photographer} on Pexels` };
  } catch {
    return null;
  }
}
