/** Languages recipes can be written in. Same list as ChefQuest v1. */
export const LANGUAGES = [
  { code: "en", name: "English", native: "English", locale: "en-IN" },
  { code: "hi", name: "Hindi", native: "हिन्दी", locale: "hi-IN" },
  { code: "te", name: "Telugu", native: "తెలుగు", locale: "te-IN" },
  { code: "ta", name: "Tamil", native: "தமிழ்", locale: "ta-IN" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ", locale: "kn-IN" },
  { code: "ml", name: "Malayalam", native: "മലയാളം", locale: "ml-IN" },
  { code: "mr", name: "Marathi", native: "मराठी", locale: "mr-IN" },
  { code: "bn", name: "Bengali", native: "বাংলা", locale: "bn-IN" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી", locale: "gu-IN" },
  { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ", locale: "pa-IN" },
] as const;

export type Lang = (typeof LANGUAGES)[number]["code"];
export const LANG_CODES = LANGUAGES.map((l) => l.code) as [Lang, ...Lang[]];
export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANG_CODES as string[]).includes(v);
export const langInfo = (code: string | null | undefined) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
