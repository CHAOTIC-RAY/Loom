import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const repository='CHAOTIC-RAY/Loom', appId='com.chaosstudio.loom';
// Public signing certificate fingerprint of existing distributed Loom APKs, not a secret.
export const signer='6dfcb89bd0355e63698b38927734c88690885d80150432f922bb5196f2eda002';
export const files=['Loom-source.json','Loom.apk.sha256','Loom.apk'];
const sha=buffer=>createHash('sha256').update(buffer).digest('hex');
const same=(actual,expected,label)=>{if(actual!==expected)throw Error(label+' mismatch');};
const git=(...args)=>run('git',...args).trim();
function run(command,...args){
  return execFileSync(command,args,{encoding:'utf8',maxBuffer:8*1024*1024,
    stdio:['ignore','pipe','inherit']});
}
export function parts(tag){
  if(typeof tag!=='string'||tag!==tag.trim()||!/^v(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)$/.test(tag))
    throw Error('A canonical stable vX.Y.Z tag is required');
  const version=tag.slice(1).split('.').map(Number);
  if(!version.every(Number.isSafeInteger))throw Error('Version component out of range');
  return version;
}
export function compare(a,b){
  const aa=parts(a), bb=parts(b);
  for(let i=0;i<aa.length;i++)if(aa[i]!==bb[i])return aa[i]>bb[i]?1:-1;
  return 0;
}
export function sourceVersion(tag,manifest,config){
  parts(tag);
  const pick=(name)=>manifest.match(new RegExp('\\b'+name+'="([^"]+)"'))?.[1];
  const version=tag.slice(1);
  same(pick('package'),appId,'App package');
  same(pick('android:versionName'),version,'Manifest version');
  same(config.version,version,'Package version');
  const code=pick('android:versionCode');
  if(!/^[1-9][0-9]*$/.test(code??'')||Number(code)>2100000000)throw Error('Invalid Android versionCode');
  return { appId, tag, version, versionCode:Number(code) };
}
function tagSource(){
  const e=process.env;
  same(e.GITHUB_REPOSITORY,repository,'Release repository');
  same(e.GITHUB_EVENT_NAME,'push','Release event');
  const tag=e.GITHUB_REF_NAME;
  const v=sourceVersion(tag,readFileSync('android/AndroidManifest.xml','utf8'),JSON.parse(readFileSync('package.json','utf8')));
  same(e.GITHUB_REF,'refs/tags/'+tag,'Release ref');
  if(!/^[a-f0-9]{40}$/.test(e.GITHUB_SHA??''))throw Error('Unexpected event SHA');
  const commit=git('rev-parse','HEAD^{commit}');
  same(git('rev-parse',e.GITHUB_SHA+'^{commit}'),commit,'Event commit');
  same(git('rev-parse',e.GITHUB_REF+'^{commit}'),commit,'Tag commit');
  git('merge-base','--is-ancestor',commit,'refs/remotes/origin/local-first');
  // Compare Android version codes against all earlier stable tags on this release lineage.
  for(const t of git('tag','--merged',commit,'--list','v*.*.*').split('\n').filter(Boolean)){
    try{parts(t);}catch{continue;}
    if(compare(t,tag)>=0)continue;
    const manifestPath=':android/AndroidManifest.xml';
    try{execFileSync('git',['cat-file','-e','refs/tags/'+t+manifestPath],{stdio:'ignore'});}catch{continue;}
    const earlier=git('show','refs/tags/'+t+manifestPath);
    const earlierCode=Number(earlier.match(/\bandroid:versionCode="([0-9]+)"/)?.[1]);
    if(!Number.isSafeInteger(earlierCode)||earlierCode<1||v.versionCode<=earlierCode)
      throw Error('Android versionCode must increase beyond '+t);
  }
  return {...v, commit};
}
export function binaryIdentity(source,badging,certificates){
  const certs=Array.from(certificates.matchAll(/^Signer #\d+ certificate SHA-256 digest: ([a-f0-9]+)\s*$/gmi),m=>m[1].toLowerCase());
  const line=badging.match(/^package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'/m);
  if(!line||certs.length!==1)throw Error('Expected one verified APK signer and app identity');
  same(certs[0],signer,'Installed Loom signing certificate');
  same(line[1],source.appId,'APK package');
  same(line[2],String(source.versionCode),'APK versionCode');
  same(line[3],source.version,'APK versionName');
  if(/^application-debuggable\b/m.test(badging))throw Error('Debuggable APK cannot be published by CI');
}
function verify(source,directory){
  const apk=join(directory,'Loom.apk');
  const sdk=process.env.ANDROID_SDK_ROOT||process.env.ANDROID_HOME;
  if(!sdk)throw Error('Android SDK location missing');
  const bt=join(sdk,'build-tools','35.0.0');
  binaryIdentity(source,run(join(bt,'aapt'),'dump','badging',apk),
    run(join(bt,'apksigner'),'verify','--print-certs',apk));
  const apkSha256=sha(readFileSync(apk));
  writeFileSync(join(directory,'Loom.apk.sha256'),apkSha256+'  Loom.apk\n');
  writeFileSync(join(directory,'Loom-source.json'),JSON.stringify({...source,signer,apkSha256},null,2)+'\n');
  console.log(source.tag+' '+source.commit+' '+apkSha256);
}
export function assetPlan(release,tag,commit,expected){
  if(!release)return {create:true,upload:[...files],promote:true};
  same(release.tag_name,tag,'Release tag');
  if(release.prerelease)throw Error('Existing prerelease will not be changed');
  const managed=(release.body??'').includes('<!-- loom-source:'+commit+' -->');
  const assets=release.assets??[];
  const upload=[];
  for(const name of files){
    const matches=assets.filter(a=>a.name===name);
    if(matches.length>1)throw Error('Duplicate asset '+name);
    if(matches.length===1){
      const asset=matches[0];
      if(asset.state!=='uploaded'||asset.digest!=='sha256:'+expected[name])
        throw Error('Different or unverified '+name+' already exists; never overwrite it under this tag');
    }else upload.push(name);
  }
  if(!release.draft){
    // Do not take over a manual release; byte-identical APK is safe to leave alone.
    if(upload.includes('Loom.apk'))throw Error('Existing public release does not have this APK');
    return {create:false,upload:[],promote:false};
  }
  if(!managed)throw Error('Existing manual draft will not be changed');
  return {create:false,upload,promote:true};
}
function publish(source,directory){
  if(!process.env.GH_TOKEN)throw Error('GitHub Release job token missing');
  const observed=Object.fromEntries(files.map(name=>[name,sha(readFileSync(join(directory,name)))]));
  const metadata=JSON.parse(readFileSync(join(directory,'Loom-source.json'),'utf8'));
  for(const [k,v] of Object.entries({...source,signer,apkSha256:observed['Loom.apk']}))same(metadata[k],v,'Artifact '+k);
  same(readFileSync(join(directory,'Loom.apk.sha256'),'utf8'),observed['Loom.apk']+'  Loom.apk\n','Checksum file');

  const api=(...args)=>run('gh','api',...args);
  const path='repos/'+repository;
  const releases=()=>JSON.parse(api('--paginate','--slurp',path+'/releases?per_page=100')).flat();
  const resolveTag=()=>same(JSON.parse(api(path+'/commits/'+source.tag)).sha,source.commit,'Current remote tag');
  const list=releases();
  const matching=arr=>{
    const sameTag=arr.filter(r=>r.tag_name===source.tag);
    if(sameTag.length>1)throw Error('Multiple releases for the same tag');
    return sameTag[0];
  };
  const notStale=arr=>{
    for(const r of arr){
      if(r.draft||r.prerelease)continue;
      let ordering;
      try{ordering=compare(r.tag_name,source.tag);}catch{continue;}
      if(ordering>0)throw Error('A higher stable version is already published: '+r.tag_name);
    }
  };
  const gh=(...args)=>run('gh','release',...args,'--repo',repository);
  resolveTag();
  let plan=assetPlan(matching(list),source.tag,source.commit,observed);
  if(!plan.promote){console.log('Matching stable APK is already public; no changes made.');return;}
  notStale(list);
  if(plan.create){
    gh('create',source.tag,'--verify-tag','--draft','--title','Loom '+source.version,
      '--notes','Install over your existing Loom app to retain local data. Verify Loom.apk against the SHA-256 file.\n\n<!-- loom-source:'+source.commit+' -->');
  }
  if(plan.upload.length)gh('upload',source.tag,...plan.upload.map(n=>join(directory,n)));
  const after=releases();
  const verified=assetPlan(matching(after),source.tag,source.commit,observed);
  if(verified.create||verified.upload.length||!verified.promote)throw Error('Expected a complete verified draft before publication');
  if(process.env.LOOM_ANDROID_PUBLISH==='true'){
    notStale(after);
    resolveTag();
    gh('edit',source.tag,'--draft=false','--latest');
    const published=matching(releases());
    if(!published||published.draft||published.prerelease)throw Error('GitHub did not report a stable public release');
    console.log('Published '+source.tag+' as Latest.');
  }else console.log('Verified draft '+source.tag+' is ready for on-device testing; Latest was not changed.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [mode,directory]=process.argv.slice(2);
  try{
    const source=tagSource();
    if(mode==='ref')console.log('Verified '+source.tag+' at trusted local-first commit '+source.commit+'.');
    else if(mode==='verify'&&directory)verify(source,directory);
    else if(mode==='publish'&&directory)publish(source,directory);
    else throw Error('Usage: android-release.mjs ref|verify <directory>|publish <directory>');
  }catch(e){process.stderr.write(e.message+'\n');process.exitCode=1;}
}
