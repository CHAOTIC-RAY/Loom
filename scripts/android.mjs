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
run(java('javac'),'--release','8','-d',unit,'android/src/LoomReleasePolicy.java','android/src/LoomWebAssets.java','android/src/LoomBoot.java',
 'android/src/LoomAiPreviewTransport.java','android/src/LoomNightMix.java','android/test/LoomNightMixTest.java','android/test/LoomReleasePolicyTest.java','android/test/LoomWebAssetsTest.java','android/test/LoomBootTest.java','android/test/LoomApkAssetsTest.java','android/test/LoomAiPreviewTransportTest.java');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomReleasePolicyTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomWebAssetsTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomBootTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomAiPreviewTransportTest');
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomNightMixTest');
for(const required of ['index.html','main.js','loom.css','knowledge-catalog.json']){
 const file=path.join('dist',required);
 if(!fs.existsSync(file)||!fs.statSync(file).size)throw Error('APK is missing its offline app asset: '+required);
}
fs.copyFileSync('app/assets/loom-192.png',path.join(res,'loom.png'));
fs.cpSync('dist',assets,{recursive:true});
const nightAssetDir=make('assets','night-sounds');
const nightAudio=stageNightSoundAssets(nightAssetDir);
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
   .replace('android:label="Loom"','android:label="Loom Preview"')
   .replaceAll('android:name=".','android:name="com.chaosstudio.loom.'):
   sourceManifest.replace('android:debuggable="true"','android:debuggable="false"');
 fs.writeFileSync(manifest,value);
}
const unsigned=path.join(w,'unsigned.apk'), aligned=path.join(w,'aligned.apk');
run(android('aapt2'),'compile','--dir',path.join(w,'res'),'-o',path.join(w,'res.zip'));
run(android('aapt2'),'link','--manifest',manifest,'-I',platform,'-o',unsigned,path.join(w,'res.zip'));
const sources=fs.readdirSync('android/src').filter(name=>name.endsWith('.java')).sort().map(name=>path.join('android','src',name));
run(java('javac'),'--release','8','-classpath',platform,'-d',compiled,...sources);
const j=path.join(w,'classes.jar');run(java('jar'),'cf',j,'-C',compiled,'.');
run(java('java'),'-cp',path.join(bt,'lib','d8.jar'),'com.android.tools.r8.D8','--min-api','26','--lib',platform,'--output',dex,j);
// Windows aapt2 -A can emit literal backslashes inside asset entry names.
// Add this tree with JDK jar instead; it writes portable '/' archive paths.
run(java('jar'),'uf',unsigned,'-C',w,'assets','-C',dex,'classes.dex');
run(android('zipalign'),'-f','4',unsigned,aligned);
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
run(android('zipalign'),'-c','4',apk);
run(java('java'),'-cp',unit,'com.chaosstudio.loom.LoomApkAssetsTest',apk,path.join(project,'dist'),nightAssetDir);
run(java('java'),'-jar',path.join(bt,'lib','apksigner.jar'),'verify','--verbose','--print-certs',apk);
run(android('aapt2'),'dump','badging',apk);console.log('APK: '+apk);
