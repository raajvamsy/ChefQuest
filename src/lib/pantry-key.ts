/**
 * Turns what someone picked into one shared cache key, so everyone who picks the
 * same things (in any order, spelling or local name) gets the same saved recipes.
 */

/** Names that mean the same thing. The first name in each group is the one we keep. */
export const SAME_AS: string[][] = [
  ["rava", "rawa", "semolina", "sooji", "suji", "upma rava"],
  ["curd", "yogurt", "yoghurt", "dahi", "perugu"],
  ["coriander", "coriander leaves", "cilantro", "kothimeera", "dhania"],
  ["besan", "gram flour", "chickpea flour", "senaga pindi"],
  ["green chilli", "green chillies", "green chili", "chilli", "chillies", "mirchi"],
  ["tomato", "tomatoes"],
  ["onion", "onions", "pyaz", "ullipaya"],
  ["potato", "potatoes", "aloo", "alu", "bangaladumpa"],
  ["chickpeas", "chana", "chole", "kabuli chana"],
  ["okra", "bhindi", "lady finger", "ladies finger", "bendakaya"],
  ["spinach", "palak", "palakura"],
  ["brinjal", "eggplant", "aubergine", "baingan", "vankaya"],
  ["wheat flour", "atta", "whole wheat flour", "godhuma pindi"],
  ["egg", "eggs", "anda", "guddu"],
  ["paneer", "cottage cheese"],
  ["rice", "white rice", "basmati rice", "sona masoori"],
  ["toor dal", "tur dal", "arhar dal", "kandi pappu"],
  ["moong dal", "mung dal", "pesara pappu"],
  ["chicken", "chicken pieces", "kodi"],
  ["peas", "green peas", "matar", "batani"],
  ["capsicum", "bell pepper", "shimla mirch"],
  ["ginger garlic paste", "ginger-garlic paste", "gg paste"],
];

const lookup = new Map<string, string>();
for (const group of SAME_AS) for (const name of group) lookup.set(name, group[0]);

/** "Tomatoes " and "tomato" both become "tomato". */
export function canonical(item: string): string {
  const s = item.toLowerCase().replace(/\(.*?\)/g, "").split(",")[0].replace(/[^a-z\s-]/g, " ").replace(/\s+/g, " ").trim();
  if (lookup.has(s)) return lookup.get(s)!;
  const singular = s.endsWith("es") ? s.slice(0, -2) : s.endsWith("s") ? s.slice(0, -1) : s;
  return lookup.get(singular) ?? s;
}

/** Every local name for one item, used to match a recipe's ingredient list. */
export function namesFor(item: string): string[] {
  const c = canonical(item);
  return SAME_AS.find((g) => g[0] === c) ?? [c];
}

export const canonicalList = (items: string[]) => [...new Set(items.map(canonical).filter(Boolean))].sort();

/** Time picks round up to the next bucket, so 25 and 30 minutes share results. */
export function timeBucket(minutes: number | null): number | null {
  if (!minutes) return null;
  for (const b of [15, 30, 45, 60]) if (minutes <= b) return b;
  return null;
}

export function pantryKey(opts: { ingredients: string[]; utensils: string[]; maxMinutes: number | null; diets: string[] }) {
  return [
    "pantry",
    canonicalList(opts.ingredients).join(","),
    canonicalList(opts.utensils).join(","),
    timeBucket(opts.maxMinutes) ?? "any",
    [...opts.diets].sort().join(","),
  ].join("|");
}

/** "Pachi  Pulusu!" becomes "pachi pulusu". */
export const searchText = (q: string) => q.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

/** How alike two short strings are, from 0 to 1 (letter pairs, like Postgres pg_trgm). */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const pairs = (s: string) => { const out: string[] = []; const t = ` ${s} `; for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2)); return out; };
  const pa = pairs(a); const pb = pairs(b);
  const counts = new Map<string, number>();
  for (const p of pb) counts.set(p, (counts.get(p) ?? 0) + 1);
  let hit = 0;
  for (const p of pa) { const n = counts.get(p) ?? 0; if (n) { hit++; counts.set(p, n - 1); } }
  return (2 * hit) / (pa.length + pb.length);
}
