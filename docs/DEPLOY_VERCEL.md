# Deploy FitEat to Vercel (free tier)

The app uses free OpenRouter models, a free Neon Postgres database created from Vercel, with email + password accounts and an optional invite code so only people you share it with can sign up. About 10 minutes.

## 1. Get a free OpenRouter key

1. Sign in at https://openrouter.ai and open **Keys** → **Create key**.
2. Copy the key (starts with `sk-or-`). You will paste it into Vercel in step 4.

Free models need no credits. Without credits, OpenRouter allows **50 free-model requests per day** and 20 per minute. Each meal photo, report read, plan or companion reply is one request. Buying $10 of credits once raises the free-model limit to 1000 per day ([limits](https://openrouter.ai/docs/api-reference/limits)).

## 2. Import the repository

1. Go to https://vercel.com/new and import **Shajm44n/showerma**. Allow the Vercel GitHub app access to the repo if asked.
2. **Root Directory:** click *Edit* and choose `apps/web`. Vercel detects Next.js and the pnpm workspace.
3. Leave the build settings as they are. The `vercel-build` script runs Prisma migrations and then `next build`.
4. Click **Deploy**. This first deploy is expected to fail because there is no database yet.

If the code is not on `main` yet, open **Settings → Git → Production Branch** and set it to `setup/starter-structure`. Alternatively, merge that branch into `main`.

## 3. Add the database

1. In the project, open **Storage** → **Create Database** → **Neon** (Serverless Postgres) and accept the free plan.
2. Connect it to the project for all environments. This adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.

## 4. Add environment variables

Go to **Settings → Environment Variables** and add:

| Name | Value |
| --- | --- |
| `OPENROUTER_API_KEY` | your `sk-or-...` key |
| `SIGNUP_CODE` | an invite code of your choice; only people who know it can create an account (the older `APP_PASSCODE` also works) |

Optional:

| Name | Value |
| --- | --- |
| `OPENROUTER_VISION_MODELS` | comma-separated model ids for photo and report reading |
| `OPENROUTER_TEXT_MODELS` | comma-separated model ids for plans and the companion |

Defaults for both lists: `nvidia/nemotron-3.5-super-vl:free, google/gemma-4-31b-it:free, openrouter/free`. OpenRouter tries them in order, and `openrouter/free` picks any free model that can handle the request. If a model is retired, change the list here; no code change is needed.

## 5. Redeploy and test

Open **Deployments**, then **⋯** → **Redeploy** on the latest one. Open the URL, tap **Get started**, create your account (email, password and the invite code), and go through:

1. Onboarding: profile, region, diet and goal.
2. Health: log a weight, then upload a blood report (a clear photo works best; text PDFs also work) and check the values.
3. Plan: create the weekly plan. Free models can take 30 to 90 seconds.
4. Meals: upload a meal photo, check the estimate, and log it.
5. Companion: ask "what should I eat for dinner?"

## 6. Optional: delivery picks from Swiggy

On the **Delivery** page, FitEat searches Swiggy restaurants and menus through Swiggy's official MCP server and suggests meals that fit your remaining budget and calories. It only reads data and never orders.

Swiggy only lets approved apps log in. Its whitelist includes `http://localhost/callback`, which works when you run FitEat on your own computer. Your Vercel address does not work until Swiggy approves it:

1. Apply for builder access at https://mcp.swiggy.com/builders/access/.
2. Ask Swiggy to whitelist `https://<your-vercel-domain>/callback` as an OAuth redirect URI.
3. Once approved, open **Delivery → Connect Swiggy Food** and sign in with your phone number and OTP.

Until then, Swiggy shows "Oops, Vercel isn't whitelisted yet". Use step 7 (Claude + Swiggy) meanwhile.

Each delivery search uses about 3 to 6 OpenRouter requests, out of the 50 free requests per day.

Zomato is not supported: its MCP terms say it doesn't allow third-party apps right now.

## 7. Optional: Claude + Zomato/Swiggy (works without Swiggy/Zomato approval)

Swiggy and Zomato already allow **Claude** to sign in, so this works today:

1. In FitEat, open **Connect AI** (plug icon) and tap **Create connector key**. Copy the key; it's shown once.
2. In Claude (claude.ai or the app), go to **Settings → Connectors → Add custom connector**.
   - Name: `FitEat`
   - URL: `https://<your-vercel-domain>/api/mcp`
   - Authentication: **No sign in**
   - Request header: `Authorization` = `Bearer fiteat_…`
   Claude's free plan allows one custom connector ([Claude help](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)).
3. Add Zomato and/or Swiggy to Claude. On the free plan, use the Claude Desktop config shown on the Connect AI page; on paid plans, add them as custom connectors.
4. Ask Claude: *"Using FitEat, check what I have left today, find a healthy dinner on Zomato within my budget, and send the best 3 to FitEat."*

`/api/mcp` does not use the login session; it requires the connector key instead. Revoke a key on the Connect AI page at any time.

## Good to know

- **Accounts:** each person signs up with email and password, and their data is private to their account. The first account created takes over any data entered before accounts existed. There's no password reset by email yet.
- **Uploads are not stored on Vercel.** Photos and reports are sent to the AI and then discarded. Meal history shows no thumbnails there.
- **Scanned PDFs:** the free PDF parser reads text-based PDFs. For a scanned report, upload a photo or screenshot instead.
- **Function time limit:** AI routes allow up to 300 s, the Vercel Hobby maximum.
- **Privacy:** free OpenRouter models may be run by providers that log prompts. Check OpenRouter's privacy settings before using real health data.
