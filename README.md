# Loom

Loom is a local-first cycle and pill journal for web and Android, with Loom as the animated companion. It starts empty and does not require an account.

## Quick start

Requires Node.js 22 or newer. No npm dependencies or credentials are required.

    npm run build
    npm run serve

Open http://127.0.0.1:4173. Keep the same browser profile and origin to find the same journal. Visit once while connected; after the service worker finishes installing, the app shell and its guides can reopen offline. Production hosting, if you choose it later, requires HTTPS for offline support. The source package includes `app/`, the build scripts, tests, the Android wrapper and read-only previews. The separate production zip opens through any static HTTP server; do not open its HTML via `file://`.

    npm test
    npm run test:ui

Browser tests use Google Chrome at its Windows default location unless `CHROME` is supplied. Keep the production server running at port 4173. To also verify the two original previews, serve the project root at port 38137. Use `LOOM_SKIP_REFERENCE=1` to skip those two reference checks if they are not served.

## Android

The debug APK is intended for local installation on Android 8 (API 26) or newer. It is not a Play Store or release build. Android may ask to allow installation from the app you use to open it. Device policies may prevent sideloading. The APK does not request Internet access. Linked sources open separately in your browser by choice.

    npm run build:android

Use a JDK 17 via `LOOM_JAVA_HOME` and Android SDK Platform 35 and Build Tools 35.0.0 via `ANDROID_SDK_ROOT`. Windows also supports the isolated “Loom Android SDK” install used for this build. The script creates a debug keystore outside the project, compiles the Java wrapper, bundles the production web files, aligns, signs and verifies the APK. It does not upload or publish anything. Debug signatures are not a substitute for a release signing key.

## What works

- Today: responsive week strip, cycle or pill status, explainable daily guide, and a Loom check-in available from either the mascot or the bubble. Mood-selected Peony, Tulip, Poppy and Cosmos use the supplied artwork, original motion and independently moving accent.
- Journal: add, edit and remove period ranges, bleeding, mood, energy, flow, symptoms and notes. Calendar and symptom patterns show only recorded dates. A recorded bleed in pill mode is not a natural cycle start.
- Pills: confirmed manual pack schedules, taken/skipped history, same-date corrections and undo, and an official-leaflet/pharmacist handoff. Placebo tablets can be included as tablet days for logging, but there is no medical distinction or dosing logic. Android includes optional discreet local reminders; web does not schedule background notifications.
- Insights: 15 draft guides, topic filters, search, persisted bookmarks, source links and why-this-appeared text. Drafts have source dates; they are not marked clinically reviewed.
- Messages: private on-device guide prompts, symptom-support navigation, and a choice to stop. No chat service or unsolicited intimate alerts.
- Partner: optional user-written or suggested note, deliberate preview, then device share or copy. No paired account, automatic sync, or background sharing.
- No analytics, log uploads or accounts. Records use an IndexedDB transaction store with a schema version. Export is plaintext by choice. The Android app turns off backups and capture in the OS, but neither app adds app-level data encryption or a PIN yet. Browser and Android data are separate. Clearing site/app data deletes your local copy.

See `docs/FLO-REVIEW.md` for the design decisions and remaining feature scope. The files within `prototype/` are reference-only; their original wording (“Bloom”), iframe, and CSP have not been rewritten. The app uses Loom for the mascot. The full editable character project is preserved in the original Loom workspace/kit, not shipped inside the app.
