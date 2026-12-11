# Optional AI access

Loom works locally without AI. Shared follow-ups (and checked guide assembly) require a verified Firebase Google account on `LOOM_SHARED_AI_EMAILS`, a private Worker secret containing one exact email per line. Configure this secret before deploying the authenticated Worker. Do not put addresses or credentials in source, release notes, the web bundle, or the APK. Older builds without the authenticated connection keep their local replies but no longer have access to the shared follow-up endpoint after this deployment.

The only data sent to Firebase for this gate is the Firebase ID token. The token is not forwarded to an AI provider. Loom checks that the token is for this project, verifies it through Google's Auth API, compares the verified linked Google email, and preserves the existing shared scope and quota checks. A personal Gemini or OpenRouter key instead lives only in the app's current session and is relayed to that provider on a fixed HTTPS endpoint. No key is stored in the app database, backups, or settings. The provider's own terms, limits, and charges apply.

Both paths use only allowlisted fictional reflection topics. They do not send names, email addresses, chat or journal text, health logs, or pill history. Personal keys do not enable unreviewed medical generation or shared guide assembly. Authentication, quota, or provider failures fall back to local replies.

Tests: run the Node suite and `node tests/loom-walkthrough-privacy-browser.mjs` and `node tests/loom-checkin-chat-browser.mjs`. Use synthetic Google results and mock keys; no production keys are needed for automated tests.
