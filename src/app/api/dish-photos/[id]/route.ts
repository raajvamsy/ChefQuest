import { getUser } from "@/server/auth";
import { dishPhotoFile } from "@/server/me";

/** Serves a dish photo to the person who took it, and to nobody else. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const u = await getUser();
  if (!u || !/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const f = await dishPhotoFile(u.id, id);
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(f.bytes), {
    headers: { "Content-Type": f.contentType, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
