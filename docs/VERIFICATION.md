# Loom verification report

Build: 0.1.0 debug / web cache loom-b30b2c63c7356b6e · 9 December 2026

| Check | Result |
|---|---|
| Source kit and design | Read 16 Flo screens and home sketch. Opened both supplied previews in Chrome. Preserved the supplied Loom preview bytes, iframe, and CSP. |
| `npm test` | 4/4 passed: date parsing, local calendar arithmetic, cycle corrections, distinct recorded bleeding, schedule and pill deduplication, deterministic insight triggers. |
| `npm run build` | Passed; all web files emitted locally, no runtime CDN or API. |
| `npm run test:ui` | Passed in Chrome at 320, 390, and 1050 px. Used normal UI buttons to log and correct dates/mood, confirmed the mascot form and journal, verified prior-day pill corrections and undo, searched and bookmarked a guide, reopened offline, closed Chrome and restarted offline with the same records, then erased records and confirmed fresh state on reload. Checked guided Messages, Partner share preview, reduced motion, keyboard focus and accessible names. |
| Source links | All 10 distinct NHS URLs responded successfully. Tested the source link URL in the actual article view. |
| `npm run build:android` | Compiled with JDK 17 / Android SDK 35. APK aligned and verified for v2/v3 signatures by Google apksigner. Package com.chaosstudio.loom; min API 26, target 35. Packaged web files matched the production build. |
| Physical Android | ADB returned no connected device. Installation/first run, local storage after force-stop, permission denial, timing and cancellation of reminders, export picker, TalkBack and gesture-inset behavior are not tested on a phone. |
| Clinical | Draft educational wording with source links is not clinician-reviewed. No automated missed-pill advice, fertility estimates, safety scores or diagnosis. |
| Credentials and release | No account or credentials needed for local use. No public release, backend or Play submission. Release signing, optional backup and paired Partner access are not set up. |

The small-screen screenshot uses clearly synthetic records from the browser test; the app starts empty.

## 0.1.1 — Home sticker
Chrome passed the Home sticker dock, floating button check-in, restoration on return to top, navigation clearance, and reduced-motion checks at phone widths. Existing journal, pills, guides, partner preview, access and offline-restart checks also passed. Android runtime still needs a device.

## 0.1.2: guided check-in and Insights
Verified mascot and dock entry, one question at a time, sequential dates, single-answer edits without overwriting other fields, guided pack setup and pill logging, tappable Insights, separate Guides, and offline restart. Visually checked the enlarged outline-free mascot at 320 and 390 px. Android runtime still requires a device.

## 0.1.3: Insights calendar
Verified month navigation, Today, tap and keyboard date selection, saved bleeding/pill/check-in details, private note reveal, and opening the guided log for the date. Verified no horizontal overflow at 320 px; existing offline and storage tests passed. Android runtime still requires a device.

## 0.1.4: motion and mobile performance
Added botanical SVG icons, tab rail and page/popup motion. The four mascot images decreased from 1,480,352 to 263,002 bytes (82%). Vision and browser checks passed at 320/390/1050 px. Browser probes verified no hidden Home canvas draws. Reduced motion, logging and offline restart passed. Physical Android runtime still needs device review.

## 0.1.5: Home cycle label
Removed the character-form badge. The greeting shows a recorded period/cycle day or the user-confirmed pack day; no invented cycle phase. Browser regression passed at 320, 390, and 1050 px.

### 0.1.6 review follow-up
- Mobile Chrome at 320, 390, and 1050 CSS px: five-tab Settings, mascot clearance, check-in, and calendar selection. At 320 px the selected day clears the tab bar and announces the recorded status.
- Tested an offline backup round trip with synthetic periods, a pill pack and dose, a check-in note, and preferences. An invalid file did not permit replacement. Sample mode persisted across reload and exited back to the unchanged journal.
- Tested keyboard and reduced-motion flows, and checked APK build, target API, and debug signature. Android picker, keyboard/insets, Back, notification denial/suppression, and force-stop/reboot still need a physical device pass. No app-lock feature was added; the existing Android secure-screen behavior remains.

### 0.1.7 dashboard and appearance
- Chrome checks covered the 320 and 390 px phone layouts at device pixel ratio 3, and the integrated offline/browser suite covered 320, 390, and 1050 px. The bottom navigation does not clip the mascot or its separate contact shadow. Dark, light, and device appearance were checked across Settings, Today, Guides, Insights, and the check-in sheet.
- Theme, local backup, and the update consent UI were exercised with synthetic records. The Android update bridge was simulated in browser tests. Native release policy tests and the APK signature/identity checks run with the build. The real signed APK upgrade and notifications still need a physical Android device test.
