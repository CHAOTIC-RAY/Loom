# Flo reference review and Loom implementation

Reviewed all 16 supplied Flo screens (`references/flo/40.jpg` through `55.jpg`), including the seven repeated as chat attachments. Also inspected the original Loom home sketch, ran the portable preview with its original iframe/CSP, and opened the supplied Bloom character preview before porting the canvas motion.

| Reference | What Flo does well | What Loom does differently |
|---|---|---|
| 50, 52, 53: Today and symptom panel | Days, recorded flow, today ring and an obvious edit action give quick orientation. The contextual symptom sheet keeps you on Today. | Interactive week and month views; different cues for selected day, today and logged dates; inline status and history; one optional Loom check-in with dated corrections. No visual prediction mistaken for a record. |
| 43, 47, 49: summary, history, patterns and symptom checker | Progression from quick status to a deeper record. Scan-friendly rows and chronological history. | Actual durations and observation counts. Empty states are honest, not greyed-out example alerts or “ABNORMAL” labels. Symptom support offers reputable reading and a clinician handoff, not a diagnostic questionnaire. |
| 41, 45, 46, 48, 54: editorial shelves | Search and saved reading sit above illustrated, topic-first discovery. Titles are specific and approachable. | Cream, plum and botanical accents with original copy. Responsive grid instead of hidden sideways carousels, persisted bookmarks, reading sources and visible review status. Daily guides explain the trigger. |
| 40, 42, 44: guided assistant and Messages | One prompt at a time, short choices, previews, and permission before intimate topics. | On-device guides and explicit skip, without pretend live replies or pressure to keep chatting. A compact Messages entry from Today preserves the four requested tabs. |
| 51: Partner | Calm framing and showing what the other person is about to see. | Opt-in manual share with an exact preview. No automatic data sharing and no contacts access. Paired sync is a separate security project. |
| 55: goals | Scannable topic options with a way to skip. | Optional topic preferences in Settings change collection order only. No personal profiling or mandatory onboarding. |

## Design craft used

- [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill): mobile-first checks, labelled controls, focus visibility, touch-size targets and reduced-motion support.
- [Libraries.dev](https://github.com/Jakubantalik/Libraries.dev): calm depth and glow references. Loom retains the actual original renderer and implements the soft glow locally; no React/WebGL package was added for decoration.
- [NVIDIA MedTech skills catalog](https://github.com/NVIDIA-Medtech/medical-AI-skills): inspected the fit. Its imaging and validation pipeline tools are not a menstrual-health evidence source, and none was installed into Loom. The release uses attributed draft education and a separate clinical review gate.

## Still to build or review

Full non-community feature parity remains in scope; this is not a Flo replica or a clinical release. No Secret Chats or other community functionality is planned. The next work includes:
- A clinically reviewed symptom-assessment flow; fertility estimates, trying-to-conceive and pregnancy experiences; regional and age-specific safety decisions. No “safe days,” chance-of-pregnancy percentages, diagnosis labels or clinical thresholds from this build.
- Product- and region-specific pill leaflets/catalog, distinct active/placebo scheduling, plus versioned pharmacist-reviewed missed-pill rules. No rules without review.
- Secure paired Partner accounts and consent/revocation, optional encrypted backup/restore and app lock. There is only manual sharing today.
- A larger editorial library and media catalogue, reviewed Dhivehi copy, appropriate Thaana typography, and an RTL review. The current RTL switch is for layout checking only.
- Physical Android testing for first launch, screen reader, Android permission denial and notification delivery/cancellation, force-stop, keyboard insets and gesture navigation. Exact-alarm delivery is not promised.
