"use client";
import { Minus, Plus } from "lucide-react";

export function Stepper({ value, onChange, min = 1, max = 20, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string }) {
  const btn = "grid size-11 place-items-center rounded-full bg-white text-ink shadow-card disabled:bg-transparent disabled:text-control disabled:shadow-none";
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-1 rounded-full bg-surface p-1">
      <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className={btn}><Minus size={20} /></button>
      <output aria-live="polite" className="min-w-9 text-center text-lg font-bold tabular">{value}</output>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className={btn}><Plus size={20} /></button>
    </div>
  );
}
