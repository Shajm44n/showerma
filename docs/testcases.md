# FitEat test cases

_Last updated: 29 November 2026. It covers the web app as built, plus the plan for testing the Android app before the first APK/AAB goes to Play._

Related: [technical_plan.md](technical_plan.md) · [business_plan.md](business_plan.md)

---

## 1. How to run the tests

| Layer | Command | What it covers | Last result |
| --- | --- | --- | --- |
| Unit (core rules) | `pnpm test` (repo root) | `packages/core`: targets, labs, allowances, dates, calendar, shopping, voice parsing, progress | 50/50 pass |
| Unit (web) | `pnpm test` | `apps/web`: OpenRouter client, OAuth, delivery read-only filter, Instamart adapter, voice ranking | 46/46 pass |
| Lint / types | `pnpm lint`, `pnpm typecheck` | Code quality | Clean |
| Build | `pnpm build` (also without `.env`) | Production build | Passes |
| Android gates | `node apps/web/e2e/android-gates.cjs` (production build on :3200) | Manifest, icons, installability, offline page, asset links | 15/15 pass |
| Android build | `cd android && ./gradlew assembleFiteatDebug bundleFiteatRelease assembleAdminRelease lintFiteatDebug` | Shell app builds; lint clean | Pass |
| Phone e2e | `cd apps/web && ./e2e/run.sh [suite…]` | Real browser on a Pixel 7 profile against a local server, with the sample AI and stand-in Swiggy servers | 185 checks across 6 suites, all pass |

**Phone e2e prerequisites:**
- A local Postgres in `apps/web/.env`, for example `npx prisma dev -d --name fiteat`, with migrations applied (`npx prisma migrate deploy`).
- Playwright with Chromium installed.
- Ports 3100, 4020 and 4030 free.

**How the run works:**
- Results and screenshots go to `apps/web/e2e/out/`.
- The runner starts the app twice: once with Swiggy switched on (pointed at the stand-ins), and once in its "before Swiggy approval" production mode for the `dates` suite.
- Voice tests use a scripted fake microphone and speaker, because headless browsers have no speech engine. **Real voice must be checked on devices** (section 7).

**Conventions:**
- ID format: `AREA-NN`.
- "Auto" names the suite that checks the case.
- "Manual" cases are run by a person before each release.

---

## 2. Accounts, consent and data rights

| ID | Case | Expected | Auto |
| --- | --- | --- | --- |
| ACC-01 | Visit a signed-in page while logged out | Redirect to `/login?next=…`; API calls return 401 | features (earlier auth suite) |
| ACC-02 | Sign up without ticking consent | "Create account" stays disabled | features |
| ACC-03 | Sign up with wrong invite code (beta) | "That invite code isn't right" | Manual |
| ACC-04 | Sign up with an email that exists | 409 "already exists" | Manual/API |
| ACC-05 | Forgot password for unknown email | Same success message (no account disclosure) | features |
| ACC-06 | Reset via emailed link | Logs in; link works once; old password rejected | features |
| ACC-07 | Download my data | JSON file with meals, activities, cart actions, recipes, pantry, shops, consent version | features |
| ACC-08 | Delete account | Account and all data removed; login fails; removed from family and groups | features |
| ACC-09 | `/privacy` and `/delete-account` open without login | Pages load | features |

## 3. Today, targets and per-meal share

| ID | Case | Expected | Auto |
| --- | --- | --- | --- |
| TOD-01 | New user's Today | Hero with ring, macros, streak; 4 quick tiles; 4 meal rows with "+" | edit |
| TOD-02 | Each meal shows its share | "≤ X kcal · ₹Y" per meal; shares add up to the day's target; lunch largest | voice |
| TOD-03 | After logging breakfast | Breakfast shows "eaten / share"; other meals re-balanced; no meal above 125% of its share | voice |
| TOD-04 | Exercise logged | Half the burned kcal is added to today's target | features |
| TOD-05 | Malayalam profile | Greeting and tab bar in Malayalam | features |
| TOD-06 | GLP-1 user | GLP-1 tips card shown | features |
| TOD-07 | Upcoming occasion (e.g. feast tomorrow) | Occasion card with "Tomorrow" tips | features |
| TOD-08 | Blood re-test due | Re-test card (3 months if values out of range); "Book a home test" when configured | features |
| TOD-09 | Tap a logged meal on Today | Edit sheet opens | edit |

## 4. Logging meals

| ID | Case | Expected | Auto |
| --- | --- | --- | --- |
| LOG-01 | Quick add from Kerala library with servings stepper | Correct kcal × servings; logged on Today | features |
| LOG-02 | Voice: "Two puttu and kadala curry for breakfast, 60 rupees" | Live words; Breakfast and ₹60 detected; editable; estimate; review with Breakfast and ₹60 | voice |
| LOG-03 | Voice in a browser without speech recognition | Keyboard-dictation hint and text box; meal still detected | voice |
| LOG-04 | Edit before logging | Rename item, add item by hand, totals update | edit |
| LOG-05 | "Tell the AI what's off" | Re-estimate replaces items; still editable | edit |
| LOG-06 | Add photo to a text/voice log before saving | Photo preview; saved with meal (where storage is on) | edit |
| LOG-07 | Edit a logged meal from history | Name, meal, time, items, cost saved | edit |
| LOG-08 | Add photo after logging | Thumbnail appears in history (where storage is on) | edit |
| LOG-09 | Delete a meal | Removed from history and Today | edit |
| LOG-10 | Another user tries to edit/delete my meal | 404 | edit |
| LOG-11 | Dinner logged at 12:30 am | Defaults to **yesterday** with a note; Today not counted; saved message names the day | dates |
| LOG-12 | Breakfast logged at 12:30 am | Defaults to today, no note | dates |
| LOG-13 | Voice "last night …" / "ഇന്നലെ …" | Dinner/yesterday detected (unit) | core unit |
| LOG-14 | Meal share on review | "Breakfast share: up to X kcal · ₹Y"; warning when over | voice, edit |
| LOG-15 | Photo on production (no storage) | Friendly note "We used your photo… Photos aren't kept yet." | Manual |

## 5. Calendar and progress

| ID | Case | Expected | Auto |
| --- | --- | --- | --- |
| CAL-01 | Open calendar | Current month, Monday-first grid, legend, today ringed | dates |
| CAL-02 | Day colours | On target (±10%), over, under, partly logged, not logged | core unit, dates |
| CAL-03 | Tap a past day | Day panel with totals and meals; meals editable | dates |
| CAL-04 | "Log a meal for this day" | Logger opens with that date preselected; saved to that day | dates |
| CAL-05 | Future days | Dimmed, not tappable | Manual |
| CAL-06 | Month summary | Days on target, logged, average kcal, within budget | core unit |
| CAL-07 | Links | Reachable from Today and Progress | dates |
| PRG-01 | Streaks, badges, celebration once | Earned badges celebrated once; streak counts | earlier auth suite / Manual |
| PRG-02 | Group challenge | Create, wrong code rejected, join by code, leaderboard ranks by streak | features |

## 6. Plans, cooking, groceries and ordering

| ID | Case | Expected | Auto |
| --- | --- | --- | --- |
| PLN-01 | Create plan | 7 days × 4 meals with cost, where to buy | cook |
| PLN-02 | Create plan when the AI is unavailable, fails or takes over 120 s | A 7-day plan from the Kerala food library, sized to the target, respecting diet and allergies | core unit + manual on a production build |
| CKG-01 | Cook it from plan | Recipe for that dish: swaps, per-serving kcal | cook |
| CKG-02 | Cook mode | Steps, timer counts down, step text visible at top | cook |
| CKG-03 | "I cooked it" | Logs one serving on Today | cook |
| CKG-04 | Revisit recipe | Loads from cache instantly | cook |
| GRO-01 | Make grocery list | Sections with total | features, cook |
| GRO-02 | "Already have" | Item greyed out, total drops, remembered | cook |
| GRO-03 | WhatsApp my shop | Link to the shop's number with only what it sells; Malayalam option | cook |
| GRO-04 | Store search links | Instamart, Blinkit, Zepto, BigBasket search for the item | cook |
| GRO-05 | Claude grocery tools | `get_grocery_list` leaves out pantry; `save_grocery_prices` updates prices | cook |
| IMT-01 | Instamart match (Swiggy enabled) | Addresses listed; every item searched at chosen address; AI picks; allergens flagged and not auto-picked; alcohol never offered | instamart |
| IMT-02 | Add to Instamart cart | Needs confirmation; existing cart kept; quantities merged; **checkout never called**; no checkout endpoint | instamart |
| ORD-01 | Order page | Plans for one meal's share ("For this dinner: ≤ X kcal, ₹Y") | dates |
| ORD-02 | Swiggy before approval | No Swiggy connect or whitelist text; connect endpoint 404 | dates |
| ORD-03 | Delivery suggestions | Ranked against that meal's share | voice |
| ORD-04 | Claude: per-meal shares | `get_today_status` returns `perMeal` and the rule | voice |

## 7. Coach and voice

| ID | Case | Expected | Auto |
| --- | --- | --- | --- |
| CCH-01 | Openers | Use the next meal not yet eaten and its share | voice |
| CCH-02 | Speak a message | Live words, sent, answered | voice |
| CCH-03 | Talk back on/off | Off by default; when on, reply read aloud; setting remembered | voice |
| CCH-04 | Voice picker | Natural Indian voice first, robotic last; preview plays | voice |
| CCH-05 | Hands-free conversation | Listens, answers aloud, listens again; can be ended | voice |
| CCH-06 | Premium voice without key | `/api/tts` 501; phone voice used | voice |
| CCH-07 | Tone (real AI) | Clear recommendation, trade-offs, light wit, no shaming, no bot phrases, Malayalam when chosen | **Manual with real AI** |

## 8. Health, family and sharing

| ID | Case | Expected | Auto |
| --- | --- | --- | --- |
| HLT-01 | Upload and confirm blood report | Values reviewed before use; trends table | features |
| HLT-02 | Doctor summary share link | Opens without login; bad token message; revocable | features |
| FAM-01 | Family invite | Join link and WhatsApp; "Invited" then "Following" | features |
| FAM-02 | Carer view | Name, kcal, meals, weight; **no raw lab values** | features |
| FAM-03 | Invite reuse / cheer non-followed user | Rejected (400 / 403) | features |
| FAM-04 | Cheers | Appear on Today; dismissible | features |

## 8b. Help me pick (photos of menus, food, screenshots)

| ID | Case | Expected | Auto |
| --- | --- | --- | --- |
| ASK-01 | Entry points | "Help me pick" on Today, Log, Order food and Coach | ask |
| ASK-02 | Add photos | Camera or gallery/screenshots; previews; remove; max 4 | ask |
| ASK-03 | Large phone photo | Shrunk on the phone before upload (2.3 MB → ~0.6 MB in test) | ask |
| ASK-04 | Result | One pick for the chosen meal with that meal's kcal/₹ share; options ranked best first with kcal, protein, price, tweaks | ask |
| ASK-05 | Allergy | Dish with the user's allergen is never the pick; marked "Skip" with a warning | ask (+ core unit) |
| ASK-06 | Too big / over budget | Flagged "Too big for this meal" / "Over this meal's budget" | ask (+ core unit) |
| ASK-07 | Log the pick | Logged under the chosen meal; "Adjust it" opens the editor | ask |
| ASK-08 | Bad input | No photos or non-images rejected (400) | ask |
| ASK-09 | Real AI reading of menus/screenshots | Dishes and prices read correctly from real photos | **Manual with real AI** |

## 9. Production readiness and content

| ID | Case | Expected | Auto |
| --- | --- | --- | --- |
| PRD-01 | Security headers | nosniff, DENY framing, permissions policy, no `X-Powered-By` | dates |
| PRD-02 | No developer UI | No demo banner, no env-var text, no Next.js badge | dates |
| PRD-03 | 404 page | Friendly "This plate is empty" with link to Today | dates |
| PRD-04 | No AI key in production | Users get "Our AI helper is taking a short break"; never sample data | Manual (checked on a production build) |
| PRD-05 | Religion-neutral content | Occasions: feast, wedding, party, birthday, trip; no faith-based diet options; no religious wording | dates |
| PRD-06 | Hydration | No time-zone flicker on meal times | edit (no page errors) |
| PRD-07 | Phone layout | No sideways scroll on any tested page | all suites |

---

## 10. Android app: pre-release test plan

**Goal:** prove the Android app (a Trusted Web Activity wrapping the web app; see [technical_plan.md §11](technical_plan.md#11-android-plan)) works on the phones our users actually have, before the first upload to Play closed testing.

### 10.1 Before building the APK/AAB (gates)

Automated: `apps/web/e2e/android-gates.cjs` against a production build. **Result on 29 Nov 2026: 15/15 pass** (manifest, icons, installable per Chrome, service worker in control, offline page, asset links). Lighthouse (AND-PRE-05) is run by hand in Chrome DevTools; it couldn't run in the build environment.

| ID | Check | Expected |
| --- | --- | --- |
| AND-PRE-01 | All web suites above pass on the release commit | 100% |
| AND-PRE-02 | `manifest.webmanifest` valid (name, icons 192/512 + maskable, `start_url`, `display: standalone`, theme) | Chrome DevTools > Application shows no manifest errors; installable |
| AND-PRE-03 | Service worker and offline page | Offline shows FitEat's offline page, not Chrome's |
| AND-PRE-04 | `/.well-known/assetlinks.json` served with the Play signing SHA-256 | Google's Statement List Tester validates the link |
| AND-PRE-05 | Lighthouse (mobile) on Today, Log, Coach | PWA installable; Performance ≥ 70 on a mid-range profile; Accessibility ≥ 90 |
| AND-PRE-06 | Production settings | AI key, email key set; Swiggy flag off until approved |

### 10.1b Launch smoke test on an Android emulator (automatable)

Install the APK on an emulator, launch it, and confirm there are no `FATAL EXCEPTION` entries in `adb logcat -b crash` and that Chrome takes over. This caught a real bug on 29 Nov 2026: the launcher needs `ManageDataLauncherActivity` declared, or the app crashes on every start. Fixed in build 0.1.1.

```bash
adb install -r app-debug.apk && adb logcat -c
adb shell monkey -p app.fiteat -c android.intent.category.LAUNCHER 1
sleep 60; adb logcat -d -b crash | grep -E "FATAL|app.fiteat"   # must print nothing
```

### 10.2 Device matrix

| Device class | Example | Android | Why |
| --- | --- | --- | --- |
| Low-end (2–3 GB RAM) | Redmi A-series, Samsung Galaxy M/A0x | 11–13 | Common in Kerala; performance and memory |
| Mid-range | Samsung Galaxy A3x/A5x, Redmi Note | 13–15 | Largest group |
| Pixel / stock | Pixel 7a or emulator | Latest | Reference behaviour, Chrome updates first |
| Small screen | 5.5–6" | Any | Layout, bottom bar, sheets |
| Older Chrome | Device with Chrome a few versions behind | Any | TWA falls back gracefully |

Run on real devices where possible (Firebase Test Lab or BrowserStack for the rest), with Malayalam and English UI on at least one device each.

### 10.3 Android test cases

| ID | Case | Steps | Expected |
| --- | --- | --- | --- |
| AND-01 | Install and launch | Install from internal testing; open | Splash with FitEat icon; opens `/dashboard` or login; **no browser address bar** (asset links verified) |
| AND-02 | Login persists | Log in, close app, reopen next day | Still logged in |
| AND-03 | Camera | Log → Snap | Camera permission prompt once; photo taken; estimate works |
| AND-04 | Gallery | Log → From gallery | System picker; photo attaches |
| AND-05 | Microphone + voice logging (English) | Say it → speak | Mic permission prompt; live words; meal and price detected |
| AND-06 | Voice logging (Malayalam) | Switch to മലയാളം; speak | Recognised (needs Google speech with Malayalam; note devices that can't) |
| AND-07 | Coach talk back | Turn on Talks back; ask a question | Reply read in a natural voice; voice picker lists phone voices |
| AND-08 | Hands-free conversation | Start, speak twice, end | Listens → speaks → listens; ends cleanly; mic released |
| AND-09 | Back button | Navigate Today → Log → edit sheet; press back | Closes sheet / goes back a page; on Today, exits the app |
| AND-10 | Deep links | Open a family invite link and a doctor `/r/` link from WhatsApp | Opens in the app (family) / browser or app (doctor) correctly |
| AND-11 | WhatsApp share | Grocery → WhatsApp list | Opens WhatsApp with the message and number |
| AND-12 | External links | Store search, Claude, Instamart | Open in browser or the relevant app; back returns to FitEat |
| AND-13 | Offline | Airplane mode; open app; try to log | Offline page / friendly error; nothing lost after reconnect (re-try) |
| AND-14 | After midnight logging | Device time 00:30; log dinner | Goes to yesterday with note |
| AND-15 | Time zone and language | Change phone language to Malayalam | App language follows the profile, not the phone; dates correct |
| AND-16 | Screen rotation and font scaling | Rotate; set font size to largest | Layout holds; no clipped buttons |
| AND-17 | Keyboard | Fill forms (onboarding, editor) | Inputs not hidden behind keyboard; 16px+ text, no zoom |
| AND-18 | Low memory | Open camera from Log on a 2 GB phone | App doesn't reload losing the draft (or recovers the form) |
| AND-19 | Notifications (when added) | Enable reminders | Permission prompt (Android 13+); reminder arrives; tap opens Log |
| AND-20 | Account deletion | Profile → Delete account; and `/delete-account` from Play listing | Works in app and on web |
| AND-21 | Update | Install a newer AAB over the old one | Data and login kept |
| AND-22 | Accessibility | TalkBack on Today and Log | Buttons have labels; order makes sense |
| AND-23 | Battery and data | 30 minutes of normal use | No unusual drain; photos are compressed before upload |

### 10.4 Play Console checks before each rollout

- **Pre-launch report:** no crashes, no accessibility blockers, and screenshots look right.
- **Policy forms:** the data safety form matches what the app collects (health, photos, audio processed by the browser, email). The Health apps declaration is done. Privacy policy and account deletion URLs are set.
- **Store listing:** Malayalam and English listing, with screenshots from the device matrix.
- **Rollout path:** internal testing (team), then closed testing (Kerala beta, 300–500 users), then staged production rollout (10% → 50% → 100%).

### 10.5 Beta exit criteria

- No crash or blocker bugs open.
- 30-day retention ≥ 20% (see [business_plan.md §1](business_plan.md#1-decision)).
- Voice logging works on ≥ 90% of beta devices in English; Malayalam coverage measured and reported.
- Average Play rating from testers ≥ 4.5.
