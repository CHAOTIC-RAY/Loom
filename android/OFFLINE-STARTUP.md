# Android offline-start smoke test

Loom opens https://loom.local/index.html and its WebView supplies the index
and subresources directly from the signed APK. The intercepted request never
falls through to a network fetch. Keep this origin across updates: WebView
stores the local journal in origin-scoped IndexedDB. Do not clear app data,
uninstall, or change the WebView data directory to diagnose a loading error.
If the opening screen fails, record the numeric HTTP or WebView error shown
by Retry without changing the journal.

Use a direct HTTPS entry request. Android's inline HTML loading path can
present a data: navigation to the asset interceptor; the local allowlist
correctly denies such requests with 403. Changing a data: document's base
URL is not equivalent to navigating directly to the bundled HTTPS entry.

On an Android emulator or spare test phone:
1. Install the previous same-signed Loom APK. Record a test journal note.
2. Install the new APK over it with adb install -r, rather than uninstalling.
3. Turn off internet access, force-stop Loom, and restart it from the launcher.
   Check Home renders, the test note remains, and a second test note can be
   saved and reopened. Check that locally bundled guides open in airplane mode.
4. With internet access restored, load a guide and tap its source link. It
   should open in the system browser, never inside Loom's WebView.
5. Verify Ask Loom still works locally on Android. The HTTPS browser pilot and
   requests to /api/ are not allowed by the native offline asset responder.
6. Repeat the first launch with a fresh emulator install to cover onboarding.

The Android build runs LoomWebAssetsTest for secure-origin routing, module
and catalog MIME types, remote-host rejection, and path validation. These
checks and APK signature verification do not substitute for launching the
app on an actual Android WebView provider.

## Android 0.1.23 installed-package transport

The 0.1.22 Windows build used AAPT2's asset-directory option, which generated raw ZIP entry names such as assets/web\index.html. Android looks up assets/web/index.html instead; the Activity reported a missing bundle before WebView started. Python zipfile on Windows normalized the malformed paths, so the old packaging audit missed the bug. The builder now inserts the asset tree with JDK jar, which emits canonical slash separators, and checks raw names in the final signed APK. The app keeps normal Android AssetManager for startup and WebView responses. The original origin, WebView settings and local data stores are unchanged.

If Android cannot open the bundle, the start screen identifies L01 (index) or L02 (JavaScript), then the reason: A0 empty entry, A1 missing entry, A2 framework I/O, A3 framework access denied or unavailable. The codes contain no paths, package data or journal details. Retry reopens the files from scratch.

The builder validates raw filenames and compares every bundled byte with the web build in the final signed APK. Device smoke: in airplane mode install over an existing signed Loom with an IndexedDB note, launch to Today, reopen the saved note, and confirm app screens work. Do not uninstall or clear data.

## Android 0.1.24 supervised local startup

Loom first navigates directly to the same canonical HTTPS URL with its existing allowlisted AssetManager responder. If that navigation fails or the app never becomes ready, it retries once in a fresh WebView using Android's loadDataWithBaseURL with the read-only APK HTML and the same base and history URL. The app does not open a browser for this private hostname. Only the exact native-created main-frame payload is eligible; all other requests use the original deny-by-default filter. Android TLS errors are cancelled and reported, never bypassed. Completion checks the actual WebView security origin, canonical base URI, and successful app UI mount. A stalled or failed retry shows a native diagnostic code instead of the generic WebView document.

There is no change to file permissions, origin, IndexedDB, the WebView storage profile, service-worker configuration or app data. The retry destroys only the failed view, not its storage. Try a same-signer install over the current app and test offline. If startup still fails, report the Android screen code printed beside the Retry button.

## Android 0.1.25 screenshot preference

Screenshots are allowed from the opening screen onward by default. An explicit opt-out persists across upgrades; the native error panel remains capturable without revealing journal content. Recents snapshots stay disabled on Android 13 and later. Test screenshots on a fresh install, on upgrade with no prior selection, after opting out and relaunching, on the native startup error panel, and after retrying with the opt-out still set.
