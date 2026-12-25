import { BottomNav } from "@/components/bottom-nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:pl-60">
      <main className="mx-auto min-h-dvh max-w-xl px-5 pb-32 pt-[max(16px,env(safe-area-inset-top))] lg:max-w-5xl lg:px-10 lg:pb-16">{children}</main>
      <BottomNav />
    </div>
  );
}
