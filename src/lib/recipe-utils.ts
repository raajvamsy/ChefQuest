import type { Diet, Ingredient } from "@/server/db/schema";

export function slugify(title: string) {
  return title.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80);
}

/** Which recipe diets a person with this preference may see. */
export function allowedDiets(pref?: Diet | null): Diet[] {
  if (pref === "veg") return ["veg"];
  if (pref === "egg") return ["veg", "egg"];
  return ["veg", "egg", "non-veg"];
}

const FRACTIONS: [number, string][] = [[0.25, "¼"], [0.33, "⅓"], [0.5, "½"], [0.67, "⅔"], [0.75, "¾"]];

/** Shows 1.5 as "1½", 0.25 as "¼". Rounds to friendly kitchen amounts. */
export function formatAmount(n: number): string {
  if (n >= 20) return String(Math.round(n / 5) * 5);
  const whole = Math.floor(n);
  const frac = n - whole;
  if (frac < 0.12) return String(whole || (n > 0 ? "a little" : "0"));
  if (frac > 0.88) return String(whole + 1);
  const best = FRACTIONS.reduce((a, b) => (Math.abs(b[0] - frac) < Math.abs(a[0] - frac) ? b : a));
  return `${whole || ""}${best[1]}`;
}

export function scaleIngredient(ing: Ingredient, factor: number): string {
  if (ing.amount == null) return ing.note ?? "";
  const amt = formatAmount(ing.amount * factor);
  return ing.unit ? `${amt} ${ing.unit}` : amt;
}

export function formatMinutes(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

export const dietLabel: Record<Diet, string> = { veg: "Vegetarian", egg: "Contains egg", "non-veg": "Non-vegetarian" };
