# Loci (formerly Kahan Hai)

A private home app for families: who is where, medicine, bills, helpers and salary, groceries, chat, trips, emergencies. Everything the family writes is sealed on the phone before it is sent (end-to-end), so the server cannot read it.

One codebase gives you the **web app**, the **Android app** and the **iPhone app**. All three talk to the same Cloudflare server, so a change on one shows on the others.

```
web/        the app (HTML, CSS, JavaScript) and its build script
src/        the server (Cloudflare Worker, D1 database, Durable Object for live chat and location)
migrations/ database tables (0001 first, then 0002 journeys)
scripts/    small helpers (icons, phone-project patching)
resources/  app icon sources for the phone apps
test/       automatic checks
.github/    workflows: "Checks" on every change, "Phone apps" builds Android and iPhone
```

## What changed in this update

- **Care screen redone.** All 31 features stay on one page in five categories, three cards across, nothing to swipe or open first. A card turns orange (with a count) when something in it needs you. A slim *Today* card on top shows the most urgent thing with a one-tap button, "See more" shows the rest. Search finds any feature by name. Works in Hindi.
- **Helpers attendance** has clear Present / Absent / Half day / On leave buttons, with an avatar and a status badge for each helper.
- **Family location like Life360:** background location on phones, saved places (Home, School…) with arrive and leave notes, "I'm safe" check-in, battery level, movement filtering so the dot does not jump. The "I need help" button on the map opens the full emergency screen (type of emergency, GPS, medical card, responders).
- **Phone apps:** Android and iPhone projects are generated and patched automatically (permissions, notification icon, background modes). Phone push when the app is closed (Firebase), store billing (RevenueCat), review-team demo login.
- **Store pages:** `/privacy.html` and `/terms.html` are built into the app with your company details.
- **Fixes:** merged with your latest GitHub version; fonts are now bundled (no Google Fonts call); Tesseract (bill scanner) is pinned to one exact version; unused CSP hosts removed; trip watch links stop showing a position after 6 hours without an update; emergency screen defaults to the person who pressed the button.
- The app name is **Loci** everywhere people see it. The technical id `com.kahanhai.app` is kept because it can never change once an app is published. If you want a different one, change `appId` in `capacitor.config.json` **before** the first store upload.

## 1. Put the server and web app online (Cloudflare)

You already deploy from GitHub with Cloudflare "Workers Builds". Keep doing that.

1. Unzip this folder and upload everything to your GitHub repository (replace the old files). The browser upload skips folders that start with a dot, so add the two workflow files by hand: GitHub, **Add file, Create new file**, type `.github/workflows/ci.yml`, paste the content of `_paste-these-workflows/ci.yml`, commit. Repeat for `mobile.yml`. (Delete `_paste-these-workflows/` afterwards.)
2. In Cloudflare, open your Worker, **Settings, Build**:
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
3. Keep your own D1 id in `wrangler.toml` (the `database_id` you already put there). The upload of this zip must not overwrite it: if it does, paste your id again.
4. **Apply the new database tables once.** Cloudflare dashboard, **Storage & databases, D1, kahanhai, Console**. Paste the whole of `migrations/0002_journeys.sql` and run it. (`0001_init.sql` is already applied.) Without this the trip tracker has no tables on first use, though the server also tries to create them itself.
5. Secrets and variables go under **Settings, Variables and Secrets**. The full list with explanations is in `.dev.vars.example`. For a real launch you need at least:
   - `OTP_PROVIDER` in `wrangler.toml` set to `twilio`, `msg91` or `webhook` (with its keys). `dev` shows sign-in codes on screen, for trying only.
   - `BILLING_MODE` set to `razorpay` (web) with its keys, and the RevenueCat webhook secret for store purchases.
6. Open your `*.workers.dev` address. The web app is there. Sign in, make a home, invite someone.

## 2. Build the Android and iPhone apps

Everything is automatic in GitHub. No Android Studio or Xcode needed to get a first build.

1. GitHub, your repository, **Settings, Secrets and variables, Actions, Variables**. Add:
   - `KAHAN_API` = your Cloudflare address, for example `https://kahan-hai.yourname.workers.dev` (no slash at the end)
   - Store pages details: `KAHAN_COMPANY` (legal name), `KAHAN_CONTACT_EMAIL`, `KAHAN_LAW` (for example `India`), `KAHAN_LEGAL_DATE`, `KAHAN_SMS_PROVIDER` (the company that sends your codes)
   - Maps: `KAHAN_TILES` and `KAHAN_TILES_ATTR` (map picture server and its credit line), `KAHAN_GEOCODER` and secret `KAHAN_GEOKEY` (place search). The free community servers are not allowed for an app on the stores, so pick a commercial provider (MapTiler, Mapbox, Stadia, Geoapify, LocationIQ…).
2. **Actions, Phone apps, Run workflow.** After a few minutes you get downloads:
   - `loci-android-debug-apk`: install it on an Android phone to try the app.
   - `loci-ios-unsigned-ipa`: an iPhone build that still needs signing (see below).
3. **Phone notifications when the app is closed (Firebase):**
   1. console.firebase.google.com, create a project, add an Android app with id `com.kahanhai.app`, download `google-services.json`.
   2. GitHub secret `GOOGLE_SERVICES_JSON` = the whole content of that file. GitHub variable `KAHAN_FCM` = `1`.
   3. Firebase, Project settings, Service accounts, **Generate new private key**. Put the whole JSON, on one line, in Cloudflare as secret `FCM_SERVICE_ACCOUNT`.
   4. For iPhone: in Firebase add an iOS app, upload an APNs key (from your Apple developer account) under Cloud Messaging.
4. **Play Store file:** create a signing key once (`keytool -genkeypair -v -keystore loci.jks -alias loci -keyalg RSA -keysize 2048 -validity 10000`), keep it safe forever, then add GitHub secrets `ANDROID_KEYSTORE_BASE64` (`base64 -w0 loci.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. The workflow then also produces `loci-android-release-aab`.
5. **App Store:** you need an Apple developer account (99 USD a year). Open the generated iPhone project on a Mac once (`npm run ios`, then Xcode, Signing & Capabilities: choose your team, add *Push Notifications* and *Background Modes: Location updates, Remote notifications*), archive and upload. Without a Mac, a cloud build service such as Codemagic can sign the same project.
6. **Icons:** `resources/` holds the icon sources. If the icon step fails the default Capacitor icon is used, which the stores will reject. Check the app icon on your phone before uploading.

## 3. Store checklist

- Privacy policy URL: `https://<your address>/privacy.html`. Terms: `/terms.html`. Both are filled from the variables above. They mention location, trip links and bill scanning.
- Location: both stores review "always on" location. Your reason is on the policy page: family safety, optional, can be stopped any time. Record the short demo video they ask for.
- **Review login:** set `REVIEW_PHONE` and `REVIEW_CODE` (Cloudflare secrets) and give the same phone and code to the reviewers, so they get in without a real SMS.
- **Account deletion** exists inside the app (Settings, Delete my account). Both stores require it.
- **Payments:** subscriptions bought inside the apps must use the store billing (RevenueCat, set `KAHAN_RC_ANDROID` and `KAHAN_RC_IOS` and the products in RevenueCat). Razorpay is for the web app only.
- **iPhone export compliance:** the app uses encryption. Answer Apple's questionnaire honestly (standard encryption from the phone, used only for the app's own data). This was left unset in the project on purpose, because it is a legal answer that is yours to give.
- **Before you go live, run** `node scripts/preflight.mjs https://your-address` . It checks the things that are fine for trying but not for real people (on-screen sign-in codes, test billing, developer tools, safety headers, placeholder text in the policies) and prints a short hand-checklist for the rest.
- **Background location:** the phone app shows its own explanation and waits for a tap on **Allow** before it collects location when the app is closed. Use the same wording in Google Play's location declaration and the review video.
- **Android:** only `SCHEDULE_EXACT_ALARM` is requested (the person allows "Alarms & reminders" once). `USE_EXACT_ALARM` is left out on purpose: Google Play only allows it for alarm-clock and calendar apps. Cloud backup of the app's files is switched off, because they hold the key that opens the family's data.
- **iPhone:** `PrivacyInfo.xcprivacy` is added to the project for you. Open it in Xcode once (Product > Archive > Generate Privacy Report) and make it match your App Store privacy answers. **There is no remote push on iPhone yet** (see AUDIT.md, A-1).
- Test on a **real phone** before submitting. Background location, push and purchases cannot be fully tested without one.

## 4. Run it on your own computer

```
npm install
cp .dev.vars.example .dev.vars
npm run migrate:local
npm run dev            # http://localhost:8787
```

Checks:

```
npm test               # unit and server tests
npm run test:ui        # browser tests (needs: npm i -g playwright && playwright install chromium)
npm run test:security  # who-can-see-what checks, trip-page and whole-app injection tests (same browser needed)
npm run audit:deps     # known problems in the packages the app ships with
```

The tests in `test/legacy/` belong to the old screens and are kept for reference only.

## Things to know

- **Trip watch links** (Journeys) are the one place where something is stored readable on the server, because a person without the app must be able to open the link. Everything else stays sealed. The link stops showing a position when the trip ends, is paused, goes 6 hours without an update, or you turn it off.
- **Bill scanning** downloads an open-source text reader (Tesseract, pinned to one version) from jsDelivr the first time. Your picture never leaves the phone. If you prefer to host those files yourself, change the addresses at the top of `web/src/scanner.js` and the `connect-src`/`script-src` lines in `web/public/_headers`.
- No store billing, push or background location has been tested against the real services here. Treat the first Firebase, RevenueCat and phone-location run as a test and check each with a real phone.
