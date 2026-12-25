import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 pt-16">
      <EmptyState icon={<SearchX size={28} />} title="This page isn’t here" body="The recipe may have been removed, or the link is wrong." action={<ButtonLink href="/home" full>Go to Cook</ButtonLink>} />
    </main>
  );
}
