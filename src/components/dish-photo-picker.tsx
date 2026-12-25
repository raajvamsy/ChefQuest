"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Camera, Check, ImagePlus, RotateCcw } from "lucide-react";
import { uploadDishPhoto } from "@/app/actions";

const MAX_SIDE = 1600;

/** Shrinks a photo in the browser before it is sent: long side 1600px, JPEG, about 300 to 600 KB. */
async function shrink(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const width = Math.round(bmp.width * scale), height = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  for (const q of [0.82, 0.7, 0.55]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size < 1.5 * 1024 * 1024) return { blob, width, height };
  }
  throw new Error("too large");
}

/** "Add a photo of your dish" on the finish screen. Saved photos go to My dishes in Profile. */
export function DishPhotoPicker({ recipeId, signedIn, enabled = true }: { recipeId: string; signedIn: boolean; enabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  if (!enabled) return null;
  if (!signedIn) {
    return (
      <div className="mx-auto mt-8 max-w-sm rounded-card border-2 border-dashed border-line p-5 text-base">
        <Camera size={26} className="mx-auto text-leaf" aria-hidden />
        <p className="mt-2">Sign in to keep a photo of every dish you cook.</p>
        <Link href="/login?next=/profile/dishes" className="mt-3 inline-flex min-h-11 items-center font-semibold text-leaf">Sign in</Link>
      </div>
    );
  }

  const pick = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setState("error"); setError("That file isn’t a photo."); return; }
    setPreview(URL.createObjectURL(file));
    setState("idle");
    start(async () => {
      try {
        const { blob, width, height } = await shrink(file);
        const form = new FormData();
        form.set("photo", new File([blob], "dish.jpg", { type: "image/jpeg" }));
        form.set("recipeId", recipeId);
        form.set("width", String(width));
        form.set("height", String(height));
        const res = await uploadDishPhoto(form);
        if (res.ok) setState("saved");
        else { setState("error"); setError(("error" in res && res.error) || "Couldn’t save the photo. Try again."); }
      } catch {
        setState("error"); setError("Couldn’t read that photo. Try another one.");
      }
    });
  };

  return (
    <div className="mx-auto mt-8 max-w-sm">
      <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" aria-label="Photo of your dish" onChange={(e) => pick(e.target.files?.[0])} />
      {preview ? (
        <figure className="overflow-hidden rounded-card bg-white shadow-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Your dish" className="aspect-[4/3] w-full object-cover" />
          <figcaption className="flex min-h-14 items-center justify-between gap-3 px-4 text-base">
            {busy ? <span className="text-mute">Saving your photo…</span>
              : state === "saved" ? <span className="inline-flex items-center gap-2 font-semibold text-good"><Check size={20} aria-hidden />Saved to My dishes</span>
              : <span className="text-warn">{error}</span>}
            {!busy && <button onClick={() => input.current?.click()} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-leaf"><RotateCcw size={18} aria-hidden />{state === "saved" ? "Add another" : "Try again"}</button>}
          </figcaption>
        </figure>
      ) : (
        <button onClick={() => input.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-card border-2 border-dashed border-leaf/40 bg-leaf-tint px-5 py-6 text-base hover:border-leaf">
          <ImagePlus size={30} className="text-leaf" aria-hidden />
          <b className="font-semibold">Add a photo of your dish</b>
          <span className="text-sm text-mute">It goes to My dishes in your profile. Only you can see it.</span>
        </button>
      )}
      {state === "error" && !preview && <p className="mt-2 text-sm text-warn">{error}</p>}
    </div>
  );
}
