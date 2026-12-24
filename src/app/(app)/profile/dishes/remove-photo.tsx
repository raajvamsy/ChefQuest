"use client";
import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { removeDishPhoto } from "@/app/actions";

export function RemovePhoto({ id, title }: { id: string; title: string }) {
  const [busy, start] = useTransition();
  return (
    <button
      aria-label={`Delete your photo of ${title}`} disabled={busy}
      onClick={() => { if (confirm("Delete this photo? This can’t be undone.")) start(async () => { await removeDishPhoto(id); }); }}
      className="absolute right-2 top-2 grid size-10 place-items-center rounded-full bg-white/90 text-ink shadow-card opacity-100 transition-opacity hover:text-warn lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
    ><Trash2 size={18} aria-hidden /></button>
  );
}
