import { getPrefs } from "@/server/prefs";
import { safeNext } from "@/lib/safe-next";
import { Onboarding } from "./onboarding";

export const metadata = { title: "Set up" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; edit?: string }> }) {
  const sp = await searchParams;
  const prefs = await getPrefs();
  return <Onboarding initial={prefs} next={safeNext(sp.next)} editing={Boolean(sp.edit)} />;
}
