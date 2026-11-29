# FitEat for Android

FitEat's Android app is a **Trusted Web Activity (TWA)**. It's a small Android app that opens the FitEat web app full-screen in Chrome, with no browser bar, and has its own icon, splash screen and Play Store listing. Every web deploy updates the app instantly; you rebuild the Android app only when this folder changes. See [docs/technical_plan.md §11](../docs/technical_plan.md#11-android-plan) for why we start here and when to add native pieces.

| | |
| --- | --- |
| Package | `app.fiteat` (`fiteat.applicationId` in `gradle.properties`; fixed after the first Play upload) |
| Opens | `https://<fiteat.host>/dashboard` |
| Android | min 7.0 (API 24), targets Android 16 (API 36) |
| Library | [android-browser-helper](https://github.com/GoogleChrome/android-browser-helper) 2.8.0 |
| Permissions | Internet only. Camera, microphone and files are asked for by Chrome's own prompts. |
| Links | Links to the FitEat domain (family invites, doctor links) open in the app (`autoVerify`) |

## 1. Prerequisites

- JDK 17 or newer.
- Android SDK with `platforms;android-36` and `build-tools;36.1.0` (Android Studio installs these, or use `sdkmanager`).
- `android/local.properties` with `sdk.dir=/path/to/Android/sdk` (not committed).

## 2. Set the domain (required)

In `gradle.properties`, set `fiteat.host` to FitEat's **permanent production domain**, without `https://`:

```
fiteat.host=fiteat.in
```

Find it in Vercel → project → **Settings → Domains**. Don't use a per-deployment link such as `name-abc123xyz-team.vercel.app`: that is a frozen copy of one deploy and usually needs a Vercel login. The build refuses these. Your own domain is best, because it survives any hosting change.

## 3. Build

```bash
cd android
./gradlew assembleFiteatDebug  # app/build/outputs/apk/fiteat/debug/app-fiteat-debug.apk (install on a phone to test)
./gradlew bundleFiteatRelease  # app/build/outputs/bundle/fiteatRelease/app-fiteat-release.aab (upload to Play)
./gradlew assembleAdminRelease # app/build/outputs/apk/admin/release/app-admin-release.apk (FitEat Admin, for the team)
./gradlew lintFiteatDebug      # Android lint (must be clean)
```

The project builds two apps:
- **FitEat** (`app.fiteat`) opens `fiteat.host`.
- **FitEat Admin** (`app.fiteat.admin`, dark icon) opens `fiteat.adminHost`. That is the admin site from `apps/admin`, deployed as its own Vercel project.

The admin app is for the team only; share its APK directly and don't publish it on Play. For it to open full-screen, set these environment variables on the admin Vercel project:
- `ANDROID_CERT_SHA256`: the SHA-256 fingerprint of the key that signed the admin APK.
- `ANDROID_PACKAGE_NAME`: `app.fiteat.admin`, unless you change it.

You can override any setting on the command line, for example `./gradlew assembleDebug -Pfiteat.host=fiteat.in -Pfiteat.versionCode=2`.

## 4. Signing

Use **Play App Signing**: Google keeps the real app-signing key, and you sign uploads with your own **upload key**.

1. Create the upload key **once** and keep it safe (password manager plus an offline backup). If you lose it, you have to ask Google to reset it.

   ```bash
   keytool -genkeypair -v -keystore fiteat-upload.jks -alias fiteat-upload \
     -keyalg RSA -keysize 4096 -validity 10000
   ```

2. Build a signed bundle. The passwords come from environment variables, so they're never written in the repo:

   ```bash
   export FITEAT_KEYSTORE=/secure/path/fiteat-upload.jks
   export FITEAT_KEYSTORE_PASSWORD=...  FITEAT_KEY_ALIAS=fiteat-upload  FITEAT_KEY_PASSWORD=...
   ./gradlew bundleFiteatRelease
   ```

3. Never commit `*.jks` or `*.keystore` files (they're in `.gitignore`).

## 5. Verify the link between app and website (no browser bar)

Android shows the app full-screen only if the website lists the app's signing certificate in `/.well-known/assetlinks.json`. FitEat serves this file from two Vercel environment variables:

| Variable | Value |
| --- | --- |
| `ANDROID_PACKAGE_NAME` | `app.fiteat` |
| `ANDROID_CERT_SHA256` | SHA-256 fingerprints, comma-separated: **(1)** the Play **app signing key** (Play Console → Test and release → App integrity → App signing), **(2)** your **upload key** (`keytool -list -v -keystore fiteat-upload.jks`), and optionally **(3)** a debug key while testing debug APKs |

Then redeploy and check:
- `https://<domain>/.well-known/assetlinks.json` shows the fingerprints.
- [Google's Statement List Tester](https://developers.google.com/digital-asset-links/tools/generator) reports the link as valid.

If the link isn't verified, the app still works but shows a thin address bar at the top.

## 6. Test before every upload

Follow [docs/testcases.md §10](../docs/testcases.md#10-android-app-pre-release-test-plan):

1. **Web gates, automated.** Run a production build of the web app, then:

   ```bash
   cd apps/web && ANDROID_CERT_SHA256=<fingerprint> npx next start -p 3200 &
   node e2e/android-gates.cjs
   ```

   This checks the manifest, icons, Chrome's "installable" verdict, the offline page and asset links.
2. **Device tests, by hand.** Install the APK:

   ```bash
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```

   Then go through AND-01 to AND-23 on the device matrix.
3. **Play internal testing.** Upload the signed AAB and read the **pre-launch report** before moving to closed testing.

## 7. Play Console checklist (first release)

- **Account:** organisation developer account (avoids the 12-testers-for-14-days rule for new personal accounts).
- **App:** create it with default language English (India), then add a Malayalam listing.
- **Policy declarations:**
  - Privacy policy: `https://<domain>/privacy`.
  - Account deletion: `https://<domain>/delete-account`.
  - Health apps declaration.
  - Data safety form: account info; health and fitness info; photos; audio (processed by the browser's speech service); app activity.
  - Content rating; target audience 18+.
- **Upload:** internal testing first, then closed testing (Kerala beta), then a staged production rollout.
- **Every new upload:** bump `fiteat.versionCode`.

## 8. Icons

Launcher icons (normal, round and adaptive layers) and splash images are generated from the same design as the web icons:

```bash
cd apps/web && node scripts/make-icons.cjs ../../android/app/src/main/res
```
