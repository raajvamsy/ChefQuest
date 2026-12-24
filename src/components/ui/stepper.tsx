"use client";
import { Minus, Plus } from "lucide-react";

export function Stepper({ value, onChange, min = 1, max = 20, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-ctl border-[1.5px] border-control">
      <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}
        className="grid size-12 place-items-center text-leaf disabled:text-[#9aa8a0]"><Minus size={22} /></button>
      <output aria-live="polite" className="min-w-8 text-center text-lg font-bold tabular">{value}</output>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}
        className="grid size-12 place-items-center text-leaf disabled:text-[#9aa8a0]"><Plus size={22} /></button>
    </div>
  );
}
