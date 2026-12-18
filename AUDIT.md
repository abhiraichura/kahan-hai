# Loci: full audit

Date: 18 Dec 2026. Scope: server, web app, Android and iPhone project setup, privacy, store approval, code quality.

## The honest answer first

**The app is not "flawless, fully secure and ready for the stores", and no audit could honestly say that.**
This audit found real holes (one serious), fixed everything that could be fixed and proven from here, and wrote down everything that cannot.

- **Fixed and proven by tests or checks:** 1 critical, 8 high, 14 medium and 4 low problems (section 2).
- **Still open, and only you can do them:** the iPhone has no push when the app is closed, nothing has been run on a real phone, the mobile builds have never run on GitHub, the live settings (real SMS, real billing, secrets) are still in "trial" mode, and the legal wording needs a lawyer (section 3).
- **Hindi is only about a quarter translated** (714 of 2,782 on-screen sentences).

What "proven" means here: a test that failed before the fix and passes after it. Where I could only read the code, it says so.

## 1. Scorecard

| Area | Before | Now | What is left |
|---|---|---|---|
| Server access control (who can see or change what) | 30 of 59 checks failed | **60 of 60 pass** | Real-world load and abuse testing |
| Injection (XSS) in the app | not tested | **127 screens and pop-ups tested, none vulnerable** | none known |
| Public trip page | stored script injection (critical) | **fixed, tested** | none known |
| Privacy policy matches what the app does | several mismatches | **matches** (needs your lawyer's read) | Section 3, items L-1 to L-4 |
| Accessibility (automated, WCAG 2 A/AA) | 38 failing elements on 11 screens | **0 violations** | Elder mode, dark theme, keyboard, screen readers not tested |
| Store requirements | 3 likely rejections | **fixed in the project** | iPhone push, real-device testing, store forms |
| Dependencies (what ships in the app) | not checked | **0 known problems** | 5 advisories in build tools only (L-12) |
| Code size and dead code | not checked | 12 unused pieces removed | 10 unused pieces left (L-14) |

## 2. Fixed in this update

Severity: **Critical** = someone could take over accounts or data. **High** = one member or stranger could read, change or destroy things they should not. **Medium** = abuse, privacy or store-rejection risk. **Low** = hardening.

| ID | Sev | Problem | Fix | Proof |
|---|---|---|---|---|
| F-1 | **Critical** | A trip link page showed trip details without cleaning them. Anyone who could edit a trip could run a script on that page, which lives on the same address as the logged-in app. | Every trip field is cleaned on the way in and on the way out. The page now has its own strict content policy, no inline scripts, fonts served by us. | `test/xss-watch.mjs` failed ("script ran") before, passes now |
| F-2 | High | The login token was accepted in the web address on every route, so it could leak into logs and browser history. | Only the live-connection route accepts it. | `test/authz.mjs` |
| F-3 | High | A member could overwrite or delete a photo/file that belonged to another home by guessing its id. | A file id that exists elsewhere is refused. Only the owner or a manager can overwrite or delete. | `test/authz.mjs` |
| F-4 | High | Managers could change or delete private records they could not read. Reminders could be aimed at people who were not in the home. | Managers act only on what they can read. Recipients are checked against current members, on write and when sending. | `test/authz.mjs` |
| F-5 | High | A member could trigger key sharing for someone who did not need a key, or for themselves. | Allowed only for a person waiting for a key. | `test/authz.mjs` |
| F-6 | High | Invite links could be used more times than allowed by sending requests at the same moment. | One atomic database step, plus a join limit per person. | `test/authz.mjs` (race test) |
| F-7 | High | The rate limiter was not atomic and only counted accepted tries. The per-IP key stored raw IP addresses. | One atomic step that counts every try. IPs are stored as a one-way hash. | `test/authz.mjs` (OTP burst) |
| F-8 | High | Deleting an account left trip links, records, sessions and other traces. | Everything of the person is removed or handed to the home owner. A home owner with other active members must hand over first (they get a clear message). | `test/authz.mjs` |
| F-9 | High | The app uploaded every active trip to the server automatically. | A trip goes to the server only after the person taps share. | code, `test/authz.mjs` |
| F-10 | Medium | A revoked trip link could be brought back; viewers could flood the "Got it" button. | Revoked stays revoked unless a new link is made. Limits and log trimming added. | `test/authz.mjs` |
| F-11 | Medium | Push addresses were not restricted, so the server could be made to call any web address. | Only the real push services (Google, Mozilla, Windows, Apple) over https. | `test/authz.mjs` |
| F-12 | Medium | Route, flight and train look-ups took any input and had no limits. | Input checked, 240 look-ups per person per hour. | `test/authz.mjs` |
| F-13 | Medium | A repeated Razorpay message could grant Plus twice. A broken message crashed instead of being refused. | Each payment is counted once. Bad messages get a 400. | `test/authz.mjs` |
| F-14 | Medium | "Test" sign-in and "test" billing (on-screen codes, free Plus) would stay on if forgotten on a real domain. | They switch themselves off anywhere except localhost and `*.workers.dev`, unless you deliberately allow them. A weak review code (such as 111111 or 123456) is ignored. | `test/authz.mjs` |
| F-15 | Medium | Sealed fields (names, keys, profiles) had no size limits. | Size limits on every sealed field and on key lists. | `test/authz.mjs` |
| F-16 | Medium | The phone apps exposed developer test hooks (`window.__S` and similar) to any page script. | Hooks exist only on localhost in a normal browser, never in the phone apps. | code |
| F-17 | Medium | A script rewrote every Hindi "कहाँ है" ("where is") on screen to "Loci", watching the whole page all the time. | Removed. | build |
| F-18 | Medium | Family call rooms had guessable names. | Random 96-bit room names. | code |
| F-19 | Medium | Store rule: background location must be explained in the app, and the person must tap Allow, before it starts. The app started tracking at launch for "Heading Out" and place reminders without that. | A clear explanation (and Hindi version) with Allow / Not now. Nothing tracks in the background until Allow. "Not now" is remembered. An SOS press still works at once. | `test/e2e-consent.mjs` |
| F-20 | Medium | Android: `USE_EXACT_ALARM` is only allowed for alarm and calendar apps (rejection risk). Cloud backup could copy the app's private files, which hold the key. | Removed `USE_EXACT_ALARM` (reminders still ring on time once the person allows "Alarms & reminders"). Backup off, clear-text traffic off. | tested on the real Capacitor 9 Android template |
| F-21 | Medium | iPhone: no privacy manifest (required by Apple). | `PrivacyInfo.xcprivacy` is created and added to the Xcode project automatically. | tested on the real Capacitor 9 iOS template, run twice |
| F-22 | Medium | Inside the store apps a button pointed people to the website to buy a second home (breaks store payment rules). | Hidden inside the store apps. | code |
| F-23 | Medium | Privacy policy and Terms did not match the product: trip links, trip helpers, family calls, deletion details, data location, retention, "must be 18" (not enforced). | Rewritten to match. Sign-in now states 18+ or with a parent. | read-through |
| F-24 | Low | Colour contrast failed on orange text; 7 switches and 2 inputs had no names for screen readers. | Darker orange (`#C93A09`), names added. | axe-core: 0 violations on login and 11 screens |
| F-25 | Low | Missing safety headers; Google Fonts hosts still allowed. | HSTS, cross-origin policy added; Google Fonts and an unused CDN style source removed from the policy; the text scanner library is pinned with an integrity hash. | preflight script |
| F-26 | Low | Old data on the server was never cleaned (trip logs, old shares, cache, safety reports). | Regular clean-up with fixed limits (30 days, 7 days, 1 year). | code |
| F-27 | Low | Dead code: 2 password sign-in stubs that call routes that do not exist, and 10 unused helpers. | Removed. | build, all tests |

New tools: `node scripts/preflight.mjs <your live address>` (refuses to say "ready" while trial settings, developer tools or placeholder text are live), `npm run test:security`, `npm run audit:deps`. The GitHub checks now run all of the above.

## 3. Still open

### Must be done before you submit to a store

| ID | Sev | Item | Who |
|---|---|---|---|
| A-1 | **High** | **iPhones get no push when the app is closed.** The app only registers for push on Android. On iPhone, an SOS or a reminder from another family member will not arrive unless the app is open. Fixing it needs the Firebase iOS pieces (or Apple's push service directly), an Apple push key, and the Push capability in Xcode. It cannot be built or tested without a Mac and a real iPhone. Until then, tell the store reviewers and users honestly, or hold the iPhone release. | You / a Mac developer |
| A-2 | **High** | **Nothing has run on a real phone.** The phone-app build on GitHub has never run. The background-location plug-in is a community project; check it still works with Capacitor 9 and the current Android and iOS versions on real devices. Test: install, background location for an hour, SOS, reminders after a reboot, a purchase with a store test account, account deletion. | You |
| A-3 | **High** | **Live settings are still "trial".** Before real users: set `OTP_PROVIDER` to a real SMS service, `BILLING_MODE` as needed, secrets `PEPPER` and `VAPID_PRIVATE_JWK` (changing them later breaks phone hashes and push subscriptions), your own `PUSH_SUBJECT`, your company name and email for the policies. Run `node scripts/preflight.mjs https://your-address` until it says Ready. Apply migrations 0001 and 0002 on the live database. | You |
| A-4 | **High** | **Store forms must match the app.** Google Play: data safety form, background location declaration with a short video, foreground service type "location", health-features declaration (medicine reminders), target audience (the app is for adults running a household; children join as members). Apple: privacy labels (the manifest declares precise location, name, phone number, photos, audio, other user content, purchases, user id, device id, all for app function, none for tracking; Apple may treat sealed data as "not collected" but declaring more is the safe side), background modes reason (location, push), export-compliance answers (yours to give), demo login. Use the same wording as the in-app Allow screen. | You |
| A-5 | **High** | **App id `com.kahanhai.app` is permanent once published.** If you want an id that matches "Loci", change it in `capacitor.config.json` before the first upload. Also check "Loci" for trademark conflicts in your categories and countries. | You |
| A-6 | Medium | **Chat has no report or block.** Apple's rule on user-made content usually expects a way to report and a contact. Chat is closed (family only) and sealed, which lowers the risk, but reviewers may ask. Add a Report option and put your support email in the app. | Developer |
| A-7 | Medium | **Free map services are not licensed for a paid app.** The address look-up (Nominatim), map tiles (OpenStreetMap), routing (OSRM demo server), place search (Overpass) and flights (OpenSky) have usage rules that do not allow heavy or commercial use. Esri and Carto tiles have their own terms. Switch to paid providers before launch (the code already reads `KAHAN_GEOCODER` / `KAHAN_GEOKEY`). | You |

### Legal and privacy (a lawyer must confirm; I am not one)

| ID | Sev | Item |
|---|---|---|
| L-1 | **High** | **Children's data (India's DPDP Act 2023, section 9, and similar rules elsewhere).** Under-18s need verifiable consent from a parent or guardian, and tracking children is restricted. The app lets an adult invite a child, but does not verify the adult or record consent. Decide how consent is recorded before you market it for children. |
| L-2 | Medium | Company details, grievance contact (the policy gives 30 days), where data is stored (Cloudflare, possibly outside India), and whether you must register or appoint officers depend on your size and users. |
| L-3 | Medium | Trip-link viewers type a name and notes without signing in; these are kept 30 days. Disclosed in the policy. |
| L-4 | Low | Database backups: deleted data can remain in the provider's short-term backups for up to 30 days. Disclosed in the policy. |

### Should be done soon

| ID | Sev | Item |
|---|---|---|
| S-1 | Medium | **No way to check a family member's key.** The server hands out public keys. A dishonest server could swap one when a manager shares the home key. Real chat apps show a "safety number" to compare. Add one in a later version. |
| S-2 | Medium | **Sessions:** a login stays valid for 180 days of inactivity, with no absolute limit, no list of devices and no "sign out everywhere". |
| S-3 | Medium | **Hindi is about 26% translated.** Most of Home, Care and Family still show English in Hindi mode. A translation pass is a product task. |
| S-4 | Medium | **Scale.** Photos are stored in the main database (500 MB on the free plan); move them to R2 storage. The once-a-minute reminder job scans all users and needs an index at scale. The Workers free plan has a small CPU limit for push bursts, so use the paid plan before launch. I added storage caps per home (`BLOB_BYTES_FREE`, `BLOB_BYTES_PLUS`). |
| S-5 | Medium | **Bill scanner downloads code and language data at runtime** from jsDelivr and tessdata.projectnaptha.com (about 15 to 20 MB). Self-host it: more private, works offline, no supply-chain risk, avoids a store question about downloaded code. |
| S-6 | Low | The phone apps have no content security policy (the policy lives in the web host's headers). Add a meta tag in `web/index.html` for the phone build. `style-src 'unsafe-inline'` and `wss:` remain broad. |
| S-7 | Low | Web push keeps the home key in the browser's storage so closed-tab notifications can be opened. That is weaker than the phone's protected storage; acceptable, and worth knowing. |
| S-8 | Low | The phone number code allows about 25 guesses per hour per number (5 tries, 5 codes). Lower to 3 tries when SMS is live. |
| S-9 | Low | Recreating a home can restart the 14-day Plus trial. Track the trial per phone number. |
| S-10 | Low | The server accepts store test (sandbox) purchases. That is needed while the stores review the app; switch off afterwards. |
| S-11 | Low | No crash or error reporting (good for privacy, but you will not see problems). Consider opt-in, scrubbed reports. |
| S-12 | Low | One 1.09 MB script (315 KB compressed) loads at start. Fine today; split later. |
| S-13 | Low | Elder mode, dark theme, keyboard use and screen readers were not tested; automated scans catch roughly a third of accessibility problems. |
| L-12 | Low | 5 advisories remain in build tools only (`tar` inside the Capacitor command line tool, `css-what` inside the icon generator). Nothing ships in the app. On your first phone build, update the Capacitor packages together: `npm i -D @capacitor/core@9.2.0 @capacitor/android@9.2.0 @capacitor/ios@9.2.0 @capacitor/cli@9.2.0`. I did not change them because I cannot build the phone apps here. |
| L-14 | Low | Unused code left in place because it looks like unfinished features: `MED_DAYS`, `URGENCY`, `DISH_TAGS`, `MISC_TONES`, `vaultRenewExpiry`, `caregiverDoc`, `REMIND_TPL`, `startRecording`, `$`, `$$`. Delete or finish them. |

## 4. What was tested

| Check | Result |
|---|---|
| `test/unit.mjs` | ok |
| `test/api.mjs` (server features) | ok |
| `test/authz.mjs` (60 access-control checks, every home route as outsider and as anonymous, trip pages, billing, push, invites, deletion) | **60/60** |
| `test/xss-watch.mjs` (hostile trip page) | ok |
| `test/e2e-xss.mjs` (every name, title and note made hostile; 127 screens and pop-ups opened, add/edit/open buttons clicked) | ok, and it fails when escaping is switched off (positive control) |
| `test/e2e-care.mjs`, `e2e-hub.mjs`, `e2e-loc.mjs` | ok |
| `test/e2e-consent.mjs` (background-location explanation, Hindi, Allow / Not now) | ok |
| axe-core on login and 11 screens | 0 violations |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Native patch script on the real Capacitor 9 templates, run twice | ok |

**Not tested:** real phones, store builds, real SMS and payments, load, anything on Apple hardware, the GitHub phone-app workflow, screen readers.

## 5. Launch checklist

1. Fill in company, email and live settings (A-3). Run `node scripts/preflight.mjs https://your-address` until it says Ready.
2. Run `npm run test:security` and `npm test` on your machine or let the GitHub checks do it.
3. Build the phone apps on GitHub; try them on one Android phone and one iPhone (A-2).
4. Decide the iPhone push question (A-1) and the app id (A-5).
5. Replace the free map services (A-7).
6. Have a lawyer read the privacy policy, Terms and the child-data approach (L-1, L-2).
7. Fill in the store forms with the same wording as the app (A-4).
8. After approval, remove `REVIEW_PHONE` and `REVIEW_CODE` and switch off sandbox purchases (S-10).
