import { BottomNav } from "@/components/bottom-nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto min-h-dvh max-w-xl px-5 pb-32 pt-[max(16px,env(safe-area-inset-top))]">{children}</main>
      <BottomNav />
    </>
  );
}
