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
