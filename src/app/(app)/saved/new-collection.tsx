"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { newCollection } from "@/app/actions";

export function NewCollection() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button onClick={() => setOpen(true)} className="inline-flex min-h-12 items-center gap-1.5 px-1 text-base font-semibold text-leaf"><Plus size={20} aria-hidden />New</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="New collection">
        <form onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await newCollection(name); if (r.ok) { setOpen(false); setName(""); router.push(`/saved/${r.id}`); } else setErr(r.error ?? "Couldn’t create it"); }); }}>
          <label htmlFor="cname" className="text-base font-semibold">Name</label>
          <input id="cname" value={name} onChange={(e) => { setName(e.target.value); setErr(null); }} placeholder="Weekday dinners" autoFocus
            aria-invalid={Boolean(err)} aria-describedby={err ? "cerr" : undefined}
            className="mt-2 h-14 w-full rounded-full border-2 border-transparent bg-surface px-5 text-[17px] outline-none placeholder:text-mute focus:border-leaf focus:bg-white" />
          {err && <p id="cerr" className="mt-2 text-sm text-mirchi">{err}</p>}
          <Button type="submit" full className="mt-5" disabled={!name.trim() || pending}>Create collection</Button>
        </form>
      </Sheet>
    </>
  );
}
