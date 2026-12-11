# Loom

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/loom-banner-still.webp">
  <img src="docs/media/loom-banner.gif" alt="Loom, a local-first cycle and wellness journal with an animated peony companion" width="960">
</picture>

Loom is a local-first cycle, pill, and wellness journal for adults. Track what matters to you without making an account. The peony companion helps you check in, and your entries stay on your device unless you choose to back them up or share supported information.

[Open Loom on the web](https://loom.chaoticstudio.workers.dev/) · [Download Android 0.1.57 (test build)](https://github.com/CHAOTIC-RAY/Loom/releases/tag/android-test-0.1.57) · [All releases](https://github.com/CHAOTIC-RAY/Loom/releases)

## A look inside

<p>
  <img src="docs/media/loom-today.webp" alt="Today with a swipeable weekly calendar and the animated peony mascot" width="240">
  <img src="docs/media/loom-check-in.webp" alt="A guided check-in with the Loom companion" width="240">
  <img src="docs/media/loom-insights.webp" alt="Dark-mode Insights with cycle history, pills, and recorded patterns" width="240">
</p>

_Screenshots show example records._

## What you can do

- **Today and Insights.** Swipe the calendar, log periods, and review cycle history and patterns. When Loom has enough eligible history, it can show an estimated ovulation day. It is not a confirmed result or a way to prevent pregnancy.
- **Journal and check-ins.** Record mood, energy, flow, symptoms, and notes. Loom can suggest a log from an everyday chat turn, but you review it before anything is saved. Check-ins count toward your Petals Streak.
- **Pill tracking.** Set up a pill pack from details you confirm, mark doses taken or skipped, and optionally set local reminders on Android. Loom does not recommend doses.
- **Guides and Tools.** Browse and bookmark sourced guides, try flower-paced breathing, mix Night Sounds with a sleep timer, or play quiet games.
- **Make it yours.** Replay the walkthrough, try Black Cherry dark mode, reduce motion, or use Discreet Home to hide sensitive details on Today.

## Accounts, AI, and backups

- **No login or AI required.** Tracking, the journal, local check-ins, and bundled guides work without either. The web app can reopen offline after its first successful load; external links and cloud features need internet access.
- **Optional AI.** Loom's core replies run on-device. Supported AI follow-ups use a preset fictional topic rather than raw chat, journal entries, or health records. A personal Gemini key is held in memory for the session and is for non-medical follow-ups only. Provider terms and charges may apply. Turn AI follow-ups off in Settings any time.
- **Optional backup.** Google sign-in is available for cloud backup; Loom encrypts the backup on your device before upload. A manual JSON export is separate and **is not encrypted**. Keep it somewhere private. Browser and Android data are separate unless you explicitly transfer or restore it.
- **Partner sharing.** An optional connection can share cycle and energy information. Mood logs and journal entries are not shared.

Loom is for tracking and general information, not diagnosis or medical advice.

## Run Loom locally

Requires **Node.js 22+**. No npm dependencies are needed for the web build.

```sh
git clone https://github.com/CHAOTIC-RAY/Loom.git
cd Loom
npm run build
npm run serve
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Run `npm test` for the automated suite. See the [Android build and release guide](docs/ANDROID-RELEASE.md) for signing and update channels.
