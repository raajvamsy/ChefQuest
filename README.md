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
| `GROQ_API_KEY` / `GEMINI_API_KEY` | Search only finds the starter recipes, and the photo check is off |
| `PEXELS_API_KEY` | New AI recipes show a pattern instead of a photo |
| `GOOGLE_CLIENT_ID` / `SECRET` | Only the test cook sign-in works (dev only) |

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
