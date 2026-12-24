import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <Link href="/" className="-ml-3 inline-grid size-12 place-items-center rounded-full hover:bg-surface" aria-label="Home"><ArrowLeft size={24} /></Link>
      <h1 className="mt-2 text-3xl">{title}</h1>
      <p className="mt-1 text-sm text-mute">Last updated: {updated}</p>
      <div className="legal mt-6 space-y-4 text-base [&_h2]:mt-8 [&_h2]:text-xl [&_h3]:mt-5 [&_h3]:text-lg [&_a]:text-leaf [&_a]:underline [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">{children}</div>
    </main>
  );
}
