import assert from 'node:assert/strict';
import {reachWelcomeName} from './setup-browser-fixture.mjs';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39767,debug=39768,base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-welcome-name-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore',windowsHide:true});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new','--no-first-run','--disable-background-networking','--disable-sync','--remote-debugging-port='+debug,'--user-data-dir='+profile,'about:blank'
],{stdio:'ignore',windowsHide:true});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function wait(fn){
 let cause;
 for(let i=0;i<100;i++){try{const value=await fn();if(value)return value}catch(error){cause=error}await delay(50)}
 throw Error('Walkthrough check timed out',{cause});
}
let ws,id=0;
const pending=new Map(),requests=[];
const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}))});
async function js(expression){
 const response=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(response.exceptionDetails)throw Error(response.exceptionDetails.exception?.description||response.exceptionDetails.text);
 return response.result.value;
}
const choose=text=>js('[...document.querySelectorAll("button")].find(b=>b.textContent==='+JSON.stringify(text)+').click()');
const name=value=>js('(()=>{const input=document.querySelector("#loom-welcome-first-name");input.value='+JSON.stringify(value)+';input.dispatchEvent(new Event("input",{bubbles:true}));return input.value})()');
const enter=()=>js('document.querySelector("#loom-welcome-first-name").dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))');
const pendingName=()=>js('document.querySelector(".loom-welcome-tour").getAttribute("aria-busy")==="true"');
try{
 await wait(async()=>(await fetch(base+'loom-welcome-tour.js')).ok);
 const target=await wait(async()=>(await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(x=>x.type==='page'));
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=e=>{const o=JSON.parse(e.data);if(o.method==='Network.requestWillBeSent')requests.push(o.params.request);const slot=pending.get(o.id);if(!slot)return;pending.delete(o.id);o.error?slot.reject(Error(o.error.message)):slot.resolve(o.result)};
 await send('Page.enable');await send('Network.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:780,deviceScaleFactor:1,mobile:true});
 await send('Page.navigate',{url:base+'loom-welcome-tour.js'});
 await wait(()=>js('location.href.endsWith("loom-welcome-tour.js")'));
 await js(`(async()=>{
  const {launchWelcomeTour}=await import("./loom-welcome-tour.js");
  const {batterySettingsAvailable,batterySettingsControl,openBatterySettings}=await import("./loom-android-battery.js");
  const element=(tag,text=null,cls)=>{const e=document.createElement(tag);if(text!==null)e.textContent=text;if(cls)e.className=cls;return e};
  const add=(e,...children)=>{e.append(...children.filter(Boolean));return e};
  const button=(text,handler,cls)=>{const e=element("button",text,cls);e.onclick=handler;return e};
  const main=element("main");main.id="main";main.dataset.page="Welcome";
  const root=element("div");root.id="app";document.body.replaceChildren(add(root,main));
  document.head.append(Object.assign(element("meta"),{name:"viewport",content:"width=device-width, initial-scale=1"}));
  for(const href of ["./loom.css","./theme.css","./loom-welcome-tour.css"]){const css=Object.assign(element("link"),{rel:"stylesheet",href});document.head.append(css);}
  document.documentElement.dataset.theme="light";
  window.mount=options=>{
   const {replay,failOnce,nativeBattery,...fields}=options;window.calls=[];window.batteryOpens=0;main.replaceChildren();
   delete window.LoomAndroid;
   if(nativeBattery)window.LoomAndroid={openBatterySettings(){window.batteryOpens++;return true}};
   window.batterySettingsControl=()=>batterySettingsControl({node:element,add,button});
   window.back=launchWelcomeTour({main,node:element,add,button,primary:(t,f)=>button(t,f,"primary"),...fields,
     onBatterySetup:batterySettingsAvailable()?()=>openBatterySettings():undefined,
     ...(replay?{onExit:()=>window.calls.push({exit:true})}:{}),
     onFinish:async payload=>{window.calls.push(payload);await new Promise(r=>setTimeout(r,80));return !failOnce||window.calls.length>1}
   });
  };
 })()`);
 await js('mount({failOnce:true})');await js('back()');assert.equal(await js('document.querySelector("h1").textContent'),'Welcome to Loom');await reachWelcomeName(js);
 assert.equal(await js('document.querySelector(".loom-welcome-tour").dataset.welcomeStep'),'name');
 await wait(()=>js('document.fonts.ready.then(()=>true)'));
 await mkdir('deliverables',{recursive:true});
 const mobile=await send('Page.captureScreenshot',{format:'png'});
 await writeFile(join('deliverables','Loom Walkthrough - First Name.png'),Buffer.from(mobile.data,'base64'));
 assert.equal(await js('document.querySelector("#loom-welcome-first-name").autocomplete'),'given-name');
 await choose('Continue to setup');
 assert.equal(await js('document.activeElement.id'),'loom-welcome-first-name');
 assert.match(await js('document.querySelector("#loom-welcome-name-error").textContent'),/enter your first name/i);
 assert.deepEqual(await js('calls'),[]);
 await name('  Asha    Noor  ');await enter();assert.equal(await pendingName(),true);
 await enter();await wait(()=>js('!document.querySelector("#loom-welcome-first-name").disabled'));
 assert.deepEqual(await js('calls'),[{firstName:'Asha Noor'}]);
 assert.match(await js('document.querySelector("#loom-welcome-name-error").textContent'),/try again/i);
 await enter();assert.equal(await pendingName(),true);
 assert.deepEqual(await js('calls'),[{firstName:'Asha Noor'},{firstName:'Asha Noor'}]);
 await js('mount({})');
 assert.equal(await js('batterySettingsControl()===null'),true,'Web must not offer Android settings');
 const webMax=await js('document.querySelector("progress").max');
 await js('mount({nativeBattery:true})');
 assert.equal(await js('document.querySelector("progress").max'),webMax+1);
 for(let i=0;i<4;i++)await choose('Next');
 assert.equal(await js('document.querySelector("h1").textContent'),'Background battery use');
 assert.match(await js('document.querySelector(".loom-profile-progress-label").textContent'),/Optional/);
 assert.match(await js('document.querySelector("[data-optional=battery]").textContent'),/more battery.*Android can still stop Loom/i);
 assert.equal(await js('batteryOpens'),0,'Entering step must not redirect automatically');
 await choose('Back'); await choose('Next'); await choose('Continue');
 assert.equal(await js('document.querySelector("h1").textContent'),'One Loom, many blooms');
 assert.equal(await js('batteryOpens'),0,'Optional Continue must not redirect');
 await choose('Back');
 await choose('Open Android battery settings');
 assert.equal(await js('batteryOpens'),1);
 assert.equal(await js('document.querySelector("[data-optional=battery] .loom-optional-status").textContent'),'');
 await js('document.body.append(batterySettingsControl())');
 await js('[...document.querySelectorAll("button")].filter(b=>b.textContent==="Open Android battery settings").at(-1).click()');
 assert.equal(await js('batteryOpens'),2,'Existing users can open the same app info from Settings');
 await send('Emulation.setDeviceMetricsOverride',{width:1366,height:500,deviceScaleFactor:1,mobile:false});
 await js('mount({replay:true,firstName:"Saved Name"})');await js('back()');
 assert.deepEqual(await js('calls'),[{exit:true}]);
 await js('mount({replay:true,startAtName:true,firstName:"Saved Name"})');
 assert.equal(await js('document.querySelector("#loom-welcome-first-name").value'),'Saved Name');
 await js('document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
 assert.deepEqual(await js('calls'),[{exit:true}]);
 await js('mount({replay:true,startAtName:true,firstName:"Saved Name"})');
 await choose('Done');
 assert.deepEqual(await js('calls'),[{firstName:'Saved Name'}]);
 assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'));
 assert.ok(!requests.some(r=>r.method==='POST'||r.url.includes('Asha')));
 console.log('Walkthrough name: mobile validation, trimming, keyboard save, pending guard, retry, desktop replay, Escape/native back, Android-only optional battery setup and user-initiated Settings, and no data requests.');
}finally{ws?.close();chrome.kill();server.kill();await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:125}).catch(()=>{})}
