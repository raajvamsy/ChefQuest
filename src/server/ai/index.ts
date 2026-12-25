import "server-only";
import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";
import type { Diet } from "../db/schema";

const GROQ_URL = `${process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1"}/chat/completions`;
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const groqKey = () => process.env.GROQ_API_KEY ?? "";
const geminiKey = () => process.env.GEMINI_API_KEY ?? "";
const openrouterKey = () => process.env.OPENROUTER_API_KEY ?? "";
const GROQ_MODEL = process.env.GROQ_TEXT_MODEL || "openai/gpt-oss-20b";
const GEMINI_TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash-lite";
const GEMINI_VISION_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "openrouter/free";

export const aiAvailable = () => Boolean(groqKey() || geminiKey() || openrouterKey());
export const visionAvailable = () => Boolean(geminiKey());

/** Every free provider was busy or out of quota. The app shows "try again soon" for this. */
export class AiBusyError extends Error {
  constructor(public retryAfterSec: number) { super("All AI providers are busy"); }
}

function extractJson(text: string): string {
  const t = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenced = t.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const starts = [t.indexOf("["), t.indexOf("{")].filter((n) => n >= 0);
  if (!starts.length) return t;
  const start = Math.min(...starts);
  const end = Math.max(t.lastIndexOf("]"), t.lastIndexOf("}"));
  return end > start ? t.slice(start, end + 1) : t;
}

class RateLimited extends Error { constructor(public waitSec: number) { super("rate limited"); } }

// Providers that said "too many requests" sit out until this time (per server instance).
const coolUntil = new Map<string, number>();
const cooling = (name: string) => (coolUntil.get(name) ?? 0) > Date.now();
const retryAfter = (res: Response, fallback: number) => {
  const h = Number(res.headers.get("retry-after"));
  return Number.isFinite(h) && h > 0 ? Math.min(h, 3600) : fallback;
};

async function openAiCompatible(url: string, key: string, model: string, prompt: string, maxTokens?: number, extraHeaders: Record<string, string> = {}): Promise<unknown> {
  const call = async (strictJson: boolean) => fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...extraHeaders },
    body: JSON.stringify({
      model, temperature: 0.4, max_tokens: maxTokens,
      ...(strictJson ? { response_format: { type: "json_object" } } : {}),
      ...(model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
      messages: [
        { role: "system", content: "Return strictly valid JSON only, with no markdown." },
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(45_000),
  });
  let res = await call(true);
  // Groq answers 400 when the model's JSON didn't pass its own check. Ask once more without that check and read the JSON ourselves.
  if (res.status === 400) {
    const body = await res.text();
    console.error(`[ai] ${model} 400`, body.slice(0, 300));
    if (/json_validate_failed|failed_generation|response_format/i.test(body)) res = await call(false);
  }
  if (res.status === 429 || res.status === 503) throw new RateLimited(retryAfter(res, 60));
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  const data = await res.json();
  return JSON.parse(extractJson(String(data?.choices?.[0]?.message?.content ?? "")));
}

async function geminiJson(prompt: string, image?: { data: string; mimeType: string }, model = image ? GEMINI_VISION_MODEL : GEMINI_TEXT_MODEL): Promise<unknown> {
  const m = new GoogleGenerativeAI(geminiKey()).getGenerativeModel({
    model, generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
  });
  const parts = image ? [{ text: prompt }, { inlineData: image }] : [{ text: prompt }];
  try {
    const r = await m.generateContent(parts);
    return JSON.parse(extractJson(r.response.text()));
  } catch (e) {
    const msg = String(e);
    if (/429|quota|exhausted|rate/i.test(msg)) throw new RateLimited(60);
    throw e;
  }
}

const providers: { name: string; ok: () => boolean; run: (p: string) => Promise<unknown> }[] = [
  { name: "groq", ok: () => !!groqKey(), run: (p) => openAiCompatible(GROQ_URL, groqKey(), GROQ_MODEL, p) },
  { name: "gemini", ok: () => !!geminiKey(), run: (p) => geminiJson(p) },
  { name: "openrouter", ok: () => !!openrouterKey(), run: (p) => openAiCompatible(OPENROUTER_URL, openrouterKey(), OPENROUTER_MODEL, p, undefined, { "X-Title": "ChefQuest" }) },
];

/** Tries each free provider in turn. A provider that is rate limited sits out for a while. */
async function json(prompt: string): Promise<unknown> {
  let lastError: unknown = null;
  let shortestWait = 300;
  let tried = 0;
  for (const p of providers) {
    if (!p.ok()) continue;
    if (cooling(p.name)) { shortestWait = Math.min(shortestWait, Math.ceil(((coolUntil.get(p.name) ?? 0) - Date.now()) / 1000)); continue; }
    tried++;
    try {
      return await p.run(prompt);
    } catch (e) {
      lastError = e;
      if (e instanceof RateLimited) { coolUntil.set(p.name, Date.now() + e.waitSec * 1000); shortestWait = Math.min(shortestWait, e.waitSec); }
      console.error(`[ai] ${p.name} failed`, e instanceof Error ? e.message : e);
    }
  }
  if (!aiAvailable()) throw new Error("No AI key configured");
  if (!tried || lastError instanceof RateLimited) throw new AiBusyError(shortestWait);
  throw lastError ?? new Error("AI failed");
}

const dietWords = (d?: Diet | null) =>
  d === "veg" ? "strictly vegetarian (no meat, fish or eggs)" : d === "egg" ? "vegetarian, eggs allowed, no meat or fish" : null;

// ---------- spell correction ----------
/** Spelling is fixed inside the search call itself, so this costs no extra AI request. */
export async function correctQuery(raw: string): Promise<string> {
  return raw;
}

// ---------- search ----------
/** Some models answer in all lower case; titles and sentences should start with a capital. */
const sentence = (v: string) => v.trim().replace(/^./, (c) => c.toUpperCase());

const Summary = z.object({
  title: z.string().min(2).transform(sentence),
  description: z.string().default("").transform(sentence),
  cuisine: z.string().default(""),
  diet: z.enum(["veg", "egg", "non-veg"]).catch("veg"),
  timeMinutes: z.coerce.number().int().min(1).max(600).catch(30),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).catch("Easy"),
  imageQuery: z.string().default(""),
});
export type RecipeSummary = z.infer<typeof Summary>;

export async function generateSummaries(opts: { query: string; diet?: Diet | null; ingredients?: string[]; count?: number }) {
  const { query, diet, ingredients = [], count = 6 } = opts;
  const rule = dietWords(diet);
  const prompt = `You are an experienced Indian home cook and recipe editor.
Suggest ${count} real, well-known recipes for: ${JSON.stringify(query)}.
${rule ? `Every recipe must be ${rule}.` : ""}
${ingredients.length ? `The cook has: ${ingredients.join(", ")}. Prefer recipes that use mostly these, plus basic pantry items (salt, oil, water, common spices).` : ""}
If the query names a specific dish, the first result must be that exact dish made the traditional way, then close variations.
For drinks or breads, give recipes for making that item itself.
Write plain, friendly English. Titles in sentence case, no emoji.
If the query looks misspelt, also return "corrected" with the dish name they meant, else "corrected":"".
Return {"corrected":"","recipes":[{"title":"","description":"one sentence on why it is good","cuisine":"e.g. Andhra","diet":"veg|egg|non-veg","timeMinutes":30,"difficulty":"Easy|Medium|Hard","imageQuery":"2-4 English words to find a photo of the finished dish"}]}`;
  const raw = (await json(prompt)) as { recipes?: unknown[]; corrected?: string } | unknown[];
  const list = Array.isArray(raw) ? raw : raw?.recipes ?? [];
  const corrected = Array.isArray(raw) ? "" : String(raw?.corrected ?? "").trim();
  return Object.assign(list.map((r) => Summary.safeParse(r)).filter((r) => r.success).map((r) => r.data), { corrected });
}

// ---------- from what you have ----------
const PantryIdea = Summary.extend({
  uses: z.array(z.string()).catch([]),
  utensils: z.array(z.string()).catch([]),
});
export type PantryIdea = z.infer<typeof PantryIdea>;

export async function generateFromPantry(opts: { ingredients: string[]; utensils: string[]; maxMinutes: number | null; diet?: Diet | null; count?: number; avoid?: string[] }) {
  const { ingredients, utensils, maxMinutes, diet, count = 4, avoid = [] } = opts;
  const rule = dietWords(diet);
  const prompt = `You are an experienced Indian home cook helping someone decide what to cook right now.
They have ONLY these ingredients: ${ingredients.join(", ")}.
They can also use basics: salt, oil or ghee, water, sugar, turmeric, red chilli powder, mustard and cumin seeds.
They can ONLY cook with: ${utensils.length ? utensils.join(", ") : "a stove with one pan and one pot"}.
${maxMinutes ? `It must be ready in ${maxMinutes} minutes or less, counting prep.` : ""}
${rule ? `Every recipe must be ${rule}.` : ""}
Suggest ${count} different, real dishes that need nothing else.${avoid.length ? ` Do not suggest these, they are already shown: ${avoid.join(", ")}.` : ""} Do not add any ingredient that is not listed or a basic. Prefer dishes that use most of what they have, and vary the style (dry, gravy, rice or bread, snack).
For each, "uses" lists the ingredients from their list that the dish uses, and "utensils" lists which of their utensils it needs.
Write plain, friendly English. Titles in sentence case, no emoji.
Return {"recipes":[{"title":"","description":"one sentence on what it is","cuisine":"e.g. Andhra","diet":"veg|egg|non-veg","timeMinutes":25,"difficulty":"Easy|Medium|Hard","imageQuery":"2-4 English words to find a photo of the finished dish","uses":[""],"utensils":[""]}]}`;
  const raw = (await json(prompt)) as { recipes?: unknown[] } | unknown[];
  const list = Array.isArray(raw) ? raw : raw?.recipes ?? [];
  return list.map((r) => PantryIdea.safeParse(r)).filter((r) => r.success).map((r) => r.data)
    .filter((r) => !maxMinutes || r.timeMinutes <= maxMinutes + 5);
}

// ---------- details ----------
const Aisles = ["Vegetables & fruit", "Dairy & eggs", "Meat & fish", "Grains & flours", "Spices & masalas", "Oils & condiments", "Other"] as const;
const Details = z.object({
  description: z.string().default(""),
  servings: z.coerce.number().int().min(1).max(20).catch(2),
  timeMinutes: z.coerce.number().int().min(1).max(600).catch(30),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).catch("Easy"),
  ingredients: z.array(z.object({
    item: z.string(),
    amount: z.coerce.number().positive().nullable().catch(null),
    unit: z.string().nullable().catch(null),
    note: z.string().nullable().catch(null),
    aisle: z.enum(Aisles).catch("Other"),
  })).min(1),
  steps: z.array(z.object({
    text: z.string(),
    uses: z.array(z.coerce.number().int()).catch([]),
    timerSeconds: z.coerce.number().int().positive().nullable().catch(null),
    timerLabel: z.string().nullable().catch(null),
    visualCheck: z.boolean().catch(false),
  })).min(1),
  equipment: z.array(z.string()).catch([]),
  tips: z.array(z.string()).catch([]),
  nutrition: z.object({
    calories: z.coerce.number(), protein: z.coerce.number(), carbs: z.coerce.number(), fat: z.coerce.number(),
  }).nullable().catch(null),
});
export type RecipeDetails = z.infer<typeof Details>;

export async function generateDetails(title: string, diet: Diet, hint = "") {
  const rule = dietWords(diet);
  const prompt = `You are an experienced Indian home cook writing a recipe for a cooking app used on a phone in the kitchen.
Recipe: ${JSON.stringify(title)}. ${hint}
${rule ? `It must be ${rule}.` : ""}
Rules:
- 5 to 9 steps. Each step is one action a beginner can follow, 1 to 2 short sentences, with heat level and a visual or smell cue for doneness.
- "uses" lists the zero-based indexes of ingredients used in that step.
- Add timerSeconds and a 2-3 word timerLabel only for steps that wait on time (frying, simmering, resting). Do not invent timers for chopping.
- visualCheck true only when doneness can be judged from a photo (colour, texture).
- Ingredients: amount as a number when measurable, unit like g, ml, cup, tbsp, tsp, medium, cloves; use note for "to taste" or "a pinch" with amount null. Put preparation in the item ("Onion, sliced").
- aisle must be one of: ${Aisles.join(", ")}.
- nutrition per serving, approximate, numbers only (calories kcal, protein/carbs/fat grams).
Return {"description":"","servings":2,"timeMinutes":30,"difficulty":"Easy","ingredients":[{"item":"","amount":1,"unit":"","note":null,"aisle":""}],"steps":[{"text":"","uses":[0],"timerSeconds":null,"timerLabel":null,"visualCheck":false}],"equipment":[""],"tips":[""],"nutrition":{"calories":0,"protein":0,"carbs":0,"fat":0}}`;
  return Details.parse(await json(prompt));
}

// ---------- photo check ----------
const Check = z.object({
  verdict: z.enum(["looks-good", "not-yet", "unsure"]).catch("unsure"),
  message: z.string().catch("I couldn't read that photo. Try again with the pan in good light."),
});
export type PhotoCheck = z.infer<typeof Check>;

export async function checkStepPhoto(step: string, image: { data: string; mimeType: string }): Promise<PhotoCheck> {
  const prompt = `A home cook is on this step: ${JSON.stringify(step)}
Look at the photo of their pan or dish and judge only this step.
verdict: "looks-good" if the step looks done, "not-yet" if it needs more time or a fix, "unsure" if the photo shows no food or is too dark or blurry.
message: one or two short, kind sentences telling them what you see and exactly what to do next (for example "Give it 2 more minutes until the edges turn brown.").
Return {"verdict":"","message":""}`;
  return Check.parse(await geminiJson(prompt, image, GEMINI_VISION_MODEL));
}

// ---------- voice ----------
export async function transcribe(audio: { data: string; mimeType: string }, language = "English"): Promise<string> {
  const out = (await geminiJson(
    `Transcribe what the person says. It is a food or recipe search, most likely in ${language}, possibly mixed with English. Reply with the dish or ingredients in English letters. Return {"text":""}`,
    audio, GEMINI_VISION_MODEL,
  )) as { text?: string };
  return String(out?.text ?? "").trim();
}

// ---------- translation ----------
const langRule = (language: string) =>
  `Translate into ${language}, written in its own script, as a home cook in India would say it. Keep dish names people know by their local name (for example dosa, pulao, sambar) in that language's script. Keep numbers as digits. Return plain words, no transliteration in brackets.`;

/** Card titles and descriptions, in one call for the whole list. */
export async function translateCards(language: string, items: { id: string; title: string; description: string }[]) {
  const prompt = `${langRule(language)}
Translate each item's title and description. Keep every id exactly as given.
Items: ${JSON.stringify(items)}
Return {"items":[{"id":"","title":"","description":""}]}`;
  const raw = (await json(prompt)) as { items?: { id?: string; title?: string; description?: string }[] };
  return (raw.items ?? []).filter((x) => x.id && x.title).map((x) => ({ id: String(x.id), title: String(x.title), description: String(x.description ?? "") }));
}

/** A whole recipe's words. Lists come back in the same order and length. */
export async function translateRecipe(language: string, r: { title: string; description: string; ingredients: string[]; steps: { text: string; timerLabel?: string | null }[]; tips: string[]; equipment: string[] }) {
  const prompt = `${langRule(language)}
Translate this recipe. Keep each list in the same order and the same length. Do not add or drop steps.
Recipe: ${JSON.stringify(r)}
Return {"title":"","description":"","ingredients":[""],"steps":[{"text":"","timerLabel":null}],"tips":[""],"equipment":[""]}`;
  const out = (await json(prompt)) as Partial<typeof r>;
  const same = <T,>(a: T[] | undefined, b: unknown[]) => (Array.isArray(a) && a.length === b.length ? a : null);
  return {
    title: String(out.title || r.title),
    description: String(out.description ?? r.description),
    ingredients: same(out.ingredients?.map(String), r.ingredients),
    steps: same(out.steps?.map((s) => ({ text: String(s?.text ?? ""), timerLabel: s?.timerLabel ? String(s.timerLabel) : null })), r.steps),
    tips: same(out.tips?.map(String), r.tips),
    equipment: same(out.equipment?.map(String), r.equipment),
  };
}
