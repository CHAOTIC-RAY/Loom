import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
const chrome=process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const saveDir='deliverables';await mkdir(saveDir,{recursive:true});
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-ui-')), port=39273, base=process.env.LOOM_TEST_URL||'http://127.0.0.1:4173/';
const launch=()=>spawn(chrome,['--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--mute-audio','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore'});
let bin=launch();
const delay=n=>new Promise(r=>setTimeout(r,n));
async function wait(fn){let err;for(let i=0;i<90;i++){try{const r=await fn();if(r)return r}catch(e){err=e}await delay(90)}throw Error('Timed out '+fn.toString()+' '+(err?.message||''))}
let ws;const events=[],pending=new Map();let j=0;
async function send(method,params={}){return new Promise((resolve,reject)=>{const id=++j;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})}
async function ev(expression){const x=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value}
const str=JSON.stringify;
const has=t=>ev('document.body.innerText.includes('+str(t)+')');
const waitText=t=>wait(()=>has(t));
const click=(t,root='body')=>ev('(()=>{const b=[...document.querySelector('+str(root)+').querySelectorAll("button")].find(e=>e.textContent.trim()==='+str(t)+'||e.getAttribute("aria-label")==='+str(t)+');if(!b)throw Error("No such button: "+' + str(t) + ');b.click();return 1})()');
const set=(name,val)=>ev('(()=>{const e=document.querySelector("[name=\\\"' + name + '\\\"]");if(!e)throw Error("No field");e.value='+str(val)+';e.dispatchEvent(new Event("change",{bubbles:true}));e.dispatchEvent(new Event("input",{bubbles:true}));return e.value})()');
const check=(name,val)=>ev('(()=>{const e=[...document.querySelectorAll("input")].find(a=>a.name==='+str(name)+'&&a.value==='+str(val)+');e.click();return e.checked})()');
const sheet=t=>click(t,'#sheet');
const chat=t=>click(t,'#main[data-page=Checkin]');const endChat=async(t='Close check-in')=>{await wait(()=>ev('Array.from(document.querySelectorAll("#main[data-page=Checkin] button")).some(b=>!b.disabled&&(b.textContent.trim()==='+str(t)+'||b.getAttribute("aria-label")==='+str(t)+'))'));await chat(t);await wait(()=>ev('document.querySelector("#main").dataset.page!=="Checkin"'));};
const css=async(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
const snap=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});await writeFile(path.join(saveDir,name+'.png'),Buffer.from(r.data,'base64'))};
async function go(url){await send('Page.navigate',{url});await delay(1200)}
const date=await (async()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')})();
function shift(n){return new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10)}
async function connect(){
const t=await wait(async()=>{const a=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return a.find(x=>x.type==='page')});
ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no});ws.onmessage=e=>{const x=JSON.parse(e.data);if(x.id){const p=pending.get(x.id);pending.delete(x.id);if(x.error)p?.reject(Error(x.error.message));else p?.resolve(x.result)}else events.push(x)};
for(const method of ['Page.enable','Runtime.enable','Network.enable','Accessibility.enable'])await send(method);
}
try{
await connect();
await css(390,844);
await go(base);
await waitText('Welcome to Loom');await click('Skip tour','#main');await completeWelcomeName(ev);await waitText("Let's make Loom yours");
await click('Skip setup','#main');
await wait(()=>ev('document.querySelector("#main").dataset.page==="Today"'));
await click('Tools','#tabs');await click('Settings','#main');await click('Partner sharing','#main');await waitText('Share a check-in');
await ev(`const m=document.querySelector('.loom-partner-view select');m.value='Tender';m.dispatchEvent(new Event('change'));`);
await click('Share today’s update','#main');await waitText('Your partner code');
const code=await ev(`document.querySelector('.partner-code[readonly]').value`);
assert.ok(code.startsWith('loom1.'));
await ev(`document.querySelector('.partner-code:not([readonly])').value=${str(code)}`);
await click('Open partner view','#main');await waitText('They shared that they’re feeling tender');
assert.deepEqual(await ev(`[...document.querySelectorAll('#tabs button')].map(x=>x.getAttribute('aria-label'))`),['Today','Guides','Settings']);
await snap('Loom Partner Today mobile');
await click('Guides','#tabs');await waitText('Small ways to show up');
await click('Settings','#tabs');await waitText('No access to your partner');
await ev(`(async()=>{const p=JSON.parse(localStorage.getItem('loom-partner-publisher-v1'));const r=await fetch('/api/partner-share',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'revoke',slot:p.slot,owner:p.owner})});return r.status})()`).then(status=>assert.equal(status,200));
await click('Today','#tabs');await click('Refresh update','#main');await waitText('expired or was turned off');
assert.equal(await has('They shared that they’re feeling tender'),false);
console.log('Verified connected partner: publish, join, Today, Guides, Settings and revocation on 390x844.');

}finally{ws?.close();bin.kill();}
