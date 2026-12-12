# Connected moments: staged first slice

Both connected partners must enable Memories. The ordinary gallery, mood and journal sharing rules do not change.

- Reply with photo sends through the existing encrypted photo flow; a separately encrypted association groups the two photos only when both are present locally. Never infer a pair by date. If the association cannot be sent, don't resend the successfully submitted photo.
- Open When stages the themed text-note interaction. The card reveals its message only when the recipient opens it; this is a UI seal, not a timer or time-lock. Opening is stored on the receiving device and does not produce a read receipt.
- The one-tap Thinking of you nudge has no free-text or presence payload, and the relay throttles repeated nudges. The Memories screen is the currently implemented entry point.
- Relay actions are restricted to the fixed encrypted partner photo endpoint. Inactive pairs, strangers and one-sided opt-ins cannot deliver moments. Items are separate from photo records, dissolve no later than 72 hours or the pair's expiry, and are purged on revoke or opt-out. Delivery ACK occurs after local commit and is never exposed to the sending person.
- This candidate does not deliver a native widget nudge button or a mascot delivery animation. It is not published. Pairing scenarios and the text/nudge flow can be tested without personal records.

Tests: connected-moment model, partner relay synthetic two-role tests, and a real Chrome synthetic Memories phone flow. No physical phone or push test.

## Sealed photo and doodle enclosures

- On the Open When composer, **Attach a photo** reuses Loom's photo, charcoal and sticker editor; **Draw a doodle** starts with blank paper. **Add to note** only makes a local draft. Only **Seal and send** can upload it. Both sender and recipient must have Memories enabled. Text-only notes still use the older protocol.
- The camera/editor exports only flattened baseline JPEG under 48 KiB and 640 px. Loom strips the standard canvas color profile and rejects EXIF, comments, thumbnails and unsupported formats. The original image and file metadata are not sent.
- With a fresh nonce and a distinct keys-and-context domain, Loom authenticates the visible theme separately from the encrypted detailed note and image. The recipient's device keeps only ciphertext and theme until it opens the envelope; the theme also binds a hash of the encrypted body so an altered body cannot be acknowledged without opening it. Only the open dialog creates the image URL. The photo or doodle never becomes a normal gallery item or widget photo, even after reveal. Opening is a local UI action, not a timer or cryptographic release rule against a recipient who already has their pair key.
- Four narrowly named enclosure operations use the existing authenticated partner relay and its bounds; text/gallery/clip paths are not widened. The encrypted image and note are one atomic envelope. Undelivered enclosures expire within 72 hours or the connection expiry, are purged at revoke/opt-out, and are removed from the relay after recipient-side durable ciphertext save, not on opening. Copies already delivered are not remotely erased. The feature uses no AI or image provider.
- Deploy the relay and compatible client together in future. Older apps can continue exchanging text-only notes but will not read enclosures. When merging related photo/clip branches, preserve all allowlists and caps in the Java/JS native relay and keep enclosure hints separate from widget media. No changes were deployed by this candidate.

For the synthetic Chrome flow, use `LOOM_TEST_SEALED_MEDIA=1` with `tests/loom-connected-moments-browser.mjs`. The fixture uses a local Chrome and in-memory relay; it does not contact production. Native unit tests cover the fixed relay allowlist and response-size envelope but do not replace a physical Android test.
