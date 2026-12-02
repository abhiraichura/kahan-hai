# Kahan Hai (कहाँ है), connected

A household "where is everything" app that a whole family uses together.

- Make a home, invite family. Every adult can manage it. Children and elders get simpler access.
- Rooms and things, found by search or voice ("Where is the passport?").
- Reminders from one person to another ("Drink some water", "Buy vegetables"), with a Done button and gentle repeats.
- Family chat: text, photos, voice notes, polls. Only people in the home can read it.
- Where the family is (only while the app is open, only if each person chooses to share).
- Memory Bank: places and dishes, places to try ("Did you go?"), people you met, things you lent, gifts, services.
- Plans by what people add (people, rooms, things, memories), never by storage.
- English and Hindi. Works on the web, installs on Android and iPhone.

Everything private is **end-to-end encrypted**. The server stores scrambled data it cannot open. See "Privacy" below.

---

## Put it online (about 20 minutes, no coding)

You need a GitHub account and a free Cloudflare account. One Cloudflare address serves the app, the server, the database and the reminder clock.

### Step 1. Put this folder on GitHub
1. On github.com, click **New repository**. Name it `kahan-hai`. Choose **Private**. Click **Create repository**.
2. On the new page click **uploading an existing file**. Unzip the project and drag **everything inside the folder** in (including the hidden `.github` folder: if your computer hides it, turn on "show hidden files" first, or use GitHub Desktop).
3. Click **Commit changes**.

### Step 2. Make a Cloudflare account
Go to cloudflare.com, sign up (free), and verify your email. You do not need a domain.

### Step 3. Give GitHub permission to deploy
1. In Cloudflare, open **My Profile > API Tokens > Create Token > Create Custom Token**.
2. Add two permissions: **Account / Workers Scripts / Edit** and **Account / D1 / Edit**. Under Account Resources choose your account. Create the token and copy it.
3. Your **Account ID** is on the Cloudflare dashboard home page (right side, or in the address bar after `dash.cloudflare.com/`).
4. In your GitHub repository open **Settings > Secrets and variables > Actions > New repository secret** and add:
   - `CLOUDFLARE_API_TOKEN` = the token
   - `CLOUDFLARE_ACCOUNT_ID` = the account id

### Step 4. Deploy
1. In the repository open the **Actions** tab. If asked, click to enable workflows.
2. Choose **Deploy to Cloudflare** on the left, then **Run workflow**.
3. When it turns green, open the run and look at the last lines: they print your address, like `https://kahan-hai.yourname.workers.dev`. Open it. That is your app.

If the run stops with a message about a "workers.dev subdomain", open **Workers & Pages** in the Cloudflare dashboard once, pick a name when it asks, then run the workflow again.

From now on every change you push to `main` deploys by itself.

### Step 5. Install it on phones
- **Android (Chrome):** open the address, tap the menu, **Install app**.
- **iPhone (Safari, iOS 16.4 or newer):** open the address, tap Share, **Add to Home Screen**, then open it from the Home Screen icon and allow notifications.

Reminders reach the phone even when the app is closed, but only for the installed web app (see "Known limits").

---

## Before real people use it: turn on real sign-in

Out of the box, sign-in is in **test mode**: the six-digit code is shown on the screen instead of being sent. That is only for trying the app. In this mode anyone who knows a phone number can sign in as that number. **Do not share the address publicly until you switch it.**

Pick one:

| Provider | What to add in GitHub (Settings > Secrets and variables > Actions > Secrets) | Then set in `wrangler.toml` |
|---|---|---|
| Twilio (SMS or WhatsApp) | `TWILIO_SID`, `TWILIO_TOKEN`, and either `TWILIO_FROM` (a number) or `TWILIO_MESSAGING_SID` | `OTP_PROVIDER = "twilio"` (and `OTP_CHANNEL = "whatsapp"` for WhatsApp) |
| MSG91 (good for India) | `MSG91_AUTHKEY`, `MSG91_TEMPLATE_ID` | `OTP_PROVIDER = "msg91"` |
| Your own service | `OTP_WEBHOOK_URL`, optionally `OTP_WEBHOOK_TOKEN` | `OTP_PROVIDER = "webhook"` |

Edit `wrangler.toml` on GitHub (pencil icon), change the `OTP_PROVIDER` line, commit. It redeploys and picks up the secrets.

Notes: in India, SMS needs DLT registration and an approved template. MSG91 walks you through it. The webhook option posts `{to, code, channel, text}` as JSON to your URL (with `Authorization: Bearer <OTP_WEBHOOK_TOKEN>` if you set one) so you can plug in any sender.

## Taking payments (optional, later)

`BILLING_MODE = "test"` lets anyone start Plus instantly without paying. It is there so you can try everything.

To charge for real with Razorpay:
1. Add the secrets `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
2. In Razorpay: **Settings > Webhooks > Add**. URL `https://<your address>/api/billing/razorpay`, the secret you chose above, event **payment_link.paid**.
3. Set `BILLING_MODE = "razorpay"` in `wrangler.toml` and commit.

Prices live in `wrangler.toml` (`PRICE_MONTH`, `PRICE_YEAR`, `PRICE_HOME_MONTH`). Plan limits live in `src/plans.js`.

Plans as built: **Free** is 4 people, 5 rooms (ready-made ones), 25 things, 15 memories, 1 home, 2 days of location history. **Plus** is 10 people, unlimited rooms, things and memories, your own custom rooms, 30 days of location history, more photos and voice notes. One free 14-day trial per home. Going back to Free never deletes anything; it only stops new additions past the limit.

---

## Android and iOS apps

The web app already installs like an app. If you also want store-style apps, there are two workflows. Both build in GitHub's cloud, nothing on your computer.

When you run either workflow, GitHub asks for your Cloudflare address (the one from step 4). Type it in. To skip typing it each time, save it once as a repository **variable** named `KAHAN_API_URL`.

- **Android app:** Actions > **Android app** > Run workflow, type your address. The `.apk` is at the bottom of the run page. Install it on a phone to try it. Publishing on Google Play needs a signed release build, which you set up with your Play account.
- **iPhone app:** Actions > **iPhone app** > Run workflow, type your address. GitHub lends a Mac for the build. It always produces `kahan-hai-unsigned.ipa` (you can sideload it with Sideloadly or AltStore). To get a signed build uploaded to TestFlight you need a paid Apple Developer account and these secrets: `IOS_CERT_P12_BASE64`, `IOS_CERT_PASSWORD`, `IOS_PROVISION_PROFILE_BASE64`, `IOS_TEAM_ID`, `APPSTORE_KEY_ID`, `APPSTORE_ISSUER_ID`, `APPSTORE_KEY_P8_BASE64`.

## Running it on your own computer

You need Node 22 or newer.

```
cp .dev.vars.example .dev.vars
npm install
npm run migrate:local
npm run dev           # app and server on http://localhost:8787
npm test              # unit tests, then server tests, then the two-browser test
```

Copy `.dev.vars.example` to `.dev.vars` before running the server tests (they use a hidden "run the reminder clock now" door that only exists with that setting and is never deployed). The browser test needs Playwright installed. If you rebuild while `npm run dev` is running, no restart is needed.

---

## Privacy: what the server can and cannot see

**Cannot see (scrambled with keys that live only on family phones):** the home's name, room names, things and where they are, memories, reminder text, chat messages, photos, voice notes, member names, locations.

**Can see:** that an account exists, which homes an account belongs to and its role, who a reminder is for and when it is due (the server has to send it on time), message and photo sizes and timing, and which plan a home is on. Phone numbers are stored only as a keyed hash, never in the clear.

How it works, briefly:
- Each person's phone makes its own key pair. The private key never leaves the phone in readable form.
- Each home has one shared key, handed to each member sealed with that member's public key.
- Private items (only me, or only me and one other person) use their own keys for just those people.
- When someone is removed, the home key is changed and the removed person is never given the new one.
- A new phone has no keys. It gets them back with the **recovery code** shown at sign-up, or an adult in the home can share access to it.

**The recovery code matters.** It is shown once. If someone loses both their phone and their recovery code, and no adult can share access, their private data cannot be recovered by anyone, including us. That is the price of real privacy. The sign-up screen makes people confirm they saved it.

## Known limits (please read)

- **Sign-in starts in test mode** (see above). Switch it before real use.
- **Real SMS and Razorpay are written and covered by automated tests with fake providers, but not tried against the live services.** Do one real sign-in and one small real payment yourself before launch.
- **The Android and iOS apps are not built yet; you build them with one click each (see above).** I could not build them in the environment this was made in: it blocks the Android SDK downloads, and iPhone apps can only be built on a Mac. What I did check: the Android project generates cleanly from this code (icons, location, camera, microphone and notification permissions), and the app, running from a phone-app address, signs up, makes a home and chats live against the server. The final Gradle and Xcode build steps have not run, so expect to fix small things on the first run.
- **Closed-app reminders work for the installed web app** (Android Chrome, iPhone Home Screen app). The store-style Android and iOS shells do not yet have native push, so for them reminders arrive while the app is open. Adding Firebase and Apple push is the next piece of work.
- **Location is foreground only.** It shows where people are while their app is open, on a simple radar-style view (no map tiles, so nothing is sent to a map company). Background location is not built.
- **Voice search** uses the browser's speech feature, which on some browsers sends audio to the browser maker. It is off until a person turns it on.
- **Removing someone does not erase what they already saw.** They keep keys to old history they already had. New things are sealed with the new key.
- **No forward secrecy.** If a person's phone key were ever stolen, older messages sealed to it could be read. This is the usual trade-off of a simple design.
- **Photos and voice notes** can be shared with the whole home or kept just for you, not with one chosen person.
- Cloudflare's free plan has daily limits. If the family count grows, check their current limits and consider their paid plan.

## What is where

```
src/          the server (Cloudflare Worker): auth, homes, records, chat room, reminders, push, billing
migrations/   the database tables
web/src/      the app (plain JavaScript): views/, art/ (the illustrated rooms), i18n and Hindi
web/public/   icons, fonts, install manifest, security headers
scripts/      deploy helpers
test/         unit, server and two-browser tests
.github/      deploy, CI, Android and iOS workflows
```
