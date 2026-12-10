# Loom

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/loom-banner-still.webp">
  <img src="docs/media/loom-banner.gif" alt="Loom: a private cycle and pill journal for web and Android, with a pink peony companion" width="960">
</picture>

Loom is a local-first journal for cycle dates, pills, and daily check-ins. It starts empty, needs no account, and keeps your journal on the device where you use it.

[Open Loom on the web](https://loom.chaoticstudio.workers.dev/) · [Download for Android](https://github.com/CHAOTIC-RAY/Loom/releases) · [Maintained source](https://github.com/CHAOTIC-RAY/Loom/tree/local-first)

## A look inside

<p>
  <img src="docs/media/loom-today.webp" alt="Today tab with a weekly date strip, the recorded period day, and the animated peony mascot" width="240">
  <img src="docs/media/loom-check-in.webp" alt="Guided check-in sheet with the Loom companion and four mood choices" width="240">
  <img src="docs/media/loom-insights.webp" alt="Dark-mode Insights showing cycle history, pill tracking, and recorded symptom patterns" width="240">
</p>

_Screenshots show example records, not personal data._

## What you can do

- **Track what happened.** Record periods and other bleeding, review your journal and calendar, and see patterns based on saved dates, not predictions.
- **Check in with Loom.** Tap the peony companion to log mood, energy, flow, symptoms, or a private note, one question at a time.
- **Keep a pill record.** Enter the schedule you confirmed from your own pack, log taken or skipped pills, and correct an entry. Android offers optional local reminders; the web app does not schedule background alerts.
- **Read at your own pace.** Browse and bookmark educational guides with links to their sources. Loom does not diagnose, predict ovulation, or recommend doses.
- **Make it yours.** Try an isolated sample journal and choose light or dark mode, reduced motion, or Discreet Home to hide sensitive details on the Today screen.

## Privacy and offline use

The app does not sync or upload journal entries. After the web app first loads online and finishes caching, its screens and bundled guides can reopen offline. External articles and Android update checks need a connection. Web and Android journals are separate, and browser or app data can be cleared; **export a JSON backup in Settings** before switching devices or clearing storage. Backups are not encrypted, so store them somewhere private. Settings lets you preview a backup before restoring it.

**AI follow-ups (web):** In Take a moment, Loom always replies on this device. After a one-time opt-in, OpenRouter can add a question for a broad everyday topic. Only a preset topic leaves the browser; OpenRouter may retain the fictional prompt generated for it. The browser never sends message text, journal entries, cycle data or health information to this endpoint. Turn it off any time in Settings. The free route has a shared daily limit; local replies always work.


## Run Loom locally

Requires **Node.js 22+**. The web build has no npm dependencies.

```sh
git clone --branch local-first https://github.com/CHAOTIC-RAY/Loom.git
cd Loom
npm run build
npm run serve
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Run `npm test` for model tests. See the [Android build and release guide](docs/ANDROID-RELEASE.md) for APK signing, previews, and how updates work.
