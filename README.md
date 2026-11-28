# FitEat

**Your personal food companion.** FitEat reads your body stats and blood report, then plans food from your own region's kitchen. It helps you lose or gain weight at a safe pace while keeping your vitals in mind. Each day you snap your meals, and a companion chat keeps you on track.

> FitEat gives general nutrition guidance, not medical advice. It does not diagnose or treat any condition.

## What works today (web prototype)

| Flow | What happens |
| --- | --- |
| **Onboarding** | Height, weight, age, sex, activity, country/region, cuisines, diet type (veg, Jain, halal…), allergies, conditions, and a goal (lose/gain/maintain, target weight and date). |
| **Body and targets** | BMI (Asia-Pacific cut-offs for Asian countries), BMR (Mifflin-St Jeor), TDEE and a safe calorie target: at most 1 kg/week loss or 0.5 kg/week gain, never below 1200/1500 kcal. |
| **Blood report** | Upload a PDF or photo. Values like HbA1c, glucose, lipids, vitamin D/B12, Hb, ferritin, TSH, creatinine and uric acid are extracted. **You review and confirm them** before they are used. SI units (mmol/L etc.) are converted. |
| **Lab rules → diet constraints** | Deterministic rules turn markers into constraints (e.g. prediabetic HbA1c → low-GI, less refined carbs; high LDL → less saturated fat; raised creatinine → moderate protein + "see your doctor"). |
| **Weekly plan** | 7 days × breakfast/lunch/snack/dinner made of regional, locally available dishes. The plan follows the calorie and macro targets and the lab constraints, and is then checked automatically for calorie drift and allergens. |
| **Meal photo log** | Snap a meal. You get an editable estimate of items, portions, kcal and macros, then log it. Today's intake is tracked against the targets. |
| **Companion** | A streaming chat that knows your profile, labs, plan and what you ate today. It suggests swaps, offers encouragement and checks in on you. |
| Workouts, Recipes | Placeholders for the next iterations. |

Without an API key everything runs in **demo mode** with a built-in mock AI. Add `ANTHROPIC_API_KEY` and the four AI tasks (lab extraction, meal estimate, plan, companion) use Claude.

## Repository layout

```
apps/web/          Next.js 16 web app (App Router, Tailwind 4, Prisma + SQLite)
  src/app/(app)/   pages: onboarding, dashboard, health, plan, meals, companion
  src/app/api/     JSON API (also the future backend for the mobile apps)
  src/lib/ai/      AIProvider interface, mock provider, Claude provider
  src/lib/context.ts  builds the per-user context fed to every AI call
  prisma/          schema + migrations
packages/core/     platform-agnostic TypeScript: zod schemas, body math, lab rules,
                   nutrition math, plan validation (+ tests). Reused by the native apps.
```

Safety-critical numbers (calorie targets, lab interpretation, plan checks) are computed **in code** in `packages/core`, not by the AI. The AI only receives them as fixed inputs.

## Getting started

Requires Node 22+ and pnpm 10.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env
pnpm --filter web exec prisma migrate deploy
pnpm --filter web exec prisma generate
pnpm dev
```

Open http://localhost:3000. To use Claude, set `ANTHROPIC_API_KEY` in `apps/web/.env`.

Useful commands:

```bash
pnpm test        # core unit tests
pnpm typecheck
pnpm lint
pnpm build
```

## Roadmap

1. **Validate the idea on the web** (this repo, now).
2. Real authentication and per-user data access. Health data needs it before any deployment; today a single demo user is used (`apps/web/src/lib/user.ts`).
3. Hosted Postgres, encrypted file storage for reports and photos, data export/delete.
4. **Native iOS and Android** with Expo / React Native in `apps/mobile`, reusing `@fiteat/core` and the `/api` routes.
5. Workouts (activity-adjusted targets), recipes, reminders and push nudges from the companion, progress insights.
6. Clinical review of lab thresholds and guidance in `packages/core/src/labs.ts`.

## Privacy

Uploaded reports and photos are stored under `apps/web/uploads/` and the database in `apps/web/dev.db`. Both are git-ignored. Never commit real health data.
