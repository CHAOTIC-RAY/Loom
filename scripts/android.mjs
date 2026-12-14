import {stageNightSoundAssets} from './stage-night-sound-assets.mjs';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const project=fileURLToPath(new URL('../',import.meta.url));process.chdir(project);
const windows=process.platform==='win32',ext=windows?'.exe':'', kit=path.join(os.homedir(),'Loom Android SDK');
const firstFolder=dir=>{try{return fs.readdirSync(dir,{withFileTypes:true}).find(x=>x.isDirectory())?.name||''}catch{return ''}};
const environmentJava=process.env.JAVA_HOME?.replace(/^\u0022|\u0022$/g,'');
const installedJava=environmentJava&&fs.existsSync(path.join(environmentJava,'bin','javac'+ext))?environmentJava:null;
const jdk=process.env.LOOM_JAVA_HOME||installedJava||path.join(kit,'jdk',firstFolder(path.join(kit,'jdk')));
const sdk=process.env.ANDROID_SDK_ROOT||process.env.ANDROID_HOME||kit;
const platform=path.join(sdk,'platforms','android-35','android.jar');
const standard=path.join(sdk,'build-tools','35.0.0');
const bt=fs.existsSync(standard)?standard:path.join(sdk,'build-tools','android-15');
const java=tool=>path.join(jdk,'bin',tool+ext), android=tool=>path.join(bt,tool+ext);
for(const f of [platform,java('javac'),android('aapt2'),path.join(bt,'lib','d8.jar'),path.join(bt,'lib','apksigner.jar')])if(!fs.existsSync(f))throw Error('Missing Android dependency: '+f+'. Set LOOM_JAVA_HOME and ANDROID_SDK_ROOT.');
const run=(exe,...args)=>{const r=spawnSync(exe,args,{stdio:'inherit'});if(r.status!==0)throw Error(exe+' failed: '+(r.error?.message||r.status))};
run(process.execPath,'scripts/build.mjs');
const base=path.join(project,'android','build');fs.mkdirSync(base,{recursive:true});
const w=fs.mkdtempSync(path.join(base,'debug-'));
const make=(...p)=>{const q=path.join(w,...p);fs.mkdirSync(q,{recursive:true});return q};
const compiled=make('classes'),dex=make('dex'),res=make('res','drawable'), assets=make('assets','web');
const unit=make('unit');
run(java('javac'),'-encoding','UTF-8','--release','8','-d',unit,'android/src/LoomReleasePolicy.java','android/src/LoomWebAssets.java','android/src/LoomBoot.java',
 'android/src/LoomAiPreviewTransport.java','android/src/LoomPartnerTransport.java','android/test/LoomPartnerTransportTest.java','android/src/LoomHomeWidgetPolicy.java','android/test/LoomHomeWidgetPolicyTest.java','android/src/LoomNightMix.java','android/test/LoomNightMixTest.java','android/test/LoomReleasePolicyTest.java','android/test/LoomWebAssetsTest.java','android/test/LoomBootTest.java','android/test/LoomApkAssetsTest.java','android/test/LoomAiPreviewTransportTest.java','android/src/LoomFoodSearchTransport.java','android/test/LoomFoodSearchTransportTest.java','android/src/LoomInviteMapTransport.java','android/test/LoomInviteMapTransportTest.java','android/src/DailyInsightSchedule.java','android/test/DailyInsightScheduleTest.java','android/src/LogReminderSchedule.java','android/test/LogReminderScheduleTest.java','android/src/LoomMemoryCameraPolicy.java','android/test/LoomMemoryCameraPolicyTest.java','android/src/LoomGoogleCalendarPolicy.java','android/test/LoomGoogleCalendarPolicyTest.java');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomReleasePolicyTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomWebAssetsTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomBootTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomAiPreviewTransportTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomPartnerTransportTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomHomeWidgetPolicyTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomFoodSearchTransportTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomInviteMapTransportTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.DailyInsightScheduleTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LogReminderScheduleTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomMemoryCameraPolicyTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomGoogleCalendarPolicyTest');
for(const required of ['index.html','main.js','loom.css','knowledge-catalog.json']){
 const file=path.join('dist',required);
 if(!fs.existsSync(file)||!fs.statSync(file).size)throw Error('APK is missing its offline app asset: '+required);
}
fs.cpSync('android/res',path.join(w,'res'),{recursive:true});
fs.copyFileSync('app/assets/loom-192.png',path.join(res,'loom.png'));
fs.cpSync('dist',assets,{recursive:true});
const nightAssetDir=make('assets','night-sounds');
const nightAudio=stageNightSoundAssets(nightAssetDir);
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomNightMixTest',nightAssetDir);
console.log('Offline Night Sounds: '+nightAudio.count+' layers, '+nightAudio.bytes+' PCM bytes');
const preview=process.env.LOOM_CI_PREVIEW==='1', releaseStore=process.env.LOOM_ANDROID_RELEASE_KEYSTORE;
if(preview&&releaseStore)throw Error('A CI Preview must not use the release signing key.');
if(releaseStore){
 for(const field of ['LOOM_ANDROID_KEYSTORE_PASSWORD','LOOM_ANDROID_KEY_ALIAS','LOOM_ANDROID_KEY_PASSWORD']){
  if(!process.env[field])throw Error('Missing '+field+' for release APK signing.');
 }
 if(!fs.existsSync(releaseStore))throw Error('Configured release keystore does not exist.');
}
const sourceManifest=fs.readFileSync('android/AndroidManifest.xml','utf8');
const nativePlaybackService=sourceManifest.match(/<service[^>]*LoomNightSoundsService[^>]*>/)?.[0]||'';
if(!nativePlaybackService.includes('android:foregroundServiceType="mediaPlayback"')||
 !nativePlaybackService.includes('android:exported="false"')||
 !['FOREGROUND_SERVICE','FOREGROUND_SERVICE_MEDIA_PLAYBACK','WAKE_LOCK'].every(name=>sourceManifest.includes('android.permission.'+name+'"')))
 throw Error('Android manifest must register the private Night Sounds foreground playback service and permissions.');

let manifest=path.join(project,'android','AndroidManifest.xml');
if(preview||releaseStore){
 manifest=path.join(w,'AndroidManifest.xml');
 const value=preview?sourceManifest.replace('package="com.chaosstudio.loom"','package="com.chaosstudio.loom.preview"')
   .replace('android:authorities="com.chaosstudio.loom.updates"','android:authorities="com.chaosstudio.loom.preview.updates"')
   .replace('android:authorities="com.chaosstudio.loom.foodscan"','android:authorities="com.chaosstudio.loom.preview.foodscan"')
   .replace('android:label="Loom"','android:label="Loom Preview"')
   .replaceAll('android:name=".','android:name="com.chaosstudio.loom.'):
   sourceManifest.replace('android:debuggable="true"','android:debuggable="false"');
 fs.writeFileSync(manifest,value);
}
const unsigned=path.join(w,'unsigned.apk'), aligned=path.join(w,'aligned.apk');
const firebaseConfig=process.env.LOOM_FIREBASE_ANDROID_CONFIG;
if(firebaseConfig){
 const applicationId=preview?'com.chaosstudio.loom.preview':'com.chaosstudio.loom';
 const gradle=process.env.LOOM_GRADLE||'gradle';
 let config;try{config=JSON.parse(fs.readFileSync(firebaseConfig,'utf8'));}catch{throw Error('Could not read the public Firebase Android config.');}
 const firebaseApp=config?.client?.find?.(c=>c?.client_info?.android_client_info?.package_name===applicationId);
 const projectId=config?.project_info?.project_id;
 if(!firebaseApp||!firebaseApp?.oauth_client?.some?.(c=>c.client_type===3&&typeof c.client_id==='string')||
  !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/u.test(projectId||''))
  throw Error('Firebase config is missing a matching Android app or Android Google Sign-In setup.');
 const {loomFirebaseConfig}=await import('../app/loom-firebase-config.js');
 if(loomFirebaseConfig?.projectId&&loomFirebaseConfig.projectId!==projectId)
  throw Error('Android and web must use the same Firebase backup project.');
 const stage=make('firebase-sdk');
 const layout=make('firebase-sdk','src','main');
 const javaSrc=make('firebase-sdk','src','main','java');
 fs.cpSync('android/src',javaSrc,{recursive:true});fs.cpSync('android/firebase/src',javaSrc,{recursive:true});
 for(const name of ['settings.gradle','build.gradle','gradle.properties'])
  fs.copyFileSync(path.join('android','firebase',name),path.join(stage,name));
 fs.copyFileSync(firebaseConfig,path.join(stage,'google-services.json'));
 fs.cpSync(path.join(w,'assets'),path.join(layout,'assets'),{recursive:true});
 fs.cpSync(path.join(w,'res'),path.join(layout,'res'),{recursive:true});
 const manifestXml=fs.readFileSync(manifest,'utf8');
 const code=manifestXml.match(/android:versionCode="([0-9]+)"/)?.[1];
 const version=manifestXml.match(/android:versionName="([0-9.]+)"/)?.[1];
 if(!code||!version)throw Error('Could not determine the Firebase build version.');
 fs.writeFileSync(path.join(layout,'AndroidManifest.xml'),manifestXml
  .replace(/ package="[^"]+"/,'').replace(/ android:(?:versionName|versionCode)="[^"]*"/g,'')
  .replace(/<uses-sdk [^>]+\/>/,'').replace(/ android:debuggable="[^"]*"/,'')
  .replaceAll('android:name=".','android:name="com.chaosstudio.loom.'));
 try {
  const gradleArgs=['--project-dir',stage,'--no-daemon','assembleRelease', '-PloomApplicationId='+applicationId,'-PloomVersionCode='+code,'-PloomVersionName='+version];
  if(process.env.LOOM_GRADLE_HOME){
   const lib=path.join(process.env.LOOM_GRADLE_HOME,'lib');
   const launcher=fs.readdirSync(lib).find(n=>/^gradle-gradle-cli-main-[0-9.]+\.jar$/u.test(n));
   if(!launcher)throw Error('Could not locate the Gradle Java launcher');
   // Optional single-process Gradle for Windows runners without daemon loopback.
   const inProcess=process.env.LOOM_GRADLE_IN_PROCESS==='1';
   const jvm=inProcess?['-Xmx2048m','-Dfile.encoding=UTF-8','-Dorg.gradle.internal.instrumentation.agent=false']:[];
   const options=inProcess?['-Dorg.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8']:[];
   run(java('java'),...jvm,'-Dorg.gradle.appname=gradle','-classpath',path.join(lib,launcher),'org.gradle.launcher.GradleMain',...options,...gradleArgs);
  }else run(gradle,...gradleArgs);
  const unsignedSdk=path.join(stage,'build','outputs','apk','release','loom-firebase-release-unsigned.apk');
  fs.copyFileSync(unsignedSdk,unsigned);
 } finally {
  // Config contains no OAuth client secret; keep it outside artifacts and never print its contents.
  fs.rmSync(path.join(stage,'google-services.json'),{force:true});
 }
}else{
 run(android('aapt2'),'compile','--dir',path.join(w,'res'),'-o',path.join(w,'res.zip'));
 run(android('aapt2'),'link','--manifest',manifest,'-I',platform,'-o',unsigned,path.join(w,'res.zip'));
 const sources=fs.readdirSync('android/src').filter(name=>name.endsWith('.java')).sort().map(name=>path.join('android','src',name));
 run(java('javac'),'-encoding','UTF-8','--release','8','-classpath',platform,'-d',compiled,...sources);
 const j=path.join(w,'classes.jar');run(java('jar'),'cf',j,'-C',compiled,'.');
 run(java('java'),'-cp',path.join(bt,'lib','d8.jar'),'com.android.tools.r8.D8','--min-api','26','--lib',platform,'--output',dex,j);
 // Windows aapt2 -A can emit literal backslashes inside asset entry names.
 // Add this tree with JDK jar instead; it writes portable '/' archive paths.
 run(java('jar'),'uf',unsigned,'-C',w,'assets','-C',dex,'classes.dex');
}
run(android('zipalign'),'-f','-P','16','4',unsigned,aligned);
fs.mkdirSync('deliverables',{recursive:true});
const apk=path.join(project,'deliverables',releaseStore?'Loom.apk':preview?'Loom-preview.apk':'Loom-debug.apk');
let args;
if(releaseStore){
 args=['--ks',releaseStore,'--ks-pass','env:LOOM_ANDROID_KEYSTORE_PASSWORD','--key-pass','env:LOOM_ANDROID_KEY_PASSWORD','--ks-key-alias',process.env.LOOM_ANDROID_KEY_ALIAS];
}else{
 const keys=path.join(os.homedir(),'.android');fs.mkdirSync(keys,{recursive:true});
 const store=path.join(keys,preview?'loom-preview.keystore':'loom-debug.keystore');
 if(!fs.existsSync(store))run(java('keytool'),'-genkeypair','-keystore',store,'-storepass','android','-keypass','android','-alias','androiddebugkey','-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=Android Debug,O=Android,C=US');
 args=['--ks',store,'--ks-pass','pass:android','--key-pass','pass:android','--ks-key-alias','androiddebugkey'];
}
run(java('java'),'-jar',path.join(bt,'lib','apksigner.jar'),'sign',...args,'--out',apk,aligned);
run(android('zipalign'),'-c','-P','16','4',apk);
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomApkAssetsTest',apk,path.join(project,'dist'),nightAssetDir,...(firebaseConfig?['firebase']:[]));
run(java('java'),'-jar',path.join(bt,'lib','apksigner.jar'),'verify','--verbose','--print-certs',apk);
run(android('aapt2'),'dump','badging',apk);console.log('APK: '+apk);
