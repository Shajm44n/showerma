# FitEat technical plan

_Last updated: 29 November 2026. It covers the system as built (web app, on Vercel) and the plan for the Android app._

Companion documents: [business_plan.md](business_plan.md) (why and for whom) · [testcases.md](testcases.md) (how we check it) · [DEPLOY_VERCEL.md](DEPLOY_VERCEL.md) (how to deploy).

---

## 1. Architecture at a glance

```
Phone browser / Android app (Trusted Web Activity)
        │  HTTPS
        ▼
Next.js 16 app on Vercel (apps/web)
  • pages (React server components + client components)
  • API routes (/api/*)            ──► Postgres (Neon) via Prisma 7
  • AI layer (lib/ai)              ──► OpenRouter (free/paid models) or Claude API
  • FitEat MCP server (/api/mcp)   ◄── the user's own Claude (custom connector, OAuth 2.1)
  • Swiggy MCP clients (lib/delivery) ──► Swiggy Food / Instamart MCP (user OAuth)
  • Email (Resend) · optional voice (ElevenLabs)
        │
        ▼
packages/core: rules and maths shared by web and future native code
  (body targets, lab rules, meal allowances, dates, calendar, food library, shopping, voice parsing)
```

**Design principles:**
- **Safety in code, not in prompts.** Calorie floors, safe pace, lab-based constraints, allergen checks and per-meal shares are deterministic functions in `packages/core`. AI output is validated with zod schemas and these rules before it reaches the user.
- **AI is optional per feature.** Quick add, cooking, calendar, logging edits and WhatsApp shopping work without AI. When no AI is configured, production says the AI is unavailable and never shows sample data.
- **The user stays in control of money.** FitEat never places orders or pays. Swiggy cart writes happen only in FitEat's own code, after the user confirms, and never through AI tool calls.
- **Privacy by default:**
  - Every query is scoped to the logged-in user.
  - Shared links (doctor report, family invite) are random tokens stored hashed.
  - Users can export or delete their data.

---

## 2. Stack

| Layer | Choice | Version |
| --- | --- | --- |
| Monorepo | pnpm workspaces + Turborepo | pnpm 10, turbo 2.11 |
| Web framework | Next.js App Router (`proxy.ts` auth gate) | 16.4.6 |
| UI | React, Tailwind CSS 4 | React 19.3.1, Tailwind 4.3.5 |
| Validation | zod | 4.6.7 |
| Database | PostgreSQL (Neon in production, Prisma Dev locally) via Prisma `prisma-client` + `@prisma/adapter-pg` | Prisma 7.10.1 |
| AI | OpenRouter Responses API (default) or Anthropic SDK | `@anthropic-ai/sdk` 1.14.0 |
| MCP | `@modelcontextprotocol/sdk` (server and client) | 1.32.2 |
| Tests | Vitest (unit), Playwright + Chromium (phone e2e) | Vitest 5.1.2 |
| Language | TypeScript | 5.9.3 |
| Hosting | Vercel (functions up to 300 s for AI routes) | n/a |

---

## 3. Repository layout

```
apps/web/
  prisma/schema.prisma, prisma/migrations/   database schema (8 migrations)
  src/app/(app)/…      signed-in pages: dashboard (Today), meals (Log), plan, plan/grocery, recipes, recipes/cook,
                       calendar, progress, companion (coach), health, report, family, groups, delivery, connect, onboarding
  src/app/…            public pages: /, login, signup, forgot/reset-password, privacy, delete-account, r/[token], oauth/authorize
  src/app/api/…        44 API routes (see section 5)
  src/lib/             auth, db, context (user snapshot), ai/, delivery/, connector/ (MCP server), speech, email, uploads
  src/components/      shared UI (MealEditor, VoiceSheet, CalorieRing, Nav, …)
  e2e/                 phone end-to-end suites + stand-in Swiggy servers + run.sh
packages/core/src/     shared rules and maths with unit tests
docs/                  business, technical, test and deploy docs
```

---

## 4. Data model (Postgres)

24 models. All user data has `onDelete: Cascade` from `User`, so deleting an account removes everything.

| Group | Models | Notes |
| --- | --- | --- |
| Accounts | `User`, `Session`, `PasswordReset` | scrypt password hashes; httpOnly session cookie; consent time and version stored on `User`; profile as validated JSON |
| Health | `WeightEntry`, `LabReport`, `Activity`, `Occasion` | lab values are confirmed by the user before use |
| Food | `Meal`, `MealPlan` (+ grocery JSON), `Recipe` (cache), `PantryItem`, `Shop` | `Meal.eatenAt` is an instant; the "day" is computed in the user's time zone |
| Coach | `ChatMessage` | user can clear |
| Social | `FamilyLink`, `Cheer`, `Group`, `GroupMember`, `DoctorShare` | invite/share tokens stored as SHA-256 hashes |
| Integrations | `DeliveryConnection` (Swiggy OAuth tokens), `ConnectorKey`, `OAuthClient`, `OAuthCode` (FitEat as OAuth server for Claude), `ExternalSuggestion`, `CartAction` (audit of every cart change) | |

Migrations are created with `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` and applied with `prisma migrate deploy`. Vercel's build runs `migrate deploy`.

---

## 5. API surface (main routes)

| Area | Routes |
| --- | --- |
| Auth & account | `POST /api/auth/{signup,login,logout,forgot,reset}`, `DELETE /api/account`, `GET /api/account/export` |
| Profile & health | `/api/profile`, `/api/weights`, `/api/labs`, `/api/labs/[id]`, `/api/activities`, `/api/occasions`, `/api/report` (doctor share) |
| Meals | `POST /api/meals`, `PATCH/DELETE /api/meals/[id]`, `POST /api/meals/[id]/photo`, `POST /api/meals/estimate` |
| Plans & cooking | `/api/plan`, `/api/plan/grocery`, `/api/recipes`, `/api/pantry`, `/api/shops` |
| Coach & voice | `/api/companion` (streams text), `/api/tts` (optional premium voice) |
| Social | `/api/family`, `/api/family/accept`, `/api/family/cheer`, `/api/groups`, `/api/progress/seen` |
| Delivery & groceries | `/api/delivery/suggest`, `/api/delivery/[provider]/{connect,callback,disconnect}`, `/api/grocery/instamart{,/match,/cart}` (no checkout route) |
| Claude connector | `/api/mcp` (MCP server), `/api/oauth/{authorize,register,token}`, `/.well-known/*` metadata, `/api/connector/keys` |
| Files | `/api/uploads/[...path]` (owner-only) |

**Rules every route follows:**
- **Input:** zod-validated.
- **Errors:** consistent JSON through `route()`, with friendly messages.
- **Access:** 401 when logged out, and 404 for another user's records.

---

## 6. AI layer

- **Interface:** `lib/ai/types.ts`. Methods: `extractLabReport`, `estimateMeal`, `generatePlan`, `groceryList`, `chooseGroceryProducts`, `recipe`, `companionReply` (streaming) and `suggestDelivery` (tool-using agent).
- **Providers:**
  - **OpenRouter** (default): uses the Responses API with a fallback list of models, JSON-schema output and the PDF parser for reports.
  - **Claude:** used if `ANTHROPIC_API_KEY` is set.
  - **mock:** local development or `FITEAT_AI=mock` demos only.
  - **unavailable:** production without a key.
- **Prompts:** `lib/ai/prompts.ts`. Every prompt includes the user's context (`contextToPrompt`): targets, the **per-meal share** of calories and budget, lab constraints, language and medication notes. The coach persona is a "witty consultant": a clear recommendation and trade-offs, never shaming.
- **Validation:** AI output goes through zod schemas in `packages/core`, then the deterministic checks (`validatePlan`, allergen hits, meal-share ranking).
- **Cost control:**
  - Food library quick add needs no AI call.
  - Recipes are cached per dish.
  - Instamart matching sends the AI only real search results.
  - **To do:** fair-use limits per plan (section 10).

---

## 7. Integrations

| Integration | How | Status |
| --- | --- | --- |
| Claude (user's own account) | FitEat is an MCP server (`/api/mcp`) with OAuth 2.1 (DCR, PKCE) or personal keys. Tools: `get_today_status` (with per-meal shares), `get_food_profile`, `get_meal_plan`, `save_food_suggestions`, `log_meal`, `get_grocery_list`, `save_grocery_prices` | Live |
| Swiggy Food | MCP client, read-only tools only (writes are filtered out) | Built; hidden until `SWIGGY_ENABLED=true` (needs Swiggy approval of `/callback`) |
| Swiggy Instamart | MCP client with a schema-driven adapter (reads tool schemas at runtime, fails loudly if they change). FitEat code merges and updates the cart after the user confirms; never checkout | Built and tested against a stand-in; same approval needed |
| Zomato | Through the user's Claude only (Zomato's terms bar third-party apps) | Live via Claude |
| Blinkit, Zepto, BigBasket | Search links only (no official MCP found; no scraping) | Live |
| Local shops | WhatsApp deep links with per-shop lists (English/Malayalam) | Live |
| Email | Resend (reset, family invites); logs instead when unset | Needs `RESEND_API_KEY` |
| Voice | Browser speech recognition/synthesis, best natural voice ranked; optional ElevenLabs | Live; premium off by default |

---

## 8. Security and privacy

**Already in place:**
- **Auth:**
  - Sessions are random tokens stored hashed with an expiry.
  - Logged-out requests are sent to login by the proxy.
  - Every query filters by `userId`.
- **Tokens:** password-reset, family and doctor-share tokens are stored hashed. Reset tokens are single-use with a 1-hour expiry; doctor links expire in 14 days and can be revoked.
- **Uploads:** checked for type and size. Files are served only to their owner; on Vercel they aren't stored (see gaps).
- **Headers:** `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` and a `Permissions-Policy` that allows camera and microphone only for FitEat itself. There's no `X-Powered-By` header and no Next.js dev badge.
- **Consent and data rights:**
  - Consent time and version are recorded at signup.
  - Users can export their data as JSON and delete their account (in the app and at `/delete-account`).
- **Logs:** no secrets or provider error details reach the user; details go to the server logs.

**Gaps to close before scale (tracked in section 10):**
- Rate limiting on login, signup, AI and reset routes.
- Email verification.
- Monitoring and alerting.
- Data residency decision (an India region for the database if partners require it).
- A security review of the OAuth server.

---

## 9. Configuration

| Variable | Purpose | Needed in production |
| --- | --- | --- |
| `DATABASE_URL` | Postgres (Neon) | Yes |
| `OPENROUTER_API_KEY` (or `ANTHROPIC_API_KEY`) | AI features | Yes |
| `OPENROUTER_VISION_MODELS`, `OPENROUTER_TEXT_MODELS` | Model priority lists | Optional |
| `RESEND_API_KEY`, `EMAIL_FROM` | Password reset, family invites | Yes |
| `SIGNUP_CODE` | Invite-only beta | Beta |
| `DEFAULT_TIMEZONE` | Fallback time zone (Asia/Kolkata) | Optional |
| `LAB_BOOKING_URL` | "Book a home test" button | Optional |
| `SWIGGY_ENABLED`, `DELIVERY_OAUTH_REDIRECT_URL`, `SWIGGY_FOOD_MCP_URL`, `SWIGGY_INSTAMART_MCP_URL`, `INSTAMART_CART_LIMIT` | Swiggy features | After Swiggy approval |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL_ID` | Premium coach voice | Optional (paid) |
| `STORE_UPLOADS`, `UPLOAD_DIR` | Disk storage for uploads (off on Vercel) | Replace with object storage |
| `FITEAT_AI` | Force `openrouter`, `claude` or `mock` | Demos only |

---

## 10. Work before and during the Android beta

| # | Item | Why | Size |
| --- | --- | --- | --- |
| 1 | ✅ **Web app manifest + icons** (192/512 PNG, maskable), `start_url=/dashboard`, `display: standalone`, theme colour | Required for a Trusted Web Activity and "Add to home screen" | S |
| 2 | ✅ **Service worker + offline page** | TWA quality bar; graceful "you're offline" instead of Chrome's error page | S |
| 3 | ✅ **Digital Asset Links** at `/.well-known/assetlinks.json` with the app's signing-key SHA-256 | Hides the browser bar in the TWA (verified app) | S |
| 4 | **Photo storage** (Vercel Blob or Cloudflare R2) replacing local disk | Meal and report photos are not kept on Vercel today | M |
| 5 | **Reminders**: web push now, Android notifications in the TWA | Logging drops without nudges | M |
| 6 | **Rate limiting** (auth, AI, email) and **email verification** | Abuse and cost protection; launch checklist | M |
| 7 | **Fair-use limits** per plan (photo estimates, coach messages) and **Play Billing** for Plus/Family | Cost control; revenue | M–L |
| 8 | **Monitoring** (Sentry or similar), uptime checks, AI cost dashboard | Production operations | S |
| 9 | **Malayalam coverage** beyond Today/Log (Plan, Calendar, Coach screens) + native review | Kerala users | M |
| 10 | **Food library** to 500+ dishes, dietitian-reviewed | Accuracy and lower AI cost | Ongoing |

---

## 11. Android plan

### Phase A: Trusted Web Activity (December 2026), recommended first

**Status (29 Nov 2026): built.** Done so far:
- **Web side:** manifest (`/manifest.webmanifest`), icons including maskable, a service worker with an offline page, and `/.well-known/assetlinks.json` from `ANDROID_*` environment variables.
- **Android project:** `android/` (Gradle, android-browser-helper 2.8.0, targets API 36). It builds a debug APK and a release AAB, and Android lint is clean.
- **Pre-build gates:** all 15 pass (`apps/web/e2e/android-gates.cjs`).
- **Waiting on:** the production domain (`fiteat.host`), the upload key and Play Console setup. See [android/README.md](../android/README.md).

A TWA is a thin Android app that opens FitEat full-screen in Chrome. It reuses the tested web app, so there's one codebase and updates ship with every web deploy. It can reach the Play Store in weeks ([Chrome TWA guide](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start)).

**Steps:**
1. ~~Finish items 1–3 in section 10 (manifest, service worker, asset links).~~ Done.
2. ~~Create the Android project~~ Done, written directly with android-browser-helper (Bubblewrap's generator is interactive) in `android/`, package `app.fiteat`. Use Play App Signing and keep the upload key safe.
3. Put the Play signing key's SHA-256 in `assetlinks.json` and check that the browser bar disappears.
4. Build an **AAB** (`bubblewrap build`), then upload to Play Console **internal testing**, then **closed testing** (Kerala beta).
5. Complete Play Console:
   - Data safety form.
   - Health apps declaration.
   - Account deletion URL (`/delete-account`).
   - Privacy policy URL (`/privacy`).
   - Target API level as Play requires at submission.
   - Content rating.
   - Malayalam and English listing.
6. Run the Android pre-release test plan in [testcases.md](testcases.md#10-android-app-pre-release-test-plan) on real devices. Review the Play **pre-launch report** before each rollout.

**What works in a TWA:**
- Everything in the web app.
- Camera and gallery (file input).
- Microphone and speech recognition (Chrome).
- Speech synthesis.
- Web push.
- Login cookies (Chrome's storage).

All of these are to be confirmed on devices (see test plan).

**Limits:**
- No Health Connect (steps, workouts).
- No background work beyond push.
- Offline is limited.

### Phase B: native capabilities (3–6 months, when needed)

Move to **Capacitor** (same web code inside a native shell, with plugins) or a native Kotlin module when we need:
- Health Connect steps and workouts.
- Reliable local reminders.
- Offline logging with later sync.
- On-device camera food recognition.

`packages/core` (pure TypeScript) carries over unchanged; native screens can call the same `/api` routes. Decide on the move after the beta, based on how often users ask for steps or offline use.

### Not planned now

iOS: after Android retention is proven. The PWA works on iPhone in the meantime.

---

## 12. Scaling and cost

- **Up to 1 lakh registered users:**
  - Vercel Pro, Neon Postgres (about 2 compute units), object storage and Resend: about ₹1.2–1.6 lakh a month, mostly AI.
  - Details in [business_plan.md §8](business_plan.md#8-financials).
- **Up to about 5 lakh:** raise database compute, add read replicas for analytics, and cache plans and recipes more aggressively.
- **Beyond that, or for hospital partners:** consider an India-region database and a queue for heavy AI jobs (plans, grocery lists) instead of 300-second requests.

---

## 13. Release process

1. **Before merging:**
   - Run `pnpm test`, `pnpm lint` and `pnpm typecheck`.
   - Check that `pnpm build` passes even without `.env`.
   - Run the phone e2e suites with `apps/web/e2e/run.sh` (see [testcases.md](testcases.md)).
2. **Database changes:** add a migration file. Vercel runs `prisma migrate deploy` during build.
3. **Deploy:** push to `main`; Vercel deploys and GitHub shows the deployment status.
4. **Android:** web changes reach the TWA immediately. Rebuild the AAB only when the Android shell changes (icon, package settings, target API).
