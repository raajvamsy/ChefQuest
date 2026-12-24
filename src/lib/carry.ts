/** A recipe as the browser keeps it, so another server copy can be told about it. */
export type CarriedRecipe = {
  id: string; title: string; description: string; cuisine: string; diet: string; timeMinutes: number; difficulty: string;
  servings?: number; ingredients?: unknown[]; steps?: unknown[]; equipment?: string[]; tips?: string[]; nutrition?: unknown;
  imageUrl?: string | null; imageCredit?: string | null; imageQuery?: string | null;
  pantry?: { ingredients?: string[]; utensils?: string[]; maxMinutes?: number | null; uses?: string[] } | null;
  detailLevel?: string;
};
export const carryKey = (id: string) => `cq-recipe:${id}`;
