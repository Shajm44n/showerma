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
| **Daily budget** | Set a daily food budget. Plans show an estimated home-cooking cost per meal, logged meals can record what you paid, and the dashboard shows what's left. |
| **Delivery picks (Swiggy)** | Connect your Swiggy account (phone + OTP). FitEat searches Swiggy restaurants and menus through Swiggy's official [MCP server](https://github.com/Swiggy/swiggy-mcp-server-manifest) and suggests meals that fit your remaining budget, calories, diet, allergies and blood-report constraints. It's **read-only**: cart, order and payment tools are never exposed to the AI, and you order in the Swiggy app. |
| **Connect your AI (Claude + Zomato/Swiggy)** | FitEat is also an MCP server (`/api/mcp`). Add it to your own Claude account as a custom connector (works on Claude's free plan) with a personal key from **Connect AI**. Claude reads your calories, budget, diet and blood-report limits from FitEat, searches Zomato or Swiggy with their official connectors, and sends its picks and meals back into FitEat (**Order → From your AI assistant**). |
| **Accounts** | Sign up / log in with email and password (scrypt-hashed, httpOnly session cookie). Each person's data is private. Optional invite code (`SIGNUP_CODE`). |
| **Progress & badges** | Daily logging streaks, points and levels, badges (streaks, balanced week, protein, budget, weigh-ins, blood report, plan) and weight-goal milestones that only count at a safe pace. |
| **Companion** | A streaming chat that knows your profile, labs, plan and what you ate today. It suggests swaps, offers encouragement and checks in on you. |
| **Help me pick** | Photograph a menu, a food counter or buffet, or screenshot Swiggy/Zomato (up to 4 images, shrunk on the phone). The AI reads the dishes and prices and rates each for this meal's calorie and budget share, your labs and allergies, with one clear pick, practical tweaks and one-tap logging. Photos aren't stored. |
| **Log by date + calendar** | Every log belongs to a day in your time zone. Dinner or a snack logged after midnight goes on yesterday by default (with a note you can change); pick Today, Yesterday or any date, or say "last night"/"yesterday" by voice. The Calendar colours each day (on target, over, under, partly logged) with a month summary; tap a day to see, edit or add its meals. |
| **Production-ready** | No developer banners or messages: users see friendly errors, a 404 page and an error page. Without an AI key a production deployment says the AI is unavailable rather than showing sample data. Swiggy buttons appear only with `SWIGGY_ENABLED=true` (after Swiggy's approval). Security headers, no Next.js badge, own app icon. Faith-based festivals and diets are left out of this first version. |
| **Edit anything** | Every logged meal can be edited later (tap it on Today or in the Log history): name, meal, time, each dish and its numbers, price, photo, or delete. Before logging you can rename dishes, add items by hand, and tell the AI what's off ("it was 3 puttu, no ghee") to re-estimate. Add or change a photo any time, e.g. after a voice log. Photos are only kept where uploads are stored (not on Vercel's disk yet). |
| **Voices** | The coach reads replies in the most natural voice on the phone (neural/"Natural" Indian-English or Malayalam voices first) and you can pick your favourite. Optional premium human-sounding voice via ElevenLabs (`ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`). |
| **Per-meal split** | The day's calories and food budget are split across meals (breakfast 25%, lunch 35%, snack 10%, dinner 30%). Today shows each meal's share; once you eat, the rest is re-balanced, but no meal can take more than 125% of its share. Delivery picks, Claude requests, the coach and the MCP status all plan for one meal's share, never the whole day's remainder. |
| **Voice logging** | A big "Say it" button (also on Today): speak in Malayalam or English, see the words live, and FitEat picks up the meal ("for breakfast") and the price ("60 rupees") before estimating calories. Falls back to the keyboard's own dictation on browsers without speech recognition. |
| **Food consultant chat** | The coach talks like a witty, sharp nutrition consultant, not a bot: a clear recommendation with trade-offs, humour never about your body or health. Tap the mic to speak, switch on "Talks back" to hear replies, or go hands-free and have a spoken back-and-forth. Openers fit the current meal's share. |
| **Malayalam + voice** | Choose English or മലയാളം in your profile: navigation, Today and meal logging switch language and the coach replies in Malayalam. Speak your meal in Malayalam or English (browser speech recognition). Malayalam text needs native review before launch. |
| **Kerala food library** | ~65 everyday Kerala dishes (puttu, appam, meen curry, sadya items, snacks) with portions and nutrition. Search and add in two taps, without AI. Values are approximate and need dietitian review. |
| **Exercise** | Log walking, yoga, gym, football and more. Calories burned use MET values; half is added back to the day's target. (Phone/watch sync needs the native app and Health Connect.) |
| **Blood re-tests and trends** | A reminder when the next test is due (3 months if anything was out of range, 6 months if not), an optional "Book a home test" link (`LAB_BOOKING_URL`), and trend lines across reports. |
| **Share with my doctor** | A printable one-page summary of the last 7 days, weight and blood results, plus a private read-only link that expires after 14 days (revocable). |
| **Family care** | Invite family by email or WhatsApp link. They see calories, meals logged, streak, weight and the number of blood values to watch (never photos, chat or raw values) and send cheers that appear on Today. |
| **GLP-1 companion** | If you take semaglutide-type medicine, protein goes up to 1.6 g/kg and plans, the coach and Today give gentle, protein-first guidance. |
| **Feast mode** | Add Onam, Vishu, Christmas, Ramadan, Eid, a wedding or a party: Today shows what to do before, on the day and after. |
| **Weekly grocery list** | One shopping list for the plan, grouped by section, with local prices, where to buy and money-saving tips. |
| **Group challenges** | Create a group (office, family, residents' association; up to 50) and share the 6-letter code. Ranked by streak and points, never weight. |
| **Your data** | Consent at signup (recorded with version), password reset by email, download all data (JSON), delete account (also at `/delete-account` for Play Store), and a draft privacy notice at `/privacy` (needs lawyer review). |
| **Cook at home** | Every planned dish has a healthy home recipe (measured oil, more vegetables, lab-aware notes) scaled to your portion, a big-text step-by-step cook mode with timers that keeps the screen on, and "I cooked it" to log a serving. Recipes are cached per dish. |
| **Buy the ingredients** | On the weekly grocery list: tick what you already have; send each of your own shops (kirana, vegetables, fish) only what it sells on WhatsApp, in English or Malayalam; search any item on Instamart, Blinkit, Zepto or BigBasket; or let your own Claude price the list on Swiggy Instamart and send real products and prices back (`get_grocery_list`, `save_grocery_prices`). FitEat never places orders. |
| **Instamart cart** | Connect Swiggy Instamart (phone + OTP). FitEat searches every item at your chosen address, the AI picks the healthiest good-value product and pack count, you review and edit each line (allergens flagged, alcohol/tobacco excluded, budget check), and FitEat adds them to your Instamart cart, keeping what was already there. You place the cash-on-delivery order in the Instamart app; FitEat never calls checkout. Each cart change is recorded. The adapter reads Instamart's tool schemas at runtime and stops with a clear message if they change. Needs Swiggy's approval of the deployed `/callback` URL (works on localhost now). |
| Workouts | Placeholder for a next iteration. |

The four AI tasks (reading blood reports, estimating meals, creating plans, the companion chat) use **free [OpenRouter](https://openrouter.ai) models** when `OPENROUTER_API_KEY` is set. They try a priority list of free models and fall back to `openrouter/free`. Without a key everything runs in **demo mode** with a built-in mock AI. Claude is also supported (`ANTHROPIC_API_KEY`).

**Android:** [android/](android/README.md) holds the Play Store app (a Trusted Web Activity that opens FitEat full-screen); build with `./gradlew bundleRelease` after setting the production domain.

**Plans and tests:** [business plan](docs/business_plan.md) · [technical plan](docs/technical_plan.md) (architecture, Android plan) · [test cases](docs/testcases.md) (unit, phone end-to-end with `apps/web/e2e/run.sh`, Android pre-release plan).

**Deploy:** see [docs/DEPLOY_VERCEL.md](docs/DEPLOY_VERCEL.md) (Vercel and Neon Postgres, both on free tiers; email + password accounts with an optional invite code).

## Repository layout

```
apps/web/          Next.js 16 web app (App Router, Tailwind 4, Prisma + PostgreSQL)
  src/app/(app)/   pages: onboarding, dashboard, health, plan, meals, companion
  src/app/api/     JSON API (also the future backend for the mobile apps)
  src/lib/ai/      AIProvider interface: OpenRouter (free models), Claude, offline mock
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
```

```bash
cp apps/web/.env.example apps/web/.env
```

Start a local Postgres with no install needed (Prisma Dev). Copy the `postgres://` URL it prints into `DATABASE_URL` in `apps/web/.env`:

```bash
pnpm --filter web db:local
```

```bash
pnpm --filter web db:deploy
```

```bash
pnpm dev
```

Open http://localhost:3000. For real AI, put a free key from https://openrouter.ai/keys into `OPENROUTER_API_KEY` in `apps/web/.env`.

Useful commands:

```bash
pnpm test        # unit tests (core maths, OpenRouter client)
pnpm typecheck
pnpm lint
pnpm build
```

## Roadmap

1. **Validate the idea on the web** (this repo, now).
2. Password reset by email, optional Google sign-in.
3. Encrypted file storage for reports and photos (e.g. Vercel Blob), data export/delete.
4. **Native iOS and Android** with Expo / React Native in `apps/mobile`, reusing `@fiteat/core` and the `/api` routes.
5. Workouts (activity-adjusted targets), recipes, reminders and push nudges from the companion, progress insights.
6. Clinical review of lab thresholds and guidance in `packages/core/src/labs.ts`.

## Privacy

Locally, uploaded reports and photos are stored under `apps/web/uploads/` (git-ignored); on Vercel they are not stored. Never commit real health data.
