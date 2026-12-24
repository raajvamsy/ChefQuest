import { CookWithForm } from "./cook-with-form";
import { getPrefs } from "@/server/prefs";

export const metadata = { title: "Cook with what I have" };

export default async function CookWith() {
  const prefs = await getPrefs();
  return <CookWithForm diet={prefs.diet ?? null} />;
}
