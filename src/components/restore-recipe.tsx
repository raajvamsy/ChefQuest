"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SearchX } from "lucide-react";
import { restoreRecipe } from "@/app/actions";
import { carryKey } from "@/lib/carry";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";

/** Shown when this server copy doesn't know a recipe yet. Hands it the copy this tab kept, then reloads. */
export function RestoreRecipe({ id }: { id: string }) {
  const router = useRouter();
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let raw: string | null = null;
    try { raw = sessionStorage.getItem(carryKey(id)); } catch {}
    const data = raw ? JSON.parse(raw) : null;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = async () => {
      // The reload can reach another server copy, so try a few times before giving up.
      const r = data ? await restoreRecipe(data).catch(() => ({ ok: false })) : { ok: false };
      if (!r.ok || ++tries > 3) { setMissing(true); return; }
      router.refresh();
      timer = setTimeout(attempt, 1500);
    };
    timer = setTimeout(attempt, 0);
    return () => clearTimeout(timer);
  }, [id, router]);
  if (missing) {
    return <main className="mx-auto max-w-xl px-5 pt-16"><EmptyState icon={<SearchX size={28} />} title="This page isn’t here" body="The recipe may have been removed, or the link is wrong." action={<ButtonLink href="/home" full>Go to Cook</ButtonLink>} /></main>;
  }
  return <main className="mx-auto max-w-xl px-5 pt-16 text-center text-base text-mute" role="status">Opening the recipe…</main>;
}
