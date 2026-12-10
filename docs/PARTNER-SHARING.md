# Loom partner view

This first version is for Loom web. Settings → Partner sharing can publish a
check-in or accept a code. Android opens the Loom web entry point instead of
sending private journal data through the native bridge.

Publisher selects a mood, a support suggestion, or both, then presses Share.
The partner pastes the generated code and sees Today, Guides and Settings.
Updates are read-only and are not medical or mood predictions. No journals,
dates of periods, cycle stage, notes, memory, accounts, or history are uploaded.
A new check-in replaces the old one; an update is viewable up to 48 hours.
The pairing code expires in 14 days or when turned off. A screenshot or copy
already saved by a viewer cannot be recalled. A new device needs a fresh code
if the publisher's browser storage has been cleared.

The viewer code contains a randomly generated slot and a 256-bit AES-GCM key.
Only ciphertext and its nonce are stored server-side, plus an expiry and the
hash of a separate publisher credential. The viewer code is not placed in
URLs or sent to the server. The random slot is the lookup value; the browser
decrypts and strictly validates the response. Share the code privately.
Revocation removes the snapshot. Server alarms clear expired ciphertext.
Neither the partner workflow nor the updated AI preview sends check-ins to AI.

The Worker needs the `PartnerShare` Durable Object migration and the
`LOOM_PARTNER_RATE` Worker rate limiter from `wrangler.json`. Deploy through
the established Worker environment only after staging verification.
