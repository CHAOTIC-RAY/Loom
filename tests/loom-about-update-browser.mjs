import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const url='http://127.0.0.1:4423/';
const port=39535;
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-partner-bud-qa-'));
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'4423'},stdio:'ignore',windowsHide:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore',windowsHide:true});
async function until(fn,label){for(let i=0;i<100;i++){try{const v=await fn();if(v)return v}catch{}await pause(45)}throw Error(label)}
let cdp;
try{
 const t=await until(async()=>{const l=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return l.find(x=>x.type==='page')},'No browser target');
 cdp=new WebSocket(t.webSocketDebuggerUrl);await new Promise((r,x)=>{cdp.onopen=r;cdp.onerror=x});
 let id=0;const pending=new Map(), errors=[];
 cdp.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){const h=pending.get(d.id);pending.delete(d.id);if(d.error)h.reject(Error(d.error.message));else h.resolve(d.result)}else if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.text)};
 const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});cdp.send(JSON.stringify({id,method,params}))});
 const evalJs=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};


 await send('Page.enable');await send('Runtime.enable');
 await until(async()=> (await fetch(url+'manifest.webmanifest')).ok,'Local server not ready');
 const metrics=(width,height,mobile)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
 const ready=page=>until(()=>evalJs('document.querySelector("#main")?.dataset.page==='+JSON.stringify(page)),page+' did not load');
 const click=selector=>evalJs('document.querySelector('+JSON.stringify(selector)+').click()');
 const textButton=(label)=>evalJs('Array.from(document.querySelectorAll("#main button")).find(b=>b.textContent.trim()==='+JSON.stringify(label)+').click()');
 const rootCss=prop=>evalJs('getComputedStyle(document.documentElement).getPropertyValue('+JSON.stringify(prop)+').trim()');
 const change=(selector,value)=>evalJs('(()=>{const input=document.querySelector('+JSON.stringify(selector)+');input.value='+JSON.stringify(value)+';input.dispatchEvent(new Event("change",{bubbles:true}))})()');
 const dock='#tabs .loom-center-hit';
 await metrics(390,844,true);
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});
 await send('Page.navigate',{url:url+'manifest.webmanifest'});
 await until(()=>evalJs('location.href.startsWith('+JSON.stringify(url)+')'),'Local origin not loaded');
 await evalJs('(async()=>{const s=await import("/storage.js");await s.dismissWelcomeTour();await s.transact(d=>{d.settings.profile={goals:[],pillTracking:null,context:[],checkinStyle:null,completed:true};d.settings.theme="light"})})()');
 await send('Page.navigate',{url});await ready('Today');
 assert.equal(await rootCss('--accent'),'#913e62');
 assert.match(await evalJs('document.querySelector("#tabs img.loom-center-art").src'),/peony\.webp/);
 await click('[data-tab=Tools]');await ready('Tools');await click('[data-tool=settings]');await ready('Settings');
 const about=await evalJs('Array.from(document.querySelectorAll(".settings-groups .settings-group-heading h2")).map(e=>e.textContent)');
 assert.equal(about.at(-1),'About Loom');
 assert.match(await evalJs('document.querySelector("#settings-about").closest(".settings-group").textContent'),/Loom \d+\.\d+\.\d+ · Web/);
 await textButton('Check for updates');await until(()=>evalJs('document.querySelector("#settings-about").closest(".settings-group").textContent.includes("You’re up to date.")'),'Current build status unavailable');
 await textButton('Show update notices');
 assert.equal(await evalJs('localStorage.getItem("loom-web-update-alerts-v1")'),'enabled');
 await textButton('Show update notices');
 assert.equal(await evalJs('localStorage.getItem("loom-web-update-alerts-v1")'),null);
 assert.deepEqual(errors,[]);
 console.log('Chrome verified About Loom is last, displays the version, and can check for updates and toggle notices.');
}finally{cdp?.close();chrome.kill();server.kill();}
