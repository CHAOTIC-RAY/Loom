import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const requiredResources=['google_app_id','default_web_client_id','google_api_key','project_id'];
const requiredDex=['Lcom/chaosstudio/loom/LoomFirebaseBackup;','LoomBackupNative'];
const contains=(buf,needle)=>Buffer.isBuffer(buf)&&(buf.includes(Buffer.from(needle,'utf8'))||buf.includes(Buffer.from(needle,'utf16le')));
export function verifyNativeFirebase(resources,dexFiles){
 if(!Buffer.isBuffer(resources)||!requiredResources.every(n=>contains(resources,n)))throw Error('APK lacks required native Firebase resources');
 if(!Array.isArray(dexFiles)||!requiredDex.every(n=>dexFiles.some(b=>contains(b,n))))throw Error('APK lacks the native Google backup bridge');
 return true;
}
const unzip=(args)=>execFileSync('unzip',args,{maxBuffer:100*1024*1024,stdio:['ignore','pipe','inherit']});
export function verifyApk(path){
 const apk=resolve(path),entries=unzip(['-Z1',apk]).toString().split('\n');
 const dex=entries.filter(n=>/^classes(?:[2-9]\d*)?\.dex$/.test(n));
 if(!dex.length)throw Error('APK lacks dex code');
 return verifyNativeFirebase(unzip(['-p',apk,'resources.arsc']),dex.map(n=>unzip(['-p',apk,n])));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{if(!process.argv[2])throw Error('Usage: verify-native-firebase.mjs <apk>');verifyApk(process.argv[2]);console.log('Verified native Firebase resources and Google backup bridge.');}catch(e){console.error(e.message);process.exitCode=1;}
}
