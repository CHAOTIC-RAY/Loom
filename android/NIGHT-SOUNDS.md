# Night Sounds on Android

The user starts playback in the foreground, on the Night Sounds screen. Android receives
only selected sound IDs, per-layer volumes, and a timer choice. The frontend uses Web
Audio on the web. The same offline PCM rain recordings are used by the browser and
the APK. The other layers are rendered during APK assembly and streamed with the
recordings by one native stereo AudioTrack. No sound is downloaded or mixed in the
app's WebView.

The native player uses a non-exported mediaPlayback foreground service, Android
MediaSession controls, a partial wake lock during active playback, and audio focus.
The timer uses elapsed realtime, including screen-off time, and fades during its last
six seconds. Pause keeps the existing AudioTrack, queued frames, layer choices and
output route, but releases audio focus and its wake lock while silent. Play resumes
the same track when paused. If the sleep timer expires, or after five minutes paused,
Loom closes the playback session; pressing Play afterward starts the saved mix anew.
The foreground service ends on timer expiry, Stop, headphone disconnect,
or interruption from another app. It does not auto-resume interruptions and does not
start from boot. Force-stopping Loom or Android reclaiming the process stops the mix.

Android references: [Foreground service types](https://developer.android.com/develop/background-work/services/fgs/service-types),
[audio focus](https://developer.android.com/media/optimize/audio-focus),
[becoming noisy / output changes](https://developer.android.com/media/platform/output),
and [media session callbacks](https://developer.android.com/media/legacy/audio/mediasession).

## Device check for Android 26, 33, and 35+

- Assemble with the existing APK workflow. Start a rain + music mix with the device
  off Wi-Fi and mobile data. Change one slider and add/remove a layer.
- Leave Night Sounds via the app, use system Back, hit Home, then lock the phone for
  one minute. The sound and the Android media controls should remain active. Return
  via the media notification and verify the remaining timer and levels.
- Solo Window Rain and Canopy Rain for at least 35 seconds each, including a
  screen-off pass; check that the 30-second wrap has no pop, gap, or volume dip.
- Test pause and resume from Loom and the media controls. Verify that neither resets
  the mix or the timer; the sound resumes in the same part of its loop.
- Test Stop from Loom and from the media control. Verify no service survives after
  Stop. Inspect the service and session if needed with adb shell dumpsys activity
  services com.chaosstudio.loom and adb shell dumpsys media_session.
- Test an actual sleep timer through completion while locked. Unplug wired headphones
  or disconnect Bluetooth while playing. Also interrupt the mix with a call or music
  from another app; Loom must not resume on its own.
- Repeat with normal reminder notifications denied. System media notification
  visibility is controlled separately by Android.

The APK build verifies exact bytes of all staged clips. Native JVM and Node tests cover
the PCM gains, ramp and monotonic fade, offline assets, bridge payload and state.
Physical lockscreen/audio-focus behavior still needs a device or Android emulator.
