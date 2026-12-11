const versionPattern=/^\d{1,4}\.\d{1,4}\.\d{1,6}$/;
const stampPattern=/^loom-[a-f0-9]{16}$/;
const prefKey='loom-web-update-alerts-v1';
const autoMs=15*60*1000;
export function readWebBuild(doc=document){
 const version=doc.querySelector('meta[name="loom-version"]')?.content||'';
 const stamp=doc.querySelector('meta[name="loom-build"]')?.content||'';
 return versionPattern.test(version)&&stampPattern.test(stamp)?{version,stamp}:null;
}
export function parseWebBuild(value){
 if(!value||typeof value.version!=='string'||typeof value.stamp!=='string'||!versionPattern.test(value.version)||!stampPattern.test(value.stamp))throw Error('Invalid Loom release metadata.');
 return {version:value.version,stamp:value.stamp};
}
export function webUpdateAlerts(storage=globalThis.localStorage){try{return storage?.getItem(prefKey)==='enabled'}catch{return false}}
export function setWebUpdateAlerts(enabled,storage=globalThis.localStorage){
 try{if(enabled)storage.setItem(prefKey,'enabled');else storage.removeItem(prefKey);return true}catch{return false}
}
export async function checkWebBuild({current=readWebBuild(),fetcher=fetch}={}){
 if(!current)return {state:'development'};
 const r=await fetcher('./loom-build-info.json',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(6000)});
 if(!r.ok||!r.headers.get('Content-Type')?.includes('application/json')||Number(r.headers.get('Content-Length')||0)>2048)throw Error('Loom could not check for updates.');
 const raw=await r.text();
 if(raw.length>2048)throw Error('Invalid Loom release metadata.');
 const next=parseWebBuild(JSON.parse(raw));
 return {state:next.stamp===current.stamp?'current':'available',version:next.version};
}
export function watchWebUpdates(notice,{canWatch=()=>true}={}){
 let last=0,shown=false;
 const check=async()=>{
  if(document.hidden||shown||!canWatch()||!webUpdateAlerts()||Date.now()-last<autoMs)return;
  last=Date.now();
  try{const result=await checkWebBuild();if(result.state==='available'){shown=true;notice('A Loom update is available. Reload when you’re ready.')}}catch{}
 };
 document.addEventListener('visibilitychange',check);
 window.addEventListener('online',check);
 const timer=setInterval(check,autoMs);check();
 return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',check);window.removeEventListener('online',check)};
}