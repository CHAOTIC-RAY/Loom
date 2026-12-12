# Connected moments: staged first slice

Both connected partners must enable Memories. The ordinary gallery, mood and journal sharing rules do not change.

- Reply with photo sends through the existing encrypted photo flow; a separately encrypted association groups the two photos only when both are present locally. Never infer a pair by date. If the association cannot be sent, don't resend the successfully submitted photo.
- Open When stages the themed text-note interaction. The card reveals its message only when the recipient opens it; this is a UI seal, not a timer or time-lock. Opening is stored on the receiving device and does not produce a read receipt.
- The one-tap Thinking of you nudge has no free-text or presence payload, and the relay throttles repeated nudges. The Memories screen is the currently implemented entry point.
- Relay actions are restricted to the fixed encrypted partner photo endpoint. Inactive pairs, strangers and one-sided opt-ins cannot deliver moments. Items are separate from photo records, dissolve no later than 72 hours or the pair's expiry, and are purged on revoke or opt-out. Delivery ACK occurs after local commit and is never exposed to the sending person.
- This slice does not deliver sealed photo/doodle enclosures, a native widget nudge button, or a mascot delivery animation. It is not published. Pairing scenarios and the text/nudge flow can be tested without personal records.

Tests: connected-moment model, partner relay synthetic two-role tests, and a real Chrome synthetic Memories phone flow. No physical phone or push test.
