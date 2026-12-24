# ChefQuest

Cook any dish, one step at a time. Say a dish or what's in your fridge, and ChefQuest gives you a recipe that fits how you eat, scales it to your servings, runs the timers while you cook and can check your progress from a photo.

## What's inside

- **Next.js 16** (App Router, server actions), React 19, Tailwind 4, TypeScript
- **Postgres through Drizzle ORM.** Locally it runs PGlite (Postgres in-process, files in `.data/`), so there is nothing to install. Set `DATABASE_URL` and the same code talks to Neon, Supabase or any Postgres.
- **AI on the server only, on free tiers.** Groq (gpt-oss-20b), then Gemini 2.5 Flash-Lite, then OpenRouter's free models. Keys never reach the browser.
- **Google sign-in** with database sessions. Guests can browse, search and cook; saving and the grocery list need an account.
- **PWA**: installable, with a small service worker.

## Run it locally

You need Node.js 20 or newer. Nothing else: the database runs inside the app.

```bash
git clone https://github.com/raajvamsy/ChefQuest.git
cd ChefQuest
git checkout rebuild-v2
npm install
cp .env.example .env.local   # then paste in the keys you have
npm run dev
```

Open http://localhost:3000.

- **Database:** the first start creates a Postgres database in `.data/pglite`, runs the migrations and adds 8 starter recipes. It stays between runs, and so does the shared recipe cache. To start fresh, stop the app and delete `.data/`.
- **Photos of your dishes:** saved in `.data/uploads`.
- **Sign in:** without Google keys, the sign-in page shows a "test cook" button, so you can try saving, the grocery list, cooking history and My dishes.
- **Keys:** at least one of `GROQ_API_KEY`, `GEMINI_API_KEY` or `OPENROUTER_API_KEY` turns on new recipes. `PEXELS_API_KEY` adds food photos. All are free.
- **Production build on your machine:** `npm run build && npm start`.

| Without this key | What happens |
| --- | --- |
| `GROQ_API_KEY` / `GEMINI_API_KEY` / `OPENROUTER_API_KEY` | Search only finds recipes already saved, and the photo check is off (needs Gemini) |
| `PEXELS_API_KEY` | Recipes show a drawn card for their kind of dish instead of a photo |
| `GOOGLE_CLIENT_ID` / `SECRET` | Only the test cook sign-in works (dev only) |

## How AI answers are reused

Every AI answer is saved in Postgres and shared by all users, so the free tiers go a long way.

- **Search by dish name:** exact saved search, then a saved search spelled almost the same (letter-pair similarity of 0.6 or more, so "pachi pullusu" finds "pachi pulusu"), then recipes already in the library, then AI. The AI also returns the corrected spelling, which is saved as its own key.
- **Cook with what I have:** the picks become one key (`src/lib/pantry-key.ts`): local names are merged (dahi and curd, aloo and potato), lists are sorted, and the time is rounded up to 15, 30, 45 or 60 minutes. Before calling the AI, any dish made earlier for anyone is reused if this person has every ingredient and utensil it needs and it fits their time. The AI is asked only for the dishes still missing.
- **Recipe steps:** written once, the first time anyone opens a recipe, then shared. Dish ids come from the title, diet and ingredients used, so the same dish is never written twice.
- **Limits:** a provider that says "too many requests" sits out until it is ready, and the next one is tried. When all are busy, people see saved dishes and a "try again in a minute" note. Each person can make `AI_DAILY_CAP_USER` (signed in) or `AI_DAILY_CAP_GUEST` new AI requests a day; cached answers don't count.

The shared cache only lasts on Vercel with a real database (`DATABASE_URL`). Without it, each server start begins empty.

## Languages

Recipes can be read in English, Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati or Punjabi. The choice is in setup, on Home and in Profile, and it also tells voice search which language to listen for.

- Every recipe is written once in English and shared by all users, so the recipe cache works across languages.
- The first time anyone asks for a language, the dish names, ingredients, steps and tips are translated in one AI call and saved in `recipe_translations`. Everyone after that gets the saved words.
- Buttons and menus stay in English for now. Each Indian script has its own Noto Sans font, loaded only when the page shows that script.

## Photos

- **Recipe photos:** Pexels by dish name, then by kind of dish (curry, dosa, biryani). Every search is saved in `photo_cache` and the photo is saved on the recipe, so each dish is looked up once for everyone. With nothing found, a card is drawn in the dish's colour with an icon for its kind (`src/components/recipe-image.tsx`).
- **Photos of dishes people cook:** added on the finish screen of cooking mode, shrunk in the browser (long side 1600px, JPEG), checked by their first bytes, 3 MB at most. They show in Profile, under My dishes, and only the person who took them can open them. Files go through `src/server/storage`: a private Supabase Storage bucket when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set (the app creates the bucket), local disk otherwise. On Vercel without Supabase Storage, the photo step is hidden, because `/tmp` is wiped. Photos are served by the app with a year-long browser cache, which keeps storage downloads low.

## Database

- Schema: `src/server/db/schema.ts`. Migrations: `drizzle/`.
- After changing the schema: `npm run db:generate`, then commit the new file in `drizzle/`.
- Locally, migrations and seed run on startup. With `DATABASE_URL` set, `npm run build` runs them first (`src/server/db/migrate.ts`).

## Deploy to Vercel

1. Create a Postgres database (Neon's free tier works) and copy its connection string.
2. In the Vercel project, set `DATABASE_URL`, the AI keys, `PEXELS_API_KEY` and the Google keys.
3. In Google Cloud, add `https://<your-domain>/api/auth/callback/google` as a redirect URI.
4. Deploy. The build migrates and seeds the database.

Without `DATABASE_URL`, a Vercel deployment falls back to PGlite in `/tmp`, which is wiped whenever the function restarts. Vercel also runs pages on separate server copies, each with its own `/tmp`. To keep AI dishes usable there, the browser keeps each recipe it shows in the tab's storage, and a page whose copy hasn't seen the dish gets it from there (`components/recipe-carrier.tsx`, `restore-recipe.tsx`). This only runs without `DATABASE_URL`. Sign-in, saved recipes, the grocery list and dish photos still need a real database there. That's fine for a quick preview, not for real users.

## Scripts

`dev`, `build`, `start`, `lint`, `typecheck`, `db:generate`, `db:migrate`.
