import path from 'node:path';import {fileURLToPath} from 'node:url';
import {cp,mkdir,readFile,writeFile,readdir,unlink} from 'node:fs/promises';import {createHash} from 'node:crypto';
const voice=(await readFile(new URL('../reflection-style/SKILL.md',import.meta.url),'utf8')).split('## Cloud generic voice')[1]?.trim().replace(/\s+/g,' ');
if(!voice||voice.length>900)throw Error('Missing or oversized generic NVIDIA style');
const voiceFile=new URL('../server/loom-nvidia-voice.mjs',import.meta.url);
const voiceModule='// Generated from reflection-style/SKILL.md; excludes private chat instructions.\nexport const nvidiaVoice = '+JSON.stringify(voice)+';\n';
if((await readFile(voiceFile,'utf8')).replace(/\r\n/g,'\n')!==voiceModule)await writeFile(voiceFile,voiceModule);
const src=new URL('../app/',import.meta.url), out=new URL('../dist/',import.meta.url);
const names=(await readdir(src,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>path.relative(fileURLToPath(src),path.join(f.parentPath,f.name)).split(path.sep).join('/')).filter(n=>n!=='sw.js').sort();
const releaseVersion=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')).version;
if(!/^\d{1,4}\.\d{1,4}\.\d{1,6}$/.test(releaseVersion))throw Error('Invalid Loom release version');
const hash=createHash('sha256').update('loom-versioned-code-v1\0').update(releaseVersion);for(const n of names)hash.update(await readFile(new URL(n,src)));const catalog=await readFile(new URL('../knowledge/catalog.json',import.meta.url));hash.update(catalog);const version='loom-'+hash.digest('hex').slice(0,16);
await mkdir(out,{recursive:true});
for(const name of ['peony','tulip','poppy','cosmos'])if(!names.includes('assets/'+name+'.png'))await unlink(new URL('assets/'+name+'.png',out)).catch(e=>{if(e.code!=='ENOENT')throw e});
await cp(src,out,{recursive:true});await writeFile(new URL('knowledge-catalog.json',out),catalog);
await writeFile(new URL('loom-build-info.json',out),JSON.stringify({version:releaseVersion,stamp:version}));
// Every app entry and relative JS dependency gets a release-specific URL so
// an already-controlling older worker can't return stale code for a new shell.
const versioned=name=>/\.(?:js|css)$/.test(name)?name+'?v='+version:name;
for(const name of names){
 if(name.startsWith('assets/food-scanners-v1/')||(name!=='index.html'&&!name.endsWith('.js')))continue;
 const file=new URL(name,out),raw=await readFile(file,'utf8');
 const content=name==='index.html'
  ?raw.replace('name="loom-version" content=""','name="loom-version" content="'+releaseVersion+'"').replace('name="loom-build" content=""','name="loom-build" content="'+version+'"').replace(/(\b(?:src|href)\s*=\s*)(['"])(\.\/[\w./-]+\.(?:js|css))\2/g,(_,attr,q,asset)=>attr+q+versioned(asset)+q)
  :raw.replace(/(\b(?:from|import)\s*(?:\(\s*)?)(['"])(\.\/[\w./-]+\.js)\2/g,(_,prefix,q,asset)=>prefix+q+versioned(asset)+q);
 await writeFile(file,content);
}
// Partner QRs reuse the local ZXing engine, including in offline mode.
const keys=['./','./knowledge-catalog.json','./assets/food-scanners-v1/zxing.min.js',...names.filter(n=>!n.startsWith('assets/food-scanners-v1/')).map(n=>versioned('./'+n))];
const sw=`const version=${JSON.stringify(version)},keys=${JSON.stringify(keys)};
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(keys.map(key=>new Request(new URL(key,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('loom-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;const scope=self.registration.scope;if(!e.request.url.startsWith(scope)||(new URL(e.request.url).pathname.startsWith(new URL('api/',scope).pathname)||new URL(e.request.url).pathname===new URL('loom-build-info.json',scope).pathname))return;e.respondWith(caches.open(version).then(async c=>{if(e.request.mode==='navigate'){try{const live=await fetch(e.request,{cache:'no-cache',signal:AbortSignal.timeout(2200)});if(live.ok)return live}catch{}return (await c.match(scope))||Response.error()}const cached=await c.match(e.request);if(cached)return cached;const response=await fetch(e.request);if(response.ok&&new URL(e.request.url).pathname.startsWith(new URL('assets/food-scanners-v1/',scope).pathname))await c.put(e.request,response.clone()).catch(()=>{});return response}))});
`;await writeFile(new URL('sw.js',out),sw);console.log('Web production build:',version,names.length,'local files');
