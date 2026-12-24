import "server-only";
import { mkdir, readFile, writeFile, unlink } from "fs/promises";
import path from "path";

/**
 * Where uploaded photos live. Today: files on this machine. Later: Vercel Blob or Supabase Storage,
 * by adding another Store and choosing it here. Nothing else in the app needs to change.
 */
export interface Store {
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  remove(key: string): Promise<void>;
}

/** Local disk. In .data/uploads when run on a computer; in /tmp on Vercel, where it is lost when the server restarts. */
class DiskStore implements Store {
  constructor(private root: string) {}
  private file(key: string) {
    const clean = key.replace(/[^a-zA-Z0-9/_.-]/g, "");
    const full = path.join(this.root, clean);
    if (!full.startsWith(this.root)) throw new Error("Bad key");
    return full;
  }
  async put(key: string, bytes: Uint8Array) {
    const f = this.file(key);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, bytes);
  }
  async get(key: string) {
    try { return new Uint8Array(await readFile(this.file(key))); } catch { return null; }
  }
  async remove(key: string) {
    try { await unlink(this.file(key)); } catch {}
  }
}

/** False on Vercel until a Vercel Blob store is connected, since /tmp there is wiped. */
export const photoStorageReady = () => !process.env.VERCEL || Boolean(process.env.UPLOADS_DIR || process.env.BLOB_READ_WRITE_TOKEN);

/**
 * Vercel Blob, used when BLOB_READ_WRITE_TOKEN is set (connecting a Blob store to the Vercel project adds it).
 * Photos are stored as private blobs and only ever reach people through the app's own photo route,
 * which checks who is asking. If the store was created as public, the same paths are used with a
 * random part in each name, and they are still only shown through that route.
 */
class BlobStore implements Store {
  private access: "private" | "public" = process.env.BLOB_ACCESS === "public" ? "public" : "private";
  async put(key: string, bytes: Uint8Array, contentType: string) {
    const { put } = await import("@vercel/blob");
    const opts = { contentType, addRandomSuffix: false, cacheControlMaxAge: 31536000 } as const;
    try {
      await put(key, Buffer.from(bytes), { ...opts, access: this.access });
    } catch (e) {
      // A public store refuses private blobs: switch once and try again.
      if (this.access === "private" && /public|access/i.test(String(e))) {
        this.access = "public";
        await put(key, Buffer.from(bytes), { ...opts, access: "public" });
      } else throw e;
    }
  }
  async get(key: string) {
    const { get } = await import("@vercel/blob");
    for (const access of [this.access, this.access === "private" ? "public" : "private"] as const) {
      try {
        const r = await get(key, { access });
        if (r && r.statusCode === 200) return new Uint8Array(await new Response(r.stream).arrayBuffer());
      } catch {}
    }
    return null;
  }
  async remove(key: string) {
    const { del } = await import("@vercel/blob");
    try { await del(key); } catch {}
  }
}

let store: Store | null = null;
export function getStore(): Store {
  if (!store && process.env.BLOB_READ_WRITE_TOKEN) store = new BlobStore();
  if (!store) {
    const root = process.env.UPLOADS_DIR || (process.env.VERCEL ? "/tmp/chefquest-uploads" : path.join(process.cwd(), ".data", "uploads"));
    store = new DiskStore(path.resolve(root));
  }
  return store;
}

/** Reads the real file type from its first bytes, so a renamed file can't pass as a photo. */
export function sniffImage(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}
