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

/** False on Vercel until a lasting store (Supabase Storage or Vercel Blob) is added, since /tmp is wiped. */
export const photoStorageReady = () => !process.env.VERCEL || Boolean(process.env.UPLOADS_DIR);

let store: Store | null = null;
export function getStore(): Store {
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
