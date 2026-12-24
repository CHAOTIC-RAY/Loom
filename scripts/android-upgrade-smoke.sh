#!/usr/bin/env bash
# Disposable GitHub Actions emulator only. No user accounts or actual journal data.
set -euo pipefail
serial="emulator-${EMULATOR_PORT:-5554}"
pkg=com.chaosstudio.loom
baseline_version="${LOOM_BASELINE_VERSION:?Specify the pinned baseline version}"
[[ "$baseline_version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
adb_cmd(){ timeout 45 adb -s "$serial" "$@"; }
emulator_shell(){ adb_cmd shell "$@" | tr -d '\r'; }
test "$(emulator_shell getprop sys.boot_completed)" = 1
test "$(emulator_shell getprop ro.build.version.sdk)" = 34
adb_cmd install baseline.apk | grep -Fx Success
baseline_dump="$(emulator_shell dumpsys package "$pkg")"
test "$(grep -m1 -E '^[[:space:]]*versionName=' <<<"$baseline_dump" | sed 's/^[[:space:]]*versionName=//')" = "$baseline_version"
adb_cmd shell am start -W -n "$pkg/.Main" | grep -F 'Status: ok'
sleep 8
emulator_shell pidof "$pkg" | grep -E '^[0-9]+'
before="$(grep -m1 -E 'firstInstallTime=' <<<"$baseline_dump" | sed 's/^[[:space:]]*//')"
test -n "$before"
# The google_apis image supports adb root. Use a synthetic file, not an actual
# journal or credential, to test that the app's private directory survives.
adb_cmd root
adb_cmd wait-for-device
app_path="/data/user/0/$pkg"
uid="$(emulator_shell stat -c %u "$app_path")"
test "$uid" -ge 10000
adb_cmd shell "printf '%s' loom-upgrade-smoke > '$app_path/loom-upgrade-marker' && chown '$uid:$uid' '$app_path/loom-upgrade-marker' && chmod 600 '$app_path/loom-upgrade-marker'"
adb_cmd shell am force-stop "$pkg"
# This is the exact artifact produced by signed-apk, not another rebuilt APK.
adb_cmd install -r release-files/Loom.apk | grep -Fx Success
candidate_dump="$(emulator_shell dumpsys package "$pkg")"
after="$(grep -m1 -E 'firstInstallTime=' <<<"$candidate_dump" | sed 's/^[[:space:]]*//')"
test "$before" = "$after"
test "$(emulator_shell stat -c %u "$app_path")" = "$uid"
test "$(emulator_shell cat "$app_path/loom-upgrade-marker")" = loom-upgrade-smoke
version="$(node -p "require('./package.json').version")"
grep -F "versionName=$version" <<<"$candidate_dump"
adb_cmd shell am start -W -n "$pkg/.Main" | grep -F 'Status: ok'
sleep 10
emulator_shell pidof "$pkg" | grep -E '^[0-9]+'
emulator_shell dumpsys activity activities | grep -E '(topResumedActivity|mResumedActivity).*com.chaosstudio.loom'
printf '%s\n' "Android 14 exact signed release upgraded compatible $baseline_version in place; install timestamp, app UID and a synthetic private-storage marker survived. Candidate launched. Real Google-account authentication and journal UI remain device checks." >> "$GITHUB_STEP_SUMMARY"
