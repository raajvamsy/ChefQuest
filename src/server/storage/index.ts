import "server-only";
import { mkdir, readFile, writeFile, unlink } from "fs/promises";
import path from "path";

/**
 * Where uploaded photos live: Supabase Storage when it is set up, files on this machine otherwise.
 * Another store only needs these three methods.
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

/** False on Vercel until Supabase Storage is set up, since /tmp there is wiped. */
export const photoStorageReady = () => !process.env.VERCEL || Boolean(process.env.UPLOADS_DIR) || supabaseConfigured();

/**
 * Supabase Storage, used when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set (server only, never
 * sent to the browser). Photos go in a private bucket that the app creates the first time it needs it.
 * Nobody can open a photo straight from Supabase: they only reach people through the app's photo
 * route, which checks who is asking.
 */
class SupabaseStore implements Store {
  private base = process.env.SUPABASE_URL!.replace(/\/+$/, "") + "/storage/v1";
  private key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)!;
  private bucket = process.env.SUPABASE_PHOTO_BUCKET || "dish-photos";
  private ready: Promise<void> | null = null;

  private headers(extra: Record<string, string> = {}) {
    // Older keys are JWTs and also go in Authorization; newer sb_secret_ keys only go in apikey.
    return { apikey: this.key, ...(this.key.startsWith("eyJ") ? { Authorization: `Bearer ${this.key}` } : {}), ...extra };
  }
  private path(key: string) {
    return key.split("/").map(encodeURIComponent).join("/");
  }
  /** Makes the private bucket once. "Already exists" counts as done. */
  private ensureBucket() {
    this.ready ??= (async () => {
      const res = await fetch(`${this.base}/bucket`, {
        method: "POST", headers: this.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: this.bucket, name: this.bucket, public: false, file_size_limit: 3 * 1024 * 1024, allowed_mime_types: ["image/jpeg", "image/png", "image/webp"] }),
      });
      if (!res.ok && res.status !== 409) {
        const text = await res.text();
        if (!/already exists|duplicate/i.test(text)) { this.ready = null; throw new Error(`Supabase Storage bucket: ${res.status}`); }
      }
    })();
    return this.ready;
  }
  async put(key: string, bytes: Uint8Array, contentType: string) {
    await this.ensureBucket();
    const res = await fetch(`${this.base}/object/${this.bucket}/${this.path(key)}`, {
      method: "POST", headers: this.headers({ "Content-Type": contentType, "x-upsert": "false", "cache-control": "max-age=31536000" }),
      body: Buffer.from(bytes),
    });
    if (!res.ok) throw new Error(`Supabase Storage upload: ${res.status}`);
  }
  async get(key: string) {
    const res = await fetch(`${this.base}/object/authenticated/${this.bucket}/${this.path(key)}`, { headers: this.headers() });
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  }
  async remove(key: string) {
    await fetch(`${this.base}/object/${this.bucket}`, {
      method: "DELETE", headers: this.headers({ "Content-Type": "application/json" }), body: JSON.stringify({ prefixes: [key] }),
    }).catch(() => {});
  }
}

const supabaseConfigured = () => Boolean(process.env.SUPABASE_URL && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY));

let store: Store | null = null;
export function getStore(): Store {
  if (!store && supabaseConfigured()) store = new SupabaseStore();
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
