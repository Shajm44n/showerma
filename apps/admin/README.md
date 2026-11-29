# FitEat Admin

A separate web app for the FitEat team. It shows how people use FitEat and what they type into it.

- **Overview:** users, active users (day, week and 30 days), sign-ups, meals, coach messages and server errors.
- **Features:** how many people used each feature, each in-app action and each screen in the last 7 and 30 days, with typical response time and errors.
- **Funnel & retention:** sign-up → profile → first meal → 3+ days → plan → coach, plus weekly cohorts.
- **What people type:** meal descriptions, "Help me pick" questions, coach messages and meal names. You can search and filter them, and there is a common-words list.
- **Users:** one row per person (random ID, goal, region, diet, language), with an activity and text timeline for each.
- **Audit log:** every sign-in, every failed sign-in and every view of user text.

It reads the same Postgres database as the FitEat app (`apps/web`). The FitEat app records usage in the `Event` table:
- every `/api` call, through `route()`,
- screen views,
- a few in-app actions (portion buttons, split bill, voice),
- typed text.

## Privacy rules built in

- **No identities.** People are shown as `u-xxxxxx`, never by name or email.
- **Redaction.** Emails and phone numbers are removed from text when it is recorded and again when it is shown.
- **Opt-out.** People who turn off **Profile → Help improve FitEat** are left out of every report. Turning it off also deletes their past events.
- **Your own data.** Users get their events in **Download my data**. Events are deleted with the account.
- **Disclosure.** The privacy notice (version 2026-11-29) describes this.
- **Access.** Only allowlisted admins can sign in, and what they view is audited.

## On a phone

- **Android:** install the FitEat Admin APK. It is built from `android/` with `./gradlew assembleAdminRelease`.
- **iPhone or Android:** open the admin site in the browser and choose **Add to Home Screen**.

## Run locally

```bash
cd apps/admin
```

```bash
DATABASE_URL=postgres://... ADMIN_EMAILS=you@example.com ADMIN_SECRET=$(openssl rand -hex 32) pnpm dev
```

Open http://localhost:3300 and sign in with your FitEat account. Its email must be in `ADMIN_EMAILS`.

## Deploy on Vercel (a second project)

1. In Vercel, choose **Add New → Project** and import the same Git repository.
2. Name the project **`showerma-admin`**. The FitEat Admin Android app opens `https://showerma-admin.vercel.app`; if you choose another name, change `fiteat.adminHost` in `android/gradle.properties` and rebuild it.
3. Set **Root Directory** to `apps/admin`. The framework is Next.js, and the default build command works.
4. Set these environment variables:
   - `DATABASE_URL`: the same database as FitEat. A read-only role is better (see below).
   - `ADMIN_EMAILS`: comma-separated emails of FitEat accounts that may sign in.
   - `ADMIN_SECRET`: at least 32 random characters, for example from `openssl rand -hex 32`.
   - Optional, for the Android app to open full-screen: `ANDROID_CERT_SHA256`, the fingerprint of the key that signed the admin APK.
5. Deploy. Keep the URL private. Pages are marked `noindex`, and every page requires sign-in.

### A read-only database role (recommended)

```sql
CREATE ROLE fiteat_admin LOGIN PASSWORD '<strong password>';
GRANT USAGE ON SCHEMA public TO fiteat_admin;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO fiteat_admin;
GRANT INSERT ON "AdminAudit" TO fiteat_admin;
```

Use that role's connection string as the admin app's `DATABASE_URL`. The admin app then cannot change user data.

## Turning tracking off

Set `FITEAT_ANALYTICS=off` on the FitEat app (`apps/web`) to stop recording all events.
