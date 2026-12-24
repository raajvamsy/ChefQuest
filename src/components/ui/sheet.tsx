"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** Bottom sheet built on <dialog>, so focus, Escape and screen readers work without extra code. */
export function Sheet({ open, onClose, title, children, dark }: { open: boolean; onClose: () => void; title: string; children: ReactNode; dark?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-sheet p-0 sm:mx-auto sm:mb-8 sm:max-w-lg sm:rounded-sheet ${dark ? "on-dark bg-night text-white" : "bg-white text-ink"}`}>
      <div className="sticky top-0 px-5 pt-2.5 pb-2" style={{ background: "inherit" }}>
        <span aria-hidden className={`mx-auto mb-2 block h-1.5 w-10 rounded-full ${dark ? "bg-night-line" : "bg-line"}`} />
        <div className="flex items-center justify-between">
        <h2 className="text-xl">{title}</h2>
        <button aria-label="Close" onClick={onClose} className={`grid size-12 place-items-center rounded-full ${dark ? "hover:bg-night-2" : "hover:bg-surface"}`}><X size={24} /></button>
        </div>
      </div>
      <div className="px-5 pb-8">{children}</div>
    </dialog>
  );
}
