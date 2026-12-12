# Quiet nudge from a Memories widget

The widget’s wave icon opens a foreground **Thinking of you** sheet in Loom. It does not send a nudge directly or in the background. A separate tap or keyboard activation of **Send nudge** on a ready, currently linked Memories connection sends it through the existing encrypted partner relay. Cancel, Back, offline/reconnect, and a changed link never send. A given sheet reuses the same request ID for manual retries only.

The recipient sees a small Pia or Ember wave when viewing a recent incoming nudge in Memories. The wave plays once per mounted view and is disabled by either device or app reduced-motion settings. This adds no push notification, read receipt, streak, requirement to reply, photo access, or public identifier.

## Integration with the camera widget

Integrate the native composition shortcut after the camera widget commit and merge the connected-moments renderer. The camera checkout already forwards the literal destination `nudge` via `loomOpenPartnerMemories(destination)`. In the merged `mountPartnerMemories`, set the role and displayed-nudge tracking from this patch, retain `openNudge()`, then handle `target==='nudge'` before the existing camera/latest cases in `openFromWidget(target)`. Let the existing post-reload invocation consume the initial widget destination once. Do not queue the intent for a subsequent reconnect, and do not invoke `moments.send` from any widget/deep-link handler.

