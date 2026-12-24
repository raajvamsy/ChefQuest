"use client";
import { useState, useTransition } from "react";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { deleteMyAccount, signOut } from "@/app/actions";

export function AccountActions() {
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="mt-4 flex flex-col gap-2">
      <Button variant="secondary" full onClick={() => start(() => signOut())} disabled={pending}>Sign out</Button>
      <Button variant="danger" full onClick={() => setConfirm(true)}>Delete my account</Button>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Delete your account?">
        <p className="text-base">This permanently removes your saved recipes, collections, grocery list and cooking history. It can’t be undone.</p>
        <div className="mt-5 flex flex-col gap-3">
          <Button full className="!bg-mirchi" disabled={pending} onClick={() => start(() => deleteMyAccount())}>Delete permanently</Button>
          <Button variant="secondary" full onClick={() => setConfirm(false)}>Keep my account</Button>
        </div>
      </Sheet>
    </div>
  );
}
