import "server-only";
import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";
import type { Diet } from "../db/schema";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const groqKey = () => process.env.GROQ_API_KEY ?? "";
const geminiKey = () => process.env.GEMINI_API_KEY ?? "";
const GROQ_MODEL = process.env.GROQ_TEXT_MODEL || "qwen/qwen3-32b";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export const aiAvailable = () => Boolean(groqKey() || geminiKey());
export const visionAvailable = () => Boolean(geminiKey());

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

async function groqJson(prompt: string, model = GROQ_MODEL, maxTokens?: number): Promise<unknown> {
  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${groqKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model, temperature: 0.4, max_tokens: maxTokens,
      messages: [
        { role: "system", content: "Return strictly valid JSON only, with no markdown." },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}`);
  const data = await res.json();
  return JSON.parse(extractJson(String(data?.choices?.[0]?.message?.content ?? "")));
}

async function geminiJson(prompt: string, image?: { data: string; mimeType: string }): Promise<unknown> {
  const model = new GoogleGenerativeAI(geminiKey()).getGenerativeModel({
    model: GEMINI_MODEL, generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
  });
  const parts = image ? [{ text: prompt }, { inlineData: image }] : [{ text: prompt }];
  const r = await model.generateContent(parts);
  return JSON.parse(extractJson(r.response.text()));
}

/** Groq first (fast, cheap), Gemini as fallback. */
async function json(prompt: string): Promise<unknown> {
  if (groqKey()) {
    try { return await groqJson(prompt); } catch (e) { if (!geminiKey()) throw e; }
  }
  if (geminiKey()) return geminiJson(prompt);
  throw new Error("No AI key configured");
}

const dietWords = (d?: Diet | null) =>
  d === "veg" ? "strictly vegetarian (no meat, fish or eggs)" : d === "egg" ? "vegetarian, eggs allowed, no meat or fish" : null;

// ---------- spell correction ----------
export async function correctQuery(raw: string): Promise<string> {
  if (!groqKey() || raw.trim().length < 3) return raw;
  try {
    const out = (await groqJson(
      `Fix typos and transliteration errors in this food search, keeping the dish the person meant. Reply {"corrected":"..."}. Examples: "pachi oulusu"->"pachi pulusu", "chiken currry"->"chicken curry", "biryaani"->"biryani". Query: ${JSON.stringify(raw)}`,
      "llama-3.1-8b-instant", 60,
    )) as { corrected?: string };
    return out?.corrected?.trim() || raw;
  } catch {
    return raw;
  }
}

// ---------- search ----------
const Summary = z.object({
  title: z.string().min(2),
  description: z.string().default(""),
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
Return {"recipes":[{"title":"","description":"one sentence on why it is good","cuisine":"e.g. Andhra","diet":"veg|egg|non-veg","timeMinutes":30,"difficulty":"Easy|Medium|Hard","imageQuery":"2-4 English words to find a photo of the finished dish"}]}`;
  const raw = (await json(prompt)) as { recipes?: unknown[] } | unknown[];
  const list = Array.isArray(raw) ? raw : raw?.recipes ?? [];
  return list.map((r) => Summary.safeParse(r)).filter((r) => r.success).map((r) => r.data);
}

// ---------- from what you have ----------
const PantryIdea = Summary.extend({
  uses: z.array(z.string()).catch([]),
  utensils: z.array(z.string()).catch([]),
});
export type PantryIdea = z.infer<typeof PantryIdea>;

export async function generateFromPantry(opts: { ingredients: string[]; utensils: string[]; maxMinutes: number | null; diet?: Diet | null; count?: number }) {
  const { ingredients, utensils, maxMinutes, diet, count = 4 } = opts;
  const rule = dietWords(diet);
  const prompt = `You are an experienced Indian home cook helping someone decide what to cook right now.
They have ONLY these ingredients: ${ingredients.join(", ")}.
They can also use basics: salt, oil or ghee, water, sugar, turmeric, red chilli powder, mustard and cumin seeds.
They can ONLY cook with: ${utensils.length ? utensils.join(", ") : "a stove with one pan and one pot"}.
${maxMinutes ? `It must be ready in ${maxMinutes} minutes or less, counting prep.` : ""}
${rule ? `Every recipe must be ${rule}.` : ""}
Suggest ${count} different, real dishes that need nothing else. Do not add any ingredient that is not listed or a basic. Prefer dishes that use most of what they have, and vary the style (dry, gravy, rice or bread, snack).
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
  return Check.parse(await geminiJson(prompt, image));
}

// ---------- voice ----------
export async function transcribe(audio: { data: string; mimeType: string }): Promise<string> {
  const out = (await geminiJson(
    'Transcribe what the person says. It is a food or recipe search, possibly in Telugu, Hindi or English; reply with the dish or ingredients in English letters. Return {"text":""}',
    audio,
  )) as { text?: string };
  return String(out?.text ?? "").trim();
}
