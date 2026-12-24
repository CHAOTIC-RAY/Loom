import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyNativeFirebase} from '../scripts/verify-native-firebase.mjs';
const resources=Buffer.from('google_app_id\0default_web_client_id\0google_api_key\0project_id','utf16le');
const dex=[Buffer.from('Lcom/chaosstudio/loom/LoomFirebaseBackup;'),Buffer.from('LoomBackupNative')];
test('official signing gate requires the native Firebase resources and class bridge',()=>{
 assert.equal(verifyNativeFirebase(resources,dex),true);
 assert.throws(()=>verifyNativeFirebase(Buffer.from('google_app_id'),dex),/resources/);
 assert.throws(()=>verifyNativeFirebase(resources,[dex[0]]),/bridge/);
 assert.throws(()=>verifyNativeFirebase(resources,[]),/bridge/);
});
test('stable workflow supplies native config, uses protected signing, and checks exact APK before artifact upload',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/android-release.yml',import.meta.url),'utf8');
 assert.match(workflow,/environment: loom-android-signing/);
 assert.match(workflow,/LOOM_FIREBASE_ANDROID_CONFIG_BASE64: \$\{\{ secrets\.LOOM_FIREBASE_ANDROID_CONFIG_BASE64 \}\}/);
 assert.match(workflow,/LOOM_FIREBASE_ANDROID_CONFIG="\$firebase" npm run build:android/);
 assert.match(workflow,/gradle-version: '8\.11\.1'/);
 assert.ok(workflow.indexOf('verify-native-firebase.mjs deliverables/Loom.apk')<workflow.indexOf('Stage this run'));
 assert.match(workflow,/trap 'rm -f -- "\$key" "\$firebase"' EXIT/);
});
