# Loom

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/loom-banner-still.webp">
  <img src="docs/media/loom-banner.gif" alt="Loom, a local-first cycle and wellness journal with an animated peony companion" width="960">
</picture>

Loom is a local-first cycle, pill, and wellness journal for adults. Track what matters to you without making an account. The peony companion helps you check in, and your entries stay on your device unless you choose to back them up or share supported information.

[Open Loom on the web](https://loom.chaoticstudio.workers.dev/) · [Download Android 0.1.87 (test build)](https://github.com/CHAOTIC-RAY/Loom/releases/tag/android-test-0.1.87) · [All releases](https://github.com/CHAOTIC-RAY/Loom/releases)

From Tools -> Partner dates, open a saved date and select **Make invitation**. Pick a looping pixel scene or your own art, personalize the details, and save locally as a GIF or PNG. Paste a coordinate or full pin link to draw a key-free OpenStreetMap map, with attribution, directly into the invite. Optional notes cover dress code and what to bring. Dates can repeat weekly, monthly, or yearly with no end date.

The optional food log in Settings supports local meal logging, product lookup, and on-device barcode and nutrition-label scans. Loom chat can prepare an editable food log. You can also connect your own Gemini key for optional follow-up questions and generic greetings. Loom still works without AI.

## A look inside

<p>
  <img src="docs/media/loom-today.webp" alt="Today with a swipeable weekly calendar and the animated peony mascot" width="240">
  <img src="docs/media/loom-check-in.webp" alt="A guided check-in with the Loom companion" width="240">
  <img src="docs/media/loom-insights.webp" alt="Dark-mode Insights with cycle history, pills, and recorded patterns" width="240">
</p>

_Screenshots show example records._

## What you can do

- **Today and Insights.** Tap a date on Today for its details. In Insights, choose a day in Quick log and record a period, discharge, sex, water, mood, symptoms or other check-ins. Period flow is optional. Discharge colour and texture apply to every date in the selected range.
- **Water intake.** Add 250 ml from Today or open Water intake for another amount, recent totals and undo. Daytime reminders default to every two hours from 8 am to 8 pm local time. Choose another interval or Off. Android needs notification permission. Web reminders work while Loom is open.
- **Daily notepad.** Open from Today or Journal. Each local day has a fresh page with writing prompts and room for two photos per person. Pages are saved on this device and move to The book at midnight. Turn on Shared journal on each linked device and tap Share page to send your section. The other person receives updates while their notebook is open. Disabling sharing stops exchanges and leaves saved copies in place. Only the current connection can fetch encrypted pages from the relay. The relay clears them on revocation or link expiry. Deploy the updated partner Worker alongside this client.
- **Appearance.** In Settings → Appearance studio, preview 18 looks including Paper Garden, wildflowers, silk gradients, lagoon ripples, aurora, pixel dither and three ASCII scenes. Motion responds to real scroll and reverses when you scroll back; short pages and Reduce motion show a composed still. Customize intensity, density, sensitivity, accent palette, card finish and photo filters, then Apply or Cancel. Save up to 12 named looks per profile on this device; photo presets reuse the existing local picture. Water, notepad pages, picture settings, private labels and sex categories stay outside journal backups. The shared calendar can show a sex marker without categories.
- **Journal and check-ins.** Record mood, energy, flow, symptoms, and notes. Loom can suggest a log from an everyday chat turn, but you review it before anything is saved. Check-ins count toward your Petals Streak. In Journal, tap the mascot for guided writing or use the top card to write on your own.
- **Pill tracking.** Set up a pill pack from details you confirm, mark doses taken or skipped, and optionally set local reminders on Android. Loom does not recommend doses.
- **Guides and Tools.** Browse and bookmark sourced guides, try flower-paced breathing, mix Night Sounds with a sleep timer, shuffle layers, and save named mixes on this device, or play seven quiet games with endless levels, including Ball Sort.
- **Petal Store.** Earn mascot cosmetics and coloring pages as your Petal Streak grows. No purchases. Earned rewards stay unlocked on this device after a streak ends.
- **Daily Games.** Open the challenge from an enabled Daily Games notification on Android. Quiet Games practice stays in Tools.
- **Android reminders.** Opt in to discreet mood and Daily Games reminders, and eligible period and phase estimates. Ember’s shared-cycle reminders use only what the partner link already shares. Estimates are not confirmations or guidance for contraception.
- **Make it yours.** Replay the walkthrough, try Black Cherry dark mode, reduce motion, or use Discreet Home to hide sensitive details on Today.

## Accounts, AI, and backups

- **No login or AI required.** Tracking, the journal, local check-ins, and bundled guides work without either. The web app can reopen offline after its first successful load; external links and cloud features need internet access.
- **Optional AI.** Loom's core replies run on-device. Supported AI follow-ups use a preset fictional topic rather than raw chat, journal entries, or health records. Add or replace a personal Gemini key in Settings → AI & device. The key stays in memory for the session and supports non-medical follow-ups and generic greetings. Provider terms and charges may apply. Turn AI follow-ups off in Settings any time.
- **Optional backup.** Google sign-in is available for cloud backup; Loom encrypts the backup on your device before upload. A manual JSON export is separate and **is not encrypted**. Keep it somewhere private. In Settings, new encrypted Google backups start with mood and cycle selected; you can choose other supported categories. Restoring a selective backup changes only the included categories. This is backup and restore, not a live journal mirror.
- **Partner sharing.** Partner Mode has a Velvet Red palette and Velvet Bud, an animated mascot with six expressions that stay on this device. An optional connection can share cycle and energy information. Under Tools, both linked partners can add and edit encrypted date plans and anniversaries while the code is active. Today and Insights mark saved dates; linked partners can also view cycle and sex markers and the matching date-night glow as part of linking, with a one-time confirmation for existing links. Mood, journals and other private logs are excluded.

Loom is for tracking and general information, not diagnosis or medical advice.

## How predictions work

The estimate is calculated on the device, not by an AI model. The calculator uses calendar dates from recorded periods; spotting, mood, symptoms, and chat do not enter the formula.

1. The local calendar starts after one eligible natural period. It uses a 28-day reference until it can measure an interval. Each logged start replaces the previous prediction. Reminders and automatic partner forecasts still require four eligible starts.
2. Check that every interval is **21–35 days** and that the shortest and longest differ by at most **7 days**. These are conservative display rules chosen for Loom, not clinical definitions of regularity.
3. Add the rounded **median** of up to three recent lengths to the most recent period start. This gives the next expected start used by the calculation. Subtract **14 days** for the estimated ovulation marker.
4. Dotted outlines cover the median duration of recent completed periods, with a five-day starting reference if none have ended. Recorded bleeding takes priority. A manually entered estimate replaces the automatic ovulation marker. Loom withholds automatic ovulation if it overlaps recorded bleeding and pauses unreliable forecasts. Confirmed or reported hormonal medication can pause estimates; pill-break bleeding and spotting are recorded separately. Loom waits for new natural-period dates after a recorded hormone context ends. Tracking mode alone does not imply hormonal use.

**Example:** If the three latest cycle lengths are 27, 28, and 30 days, Loom uses 28. A recorded start of January 15 gives February 12 as the estimated next period and January 29 as the estimated ovulation marker, provided the display rules pass. This illustrates the math, not a prediction for any person.

The 14-day approximation follows the calendar approach discussed by the [American Society for Reproductive Medicine](https://www.asrm.org/practice-guidance/practice-committee-documents/optimizing-natural-fertility-a-committee-opinion-2021/). Ovulation can vary even in apparently regular cycles. Loom does not measure hormones, detect ovulation, guarantee fertile or infertile days, or provide contraception guidance. See [the calculator](app/ovulation-estimate.js), [calendar behavior tests](tests/loom-calendar-logs.test.mjs), and [how Loom handles hormone medication](docs/CYCLE-ESTIMATES.md).

## Where the knowledge comes from

- **Bundled education.** The app includes plain-language material with source links. The [catalog](knowledge/catalog.json) uses stable IDs, original references, revision numbers, and dates when the sources were checked. Sources include public-health material such as the NHS and references such as the WHO and Johns Hopkins family-planning handbook.
- **Public catalog updates.** The Cloudflare Worker can retrieve a validated, read-only catalog from Turso. The endpoint returns the same public material to everyone and receives no personal query or journal context. Loom selects relevant guides on the device. The bundled catalog remains available when the network or remote catalog is down.
- **Editorial checks are not clinical approval.** An entry can have its source and wording checked and still be marked `educational-unreviewed`. The `reviewed` label requires documented sign-off from a qualified reviewer; withdrawn catalog entries are not served. A suggested source or book is not the same as a reviewed Loom summary.
- **Pill lookup is reference data.** The bundled pill catalog links to official US or UK product labels. The app asks the user to confirm the product before using the match. It does not infer doses, diagnose side effects, or tell the user whether they are protected.

See the [catalog and publishing rules](docs/KNOWLEDGE.md) and the [editorial check of the starter guides](docs/CLINICAL-EDITORIAL-CHECK.md).

## Engineering overview

| Layer | What it does |
| --- | --- |
| **Local app** | Plain JavaScript modules and CSS handle the calendar, questionnaire, journal, check-ins, and immersive tools. [IndexedDB](app/storage.js) stores the local journal. [Model functions](app/model.js) and the separate ovulation calculator keep date logic out of the UI. An optional [Rust/WebAssembly helper](rust/mascot-pixels.rs) handles mascot pixel effects; it does not process health data. |
| **Web and offline** | The [build script](scripts/build.mjs) bundles the static assets and knowledge catalog, fingerprints application code, and creates the versioned service worker cache. After the first successful load, cached screens and bundled guides can reopen offline. |
| **Android** | A native shell runs the bundled web app from a local HTTPS origin. Narrow native bridges handle Android-specific work such as notifications, audio, Google sign-in, and update checks. The installed journal stays in that app's own storage. Test APKs and stable releases have separate publication workflows; see the [release guide](docs/ANDROID-RELEASE.md). |
| **Cloud services** | The [Cloudflare Worker](server/worker.mjs) separates static assets from opt-in API operations. The public knowledge catalog contains educational material, not user records. Local tracking and the base conversation do not depend on a cloud model. |
| **Backup and sharing** | Optional [cloud backup](docs/LOOM-ENCRYPTED-CLOUD-BACKUP.md) uses Firebase and encrypts the backup on-device with AES-GCM; its key is derived from a passphrase with PBKDF2-SHA-256. Google sign-in identifies the backup owner; it does not replace the passphrase. [Partner sharing](docs/PARTNER-SHARING.md) is separate and encrypts a limited snapshot rather than sharing the full journal. |


## Run Loom locally

Requires **Node.js 22+**. No npm dependencies are needed for the web build.

```sh
git clone https://github.com/CHAOTIC-RAY/Loom.git
cd Loom
npm run build
npm run serve
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Run `npm test` for the automated suite. See the [Android build and release guide](docs/ANDROID-RELEASE.md) for signing and update channels.

### Partner photos, daily cards, and Google Calendar

- **Memories:** both linked partners turn on photo sharing before a transfer. Take a photo with the front or back camera, use charcoal or one of 27 Pia and Ember stickers, and tap **Send to partner**. Loom flattens and encrypts the photo before transfer. The relay holds an undelivered copy for up to 72 hours or until the pair expires, whichever comes first. The recipient's copy is saved on their device before the relay copy is removed. The sender's gallery has its own device copy. These photos are not part of a Loom backup.
- **Android widgets:** Polaroid, Film Frame, and Pixel Frame always show just the latest received photo after Loom syncs. A postcard setting keeps the photo off the home screen. A separate Pia & Ember widget animates on compatible launchers. No continuous background photo sync is required or implied.
- **Daily insights:** short cycle explanations and one practical suggestion for each view, an optional quiz with local answers, and opt-in Android reminders without health details on the notification.
- **Google Calendar:** from Partner dates, connect Google separately and select the plans to copy. Loom only writes all-day titles, dates and repeat rules into a dedicated Loom calendar. Nothing imports from Google, no guests are invited, and no health or photo records are sent. Permissions expire; reconnect to sync again. Each partner independently grants permission.
- **About Loom:** the bottom of Settings shows the running version, manual checks, and optional app-update notices. Browser notices appear while Loom is open.
