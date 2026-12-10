# Loom Android builds and updates

## Every branch push builds an isolated preview

The **Android APK** workflow still runs on pushes to main and local-first, or by manual dispatch. On local-first it builds the exact triggering commit. Main is the legacy web app, so main pushes build the maintained Android source from local-first and record the actual Android commit.

The preview's Android ID is com.chaosstudio.loom.preview. It has its own journal and a temporary CI signer. It cannot update the installed Loom app or show up as a GitHub Release. The official package is com.chaosstudio.loom, with the existing compatible signer.

## A deliberate version tag prepares a signed release

1. Keep the protected local-first branch authoritative for Android. Configure GitHub tag rules to restrict creation of stable v* tags to release maintainers and prevent updates/deletion. The Android Release workflow does not run for branch pushes or pull requests. Its tag must point to the exact checked-out commit on local-first.
2. Configure **Settings → Environments**: create **loom-android-signing** and **loom-android-release** and allow only release tags. Set required reviewers (and disable bypass where practical). The signing environment expects LOOM_ANDROID_RELEASE_KEYSTORE_BASE64, LOOM_ANDROID_KEYSTORE_PASSWORD, LOOM_ANDROID_KEY_ALIAS, and LOOM_ANDROID_KEY_PASSWORD. Configure them privately if not already available; do not paste any secret into chat, a repository file, or a run log. Only use the existing distributed signing identity. An empty or different key cannot publish. The published certificate fingerprint pinned in scripts/android-release.mjs is not secret.
3. Bump versionName and versionCode in android/AndroidManifest.xml and align package.json. Android's versionCode must increase. Commit and push reviewed code to local-first first. Push a new vX.Y.Z tag on that exact reviewed commit. Do not force-move a release tag; if the source is wrong, use a new version. To keep a manual fallback possible, do not set a stable tag until the source passes review.
4. The sign job runs tests and produces a non-debuggable APK with the expected package, version and certificate. The release job gets only the verified APK, its checksum, and source provenance; it has no signing material. It stages a draft with Loom.apk, Loom.apk.sha256 and Loom-source.json, and verifies the exact remote digests before the draft can become public. It never overwrites conflicting assets or takes over unrelated releases. If a partially uploaded draft has different bytes (for example, because a rebuild is not reproducible), investigate and use the original verified artifact or choose a new version rather than replacing a public APK.
5. **Draft is the default.** Download that exact artifact from the Actions run or draft, verify the checksum, and install over the previous Loom version on Android without uninstalling; check startup, existing journal data, and the feature being released. After approval, publish the draft as a stable release and mark it Latest. For routine automatic promotion only after the team has adopted the protected approval gate, set LOOM_ANDROID_PUBLISH=true in the **loom-android-release** environment. A reviewer should inspect and test that run's exact signed artifact before approving the release job. A stable public Latest release enables the existing optional in-app update notice; a draft or preview does not.

### Initial 0.1.22 upgrade

The previous public Latest is v0.1.8; the intervening previews or privately delivered APKs did not update GitHub Releases. The privately delivered 0.1.22 tester APK uses the installed signer, original package/storage origin, and same adaptive journal + startup repair source, but has not been tested on a real Android device. Do not mark it stable until an upgrade smoke test passes. First stable release should come from the version-tag workflow's signed draft and be tested as built; a manually staged tester APK is a separate artifact and must not be silently swapped for another under the same version.

For signed builds outside the workflow, see the LOOM_ANDROID_RELEASE_KEYSTORE path and the other signing variables in scripts/android.mjs. A local default build uses the existing tester key and outputs Loom-debug.apk; never commit or share the key.

## How in-app checks work

Loom Settings has a manual check and an optional automatic check when opening or returning to Loom, at most once every six hours. It compares the official stable release with the installed version. A user tap opens the official GitHub APK in the external browser; Android enforces package, signature, and version when the user chooses to install. No private journal data is sent to GitHub.

References: [GitHub release asset digests and upload behavior](https://docs.github.com/en/rest/releases/assets), [protected environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments), [GitHub CLI release creation](https://cli.github.com/manual/gh_release_create).
