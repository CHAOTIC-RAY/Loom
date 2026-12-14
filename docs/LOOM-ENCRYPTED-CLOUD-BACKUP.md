# Encrypted Google backup

Web Loom and Firebase-enabled Android support optional encrypted journal snapshots. This is not account-required Loom, live cross-device editing, background sync, or partner sharing.

## User flow and privacy

- In Settings → Journal & backups → Encrypted cloud backup, choose setup, then continue with a Google account. Connecting Google doesn't send any journal data.
- In Settings, choose which data to include when making or deliberately replacing a backup. New backups default to Mood and Cycle (period dates and flow). Energy, symptoms, journal notes, desire logs, pills and app settings are separate switches. Unchecked data is not uploaded; partner connections, memory photos and Petals are handled separately. Existing backups keep their original scope until explicitly replaced; an active automatic backup keeps its scope.
- Choose a separate passphrase with at least four randomly chosen words. Save or replace the cloud copy explicitly. Keep the passphrase somewhere safe; Google sign-in cannot recover it.
- To restore, use the same Google account and passphrase, decrypt on-device, review what is included, and explicitly confirm. A selective restore replaces only the categories included in the snapshot: fields outside those categories stay on the device, even for the same date. A legacy full-journal restore replaces the journal and settings. To restore selective snapshots, use an updated Loom client. Download your current local backup in Settings first if you want a fallback.
- There is one backup per Firebase UID. Signing out leaves both copies unchanged. Deleting the cloud backup is separate and must be confirmed. A device-local delete does not silently delete the cloud copy.
- Firebase receives the Google sign-in information and an encrypted snapshot with its format version, salt, nonce and save timestamp. No Analytics is initialized. Loom does not send the passphrase or any unencrypted journal data to Firebase. The snapshot can include health records, preferences and private notes; those cannot be read without the passphrase. Firebase operators can still see the account and backup metadata, including size and timestamp. This is not protection against malicious code on a device or on the Loom origin.
- Firestore uses a memory-only cache. Manual backup sign-in is session-only. When a user leaves automatic backups enabled on a trusted device, Loom remembers the matching Google session and a non-extractable key in device-local IndexedDB, not the passphrase. Android uses the native Google/Firebase bridge. Auto-upload stops after sign-out, opt-out, or journal replacement, and is paused in sample/discreet mode or when a different device changed the cloud copy. A closed app/browser does not save in the background.
- Cloud backup supports up to 720 KiB of UTF-8 journal JSON to stay within Firestore's document limit after encryption and encoding. Local JSON export/import remains available for larger journals. The ciphertext field is not indexed.

## Setup checklist (nothing deployed by this change)

1. Use a dedicated Firebase project or intentionally merge the narrow rule into your existing policy, keeping all unrelated collection rules intact. Enable Cloud Firestore, register a Web app and enable the Google sign-in provider. Auth must use the project's default `PROJECT_ID.firebaseapp.com` domain; add the real Loom web origin under Authentication → Authorized domains. Use separate staging and production Firebase projects.
2. Deploy the rules and index exemptions from this repo's `firebase/` directory **to the staging project first**: `firebase deploy --only firestore:rules,firestore:indexes --project PROJECT_ID`. The standalone rules deny all other access by default. Do not overwrite a shared project's rules or indexes with the standalone scaffold. No open read/allow-all rules.
3. Before adding public Web configuration in `app/loom-firebase-config.js`, update the app site's enforced Content Security Policy (HTML meta and any hosting header) with these additions to the existing directives: `script-src https://www.gstatic.com https://apis.google.com`; `connect-src https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://PROJECT_ID.firebaseapp.com`; `frame-src https://PROJECT_ID.firebaseapp.com`. Keep the original entries such as `'self'`. If the browser response enforces a strict `Cross-Origin-Opener-Policy: same-origin`, switch only the web app page to `same-origin-allow-popups` for Firebase's popup; confirm in staging that popup postMessage works. Do not loosen unrelated headers or add wildcards. Check browser CSP reports in staging with the chosen Firebase auth domain before shipping.
4. Paste only the public Web SDK `apiKey`, `appId`, `projectId` and `authDomain` into the config file. Do not add OAuth client secrets, private service account credentials, admin keys, or recovery passphrases to the repo. The off-by-default Web config is not a security boundary; the Firestore rules are.
5. In staging with synthetic records, verify: signed-out access denied; account A cannot read/write/delete account B; collection enumeration denied; invalid fields and oversize rejected; encrypted save → reload → wrong passphrase → correct passphrase → preview → cancel → confirm; one account can delete only its cloud backup; local-only and partner mode still work with Firebase domains blocked. Test concurrent change protection by using two tabs and opening the save form in each; the later writer must refresh after the first succeeds. Verify Chrome, Safari/mobile browsers, popup allowed/blocked and offline behavior before production.

## Integration and tests

`createCloudBackupSettings({ getJournal, restoreJournal, saveLocalBackup })` returns a DOM section for the ordinary Settings route. Pass the current local store reader (not a stale copy), the existing validated restore/update handler, and optionally the local backup export action. Do not mount the owner journal controls in sample or partner mode. Enable trusted-device backups only after a verified manual save or after decrypting and confirming the existing cloud copy matches the local journal. It does not require an app entry change beyond the Settings integration. Include `node --test tests/cloud-backup.test.mjs` in CI. Those tests exercise Node Web Crypto locally, not a live Firebase project.

The v1 envelope uses browser Web Crypto AES-256-GCM, a fresh 96-bit nonce and 128-bit salt per write, and PBKDF2 HMAC-SHA-256 with 600,000 iterations. Authentication binds the envelope to the Firebase project, UID, and format. The browser validates decrypted journal data with the same parser as a local Loom JSON restore. An optional authenticated payload wrapper records the selected categories inside the ciphertext; the outer envelope and Firestore rules are unchanged. Firestore rules restrict operations to the owner, deny listing, and enforce the envelope field names and sizes; they do not prove ciphertext contents are encrypted.

References: [Firebase Web SDK](https://firebase.google.com/docs/web/alt-setup), [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin), [Auth persistence](https://firebase.google.com/docs/auth/web/auth-state-persistence), [Firestore caching](https://firebase.google.com/docs/firestore/manage-data/enable-offline), [Firestore owner rules](https://firebase.google.com/docs/firestore/security/rules-conditions), [Web Crypto AES-GCM](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams).

### Optional connection-only backup

The Partner Sharing screen has separate, collapsed controls for a sharing
connection and a received connection. Real paired Settings can also expose the
received-connection control. Preview mode never exposes either control. Each
role saves one separate, explicitly encrypted envelope; neither journal,
questionnaire, preview, received update nor cached profile is used as input.
File exports retain their original data shape and never include connection keys.

Connection documents live at `loomCloudBackups/{uid}/loomCloudBackups/{role}`,
where the only allowed roles are `publisher` and `reader`. The existing index
exemptions apply to the same collection group. The Firebase UID, project and
role are bound to the authenticated ciphertext; a connection envelope cannot
be substituted for a tracker journal or moved into the other role.

Restore verifies the active connection through the existing relay, doesn't
replace a different local connection, and never posts a mood or suggestion.
Restored publisher credentials use resume-only publishing, so a missing or
revoked/expired slot will not be re-created by the restored client. This does
not extend the slot's normal lifetime. Deploy and verify the relay check and
Firestore rules before publishing the web UI. A backup does not create or
extend a sharing relationship.
