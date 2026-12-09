# Loom Android builds and updates

## Every push builds a preview

The Android APK workflow runs on pushes to main and local-first, or by manual dispatch. On local-first it builds the exact triggering commit. The existing main branch is the separate legacy web app, so pushes to main build the maintained Android implementation from local-first. The run summary and APK-source.txt record both SHAs, including the actual Android source commit. If Android source is later moved to main, update the checkout step to use the triggering commit on both branches.

Download the Android Preview artifact from the Actions run. It contains an installable, debug-signed Loom-preview.apk, its SHA-256 checksum, and build provenance. The Preview has a separate Android application ID and journal. Its CI signing key is temporary and may change, so it does not replace the normal app and cannot be counted on to update an earlier Preview. Only test data belongs in previews. CI never publishes releases.

## Publish a real update

1. Increase the versionCode and versionName in android/AndroidManifest.xml, and keep package.json version in sync. Update versionCode monotonically; the Android package name must stay com.chaosstudio.loom.
2. Build from the intended local-first commit, verify the APK, and test the upgrade from the previous APK without uninstalling it. For tester devices already installed with the provided debug builds, the existing Loom signing key is required for a data-preserving upgrade. The default local build (npm run build:android) uses the existing Loom debug signing key and emits Loom-debug.apk. Keep that signing key private; never commit or attach it.
3. If using a privately managed stable signing key that matches the installed build, set LOOM_ANDROID_RELEASE_KEYSTORE (path), LOOM_ANDROID_KEYSTORE_PASSWORD, LOOM_ANDROID_KEY_ALIAS, and LOOM_ANDROID_KEY_PASSWORD in the trusted build environment. npm run build:android then emits a non-debuggable Loom.apk. Never use a different certificate for an existing distribution. Android rejects signature mismatches; do not uninstall a journal just to replace its key. If intentionally migrating to a different key, first make and verify a protected backup and explicitly plan the migration.
4. Manually publish a public, non-prerelease GitHub Release in CHAOTIC-RAY/Loom with tag vX.Y.Z matching versionName. Attach the verified APK with the exact name Loom.apk (rename the built file when using the existing tester-key build), optionally with its SHA-256 checksum. Actions artifacts and drafts do not qualify as updates. Do not relabel an unrelated or older APK as a newer version.

## How in-app checks work

Loom Settings offers manual checking, and opt-in automatic checks while opening or returning to Loom. Automatic requests are limited to once per six hours. Loom compares eligible stable release versions with the installed version; it never downloads or installs the APK in the background. A user tap opens the selected GitHub APK in the external browser; the user decides whether to download and install it through Android. Android enforces package ID, signing certificate and upgrade version. No journal, settings or notes are sent to GitHub; the request is a public release feed lookup. CI Preview deliberately does not offer checks for the normal app.
