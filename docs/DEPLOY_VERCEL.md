# Deploy FitEat to Vercel (free tier)

The app uses free OpenRouter models, a free Neon Postgres database created from Vercel, and an optional passcode so only people you share it with can open it. About 10 minutes.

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
| `APP_PASSCODE` | a passcode of your choice, so the link isn't open to everyone |

Optional:

| Name | Value |
| --- | --- |
| `OPENROUTER_VISION_MODELS` | comma-separated model ids for photo and report reading |
| `OPENROUTER_TEXT_MODELS` | comma-separated model ids for plans and the companion |

Defaults for both lists: `nvidia/nemotron-3.5-super-vl:free, google/gemma-4-31b-it:free, openrouter/free`. OpenRouter tries them in order, and `openrouter/free` picks any free model that can handle the request. If a model is retired, change the list here; no code change is needed.

## 5. Redeploy and test

Open **Deployments**, then **⋯** → **Redeploy** on the latest one. Open the URL, enter the passcode, and go through:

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

Until then, the Connect button returns to the page with an error that Swiggy did not accept the app's address.

Each delivery search uses about 3 to 6 OpenRouter requests, out of the 50 free requests per day.

Zomato is not supported: its MCP terms say it doesn't allow third-party apps right now.

## Good to know

- **Not real login.** Everyone with the passcode shares one demo account. Use test data only.
- **Uploads are not stored on Vercel.** Photos and reports are sent to the AI and then discarded. Meal history shows no thumbnails there.
- **Scanned PDFs:** the free PDF parser reads text-based PDFs. For a scanned report, upload a photo or screenshot instead.
- **Function time limit:** AI routes allow up to 300 s, the Vercel Hobby maximum.
- **Privacy:** free OpenRouter models may be run by providers that log prompts. Check OpenRouter's privacy settings before using real health data.
