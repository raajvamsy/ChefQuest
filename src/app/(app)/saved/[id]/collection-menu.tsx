"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { Button, IconButton } from "@/components/ui/button";
import { deleteCollectionAction, renameCollectionAction } from "@/app/actions";

export function CollectionMenu({ id, name: initial }: { id: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [name, setName] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <>
      <IconButton label="Collection options" onClick={() => setOpen(true)}><MoreHorizontal size={24} /></IconButton>
      <Sheet open={open} onClose={() => { setOpen(false); setConfirm(false); }} title="Collection">
        {!confirm ? (
          <>
            <form onSubmit={(e) => { e.preventDefault(); start(async () => { await renameCollectionAction(id, name); setOpen(false); router.refresh(); }); }}>
              <label htmlFor="rn" className="text-base font-semibold">Name</label>
              <input id="rn" value={name} onChange={(e) => setName(e.target.value)} className="mt-2 h-14 w-full rounded-full border-2 border-transparent bg-surface px-5 text-[17px] outline-none placeholder:text-mute focus:border-leaf focus:bg-white" />
              <Button type="submit" full className="mt-4" disabled={!name.trim() || pending}>Save name</Button>
            </form>
            <Button variant="danger" full className="mt-3" onClick={() => setConfirm(true)}>Delete collection</Button>
          </>
        ) : (
          <>
            <p className="text-base">Delete “{initial}”? The recipes stay in Saved.</p>
            <div className="mt-5 flex flex-col gap-3">
              <Button full className="!bg-mirchi" disabled={pending} onClick={() => start(() => deleteCollectionAction(id))}>Delete</Button>
              <Button variant="secondary" full onClick={() => setConfirm(false)}>Keep it</Button>
            </div>
          </>
        )}
      </Sheet>
    </>
  );
}
