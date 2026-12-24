"use client";
import { RotateCcw } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-5 pt-16">
      <EmptyState icon={<RotateCcw size={28} />} title="Something went wrong" body="This screen didn’t load. Check your connection and try again."
        action={<Button full onClick={reset}>Try again</Button>} />
    </main>
  );
}
