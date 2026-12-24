# ChefQuest

Cook any dish, one step at a time. Say a dish or what's in your fridge, and ChefQuest gives you a recipe that fits how you eat, scales it to your servings, runs the timers while you cook and can check your progress from a photo.

## What's inside

- **Next.js 16** (App Router, server actions), React 19, Tailwind 4, TypeScript
- **Postgres through Drizzle ORM.** Locally it runs PGlite (Postgres in-process, files in `.data/`), so there is nothing to install. Set `DATABASE_URL` and the same code talks to Neon, Supabase or any Postgres.
- **AI on the server only.** Groq (Qwen 3 32B) first, Gemini 2.5 Flash as fallback. Keys never reach the browser.
- **Google sign-in** with database sessions. Guests can browse, search and cook; saving and the grocery list need an account.
- **PWA**: installable, with a small service worker.

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional, everything works without keys
npm run dev
```

Open http://localhost:3000. The first start creates the local database and adds 8 starter recipes. Without Google keys, the sign-in page shows a "test cook" button so you can try the signed-in screens.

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

## Photos

- **Recipe photos:** Pexels by dish name, then by kind of dish (curry, dosa, biryani). Every search is saved in `photo_cache` and the photo is saved on the recipe, so each dish is looked up once for everyone. With nothing found, a card is drawn in the dish's colour with an icon for its kind (`src/components/recipe-image.tsx`).
- **Photos of dishes people cook:** added on the finish screen of cooking mode, shrunk in the browser (long side 1600px, JPEG), checked by their first bytes, 3 MB at most. They show in Profile, under My dishes, and only the person who took them can open them. Files go through `src/server/storage`, which writes to local disk today.

## Database

- Schema: `src/server/db/schema.ts`. Migrations: `drizzle/`.
- After changing the schema: `npm run db:generate`, then commit the new file in `drizzle/`.
- Locally, migrations and seed run on startup. With `DATABASE_URL` set, `npm run build` runs them first (`src/server/db/migrate.ts`).

## Deploy to Vercel

1. Create a Postgres database (Neon's free tier works) and copy its connection string.
2. In the Vercel project, set `DATABASE_URL`, the AI keys, `PEXELS_API_KEY` and the Google keys.
3. In Google Cloud, add `https://<your-domain>/api/auth/callback/google` as a redirect URI.
4. Deploy. The build migrates and seeds the database.

Without `DATABASE_URL`, a Vercel deployment falls back to PGlite in `/tmp`, which is wiped whenever the function restarts. That's fine for a quick preview, not for real users.

## Scripts

`dev`, `build`, `start`, `lint`, `typecheck`, `db:generate`, `db:migrate`.
