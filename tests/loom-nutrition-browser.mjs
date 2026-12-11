import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39605, debug=39606;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-desktop-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync',
 '--remote-debugging-port='+debug,'--user-data-dir='+profile,'about:blank'
],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn){
 let problem;
 for(let i=0;i<100;i++){
  try{const result=await fn();if(result)return result}catch(e){problem=e}
  await delay(80);
 }
 throw Error('Timed out: '+fn.toString(),{cause:problem});
}
let ws,seq=0;const requests=[];
const replies=new Map();
async function cdp(method,params={}){
 const id=++seq;
 return new Promise((resolve,reject)=>{replies.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
}
async function js(expression){
 const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,userGesture:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const metrics=(width,height,mobile=false)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+'||b.getAttribute("aria-label")==='+JSON.stringify(text)+').click()');
async function snap(name){
 if(process.env.LOOM_DESKTOP_TEST_SHOTS){
  const r=await cdp('Page.captureScreenshot',{format:'png'});
  await writeFile(join(process.env.LOOM_DESKTOP_TEST_SHOTS,name+'.png'),Buffer.from(r.data,'base64'));
 }
}

try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=e=>{
  const r=JSON.parse(e.data);
  if(r.method==='Fetch.requestPaused'){
   const u=new URL(r.params.request.url);
   if(u.pathname!=='/api/food-products'){void cdp('Fetch.continueRequest',{requestId:r.params.requestId});return;}
   requests.push(u.search);
   const product={name:'Fixture cereal',brand:'Test Bakery',barcode:'3017620422003',kcal:350,protein:4,carbs:null,fat:3,fibre:null,sugar:null,salt:null,basis:'100g',source:'Open Food Facts'};
   const body=Buffer.from(JSON.stringify(u.searchParams.has('barcode')?{product}:{products:[product]})).toString('base64');
   void cdp('Fetch.fulfillRequest',{requestId:r.params.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'}],body});return;
  }
  const p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result);
 };
 await cdp('Fetch.enable',{patterns:[{urlPattern:'*/api/food-products*'}]});
 await cdp('Page.enable');
 await metrics(393,791,true);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'no-preference'}]});
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('["Welcome","Setup"].includes(document.querySelector("#main").dataset.page)'));
 if(await js('document.querySelector("#main").dataset.page==="Welcome"')){await button('Skip tour');await completeWelcomeName(js);}
 await wait(()=>js('document.querySelector("#main").dataset.page==="Setup"'));
 assert.equal(await js('!!document.querySelector(".loom-profile-reply,.loom-profile-sender")'),false);
 await button('Skip setup');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 await metrics(393,852,true);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'},{name:'prefers-reduced-motion',value:'reduce'}]});
 const page=x=>wait(()=>js('document.querySelector("#main").dataset.page==='+JSON.stringify(x)));
 const seen=selector=>wait(()=>js('document.querySelector('+JSON.stringify(selector)+')?.offsetWidth>0'));
 const hidden=async()=>assert.equal(await js('document.querySelector("[data-nutrition-shortcut]")?.offsetWidth||0'),0);
 const visibleText=(selector,text)=>wait(()=>js('document.querySelector('+JSON.stringify(selector)+')?.textContent.includes('+JSON.stringify(text)+')'));
 const set=(name,value)=>js('(()=>{const e=document.querySelector("#sheet [name="+ '+JSON.stringify(name)+' +"]");e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("input",{bubbles:true}));})()');
 const close=()=>js('new Promise(resolve=>{const s=document.querySelector("#sheet");s.addEventListener("close",resolve,{once:true});s.close();})').then(()=>{});
 await hidden();
 const readFood=()=>js("import('/storage.js').then(m=>m.readNutrition())");
 const checkinSend=async value=>{await js('(()=>{const i=document.querySelector(".checkin-reply-input");i.value='+JSON.stringify(value)+';i.dispatchEvent(new Event("input",{bubbles:true}));i.form.requestSubmit()})()')};
 await click('.bloom-stage');await page('Checkin');
 await checkinSend('log a banana for breakfast');
 await visibleText('#talk-question','review this in your food log');
 assert.deepEqual(await readFood(),{enabled:false,entries:[],favorites:[]});
 await button('Review food log');await page('Nutrition');await seen('.loom-food-intro');
 assert.equal((await readFood()).enabled,false);assert.equal(await js('document.querySelector("#sheet").open'),false);
 await button('Enable calorie tracker');await seen('#sheet input[type=search]');
 assert.equal(await js('document.querySelector("#sheet input[type=search]").value'),'banana');
 assert.deepEqual(requests,[]);
 await button('Enter manually');
 assert.deepEqual(await js('["name","meal","kcal"].map(key=>document.querySelector("#sheet [name="+key+"]").value)'),['banana','Breakfast','']);
 await close();await button('Back');await page('Checkin');
 await checkinSend('add 200 calories for lunch');await checkinSend('Yes, please');
 await page('Nutrition');await seen('#sheet .loom-food-form');
 assert.deepEqual(await js('["meal","kcal"].map(key=>document.querySelector("#sheet [name="+key+"]").value)'),['Lunch','200']);
 assert.equal((await readFood()).entries.length,0);assert.deepEqual(requests,[]);
 await close();await button('Turn off tracker');await click('#sheet button.primary');await seen('.loom-food-intro');
 await button('Back');await page('Checkin');await button('Close check-in');await page('Today');
 await hidden();
 await click('#tabs [data-tab=Guides]');await page('Guides');
 await click('#guides-ask-loom');await page('Ask');
 await js('(()=>{const i=document.querySelector("#loom-guide-chat-input");i.value="log 2 servings of fixture cereal for dinner";i.form.requestSubmit()})()');
 await visibleText('.loom-guide-chat-exchange','review this in your food log');
 await button('Review food log');await page('Nutrition');await seen('.loom-food-intro');
 await button('Enable calorie tracker');await seen('#sheet input[type=search]');
 assert.equal(await js('document.querySelector("#sheet input[type=search]").value'),'fixture cereal');
 assert.deepEqual(requests,[]);
 await click('#sheet button[type=submit]');await visibleText('#sheet .loom-food-results','Fixture cereal');
 await click('#sheet .loom-food-results button');
 assert.equal(await js('document.querySelector("#sheet [name=meal]").value'),'Dinner');
 assert.equal(await js('document.querySelector("#sheet [name=qty]").value'),'');
 await visibleText('#sheet .loom-food-form','You mentioned 2 portions');
 assert.equal((await readFood()).entries.length,0);
 assert.deepEqual(requests.splice(0),['?q=fixture+cereal']);
 await close();await button('Turn off tracker');await click('#sheet button.primary');await seen('.loom-food-intro');
 await button('Back');await page('Ask');
 await button('Back to Guides');await page('Guides');
 await button('Ask Loom');await page('Ask');await js('[...document.querySelectorAll("#main summary")].find(e=>e.textContent.trim()==="More from Loom").parentElement.open=true');await button('Take a private moment');
 await js('(()=>{const i=document.querySelector("[name=reflection-intent]");i.value="add 200 calories for lunch";i.form.requestSubmit()})()');
 await visibleText('.loom-chat-reflection-thread','review this in your food log');await button('Review food log');await page('Nutrition');
 await button('Enable calorie tracker');await seen('#sheet .loom-food-form');
 assert.equal((await readFood()).entries.length,0);
 assert.equal(await js('document.querySelector("#sheet [name=kcal]").value'),'200');
 await click('#sheet button[type=submit]');await visibleText('.loom-food-entry','Lunch entry');
 assert.equal((await readFood()).entries[0].kcal,200);
 await click('.loom-food-entry');await button('Remove entry');await click('#sheet button.primary');await visibleText('.loom-food-summary','Nothing logged');
 await button('Turn off tracker');await click('#sheet button.primary');await seen('.loom-food-intro');
 await button('Back');await page('Ask');await button('Back to Ask Loom');await button('Back to Guides');await page('Guides');
 await click('#tabs [data-tab=Tools]');await page('Tools');await visibleText('[data-tool=nutrition]','Calorie tracker');
 await click('[data-tool=nutrition]');await page('Nutrition');
 assert.equal(await js('document.querySelector(".loom-food-header .loom-back-arrow").textContent'), '');
 assert.equal(await js('document.querySelector(".loom-food-header .loom-back-arrow").getAttribute("aria-label")'), 'Back');
 await visibleText('.loom-food-intro','Enable calorie tracker');await button('Enable calorie tracker');
 await seen('.loom-food-summary'); await button('Log food');await button('Search products');
 const fill=(sel,value)=>js('document.querySelector('+JSON.stringify(sel)+').value='+JSON.stringify(value));
 await fill('#sheet input[type=search]','fixture cereal');assert.equal(requests.length,0);
 await click('#sheet button[type=submit]');await visibleText('#sheet .loom-food-results','Fixture cereal');
 await click('#sheet .loom-food-results button');
 await visibleText('#sheet .loom-food-entry-math','350 kcal');assert.equal(await js('document.querySelector("#sheet [name=carbs]").value'),'');
 await close();await button('Scan barcode');
 await fill('#sheet input[aria-label="Barcode digits"]','3017620422003');
 await click('#sheet button[type=submit]');await visibleText('#sheet .loom-food-entry-math','350 kcal');
 assert.deepEqual(requests,['?q=fixture+cereal','?barcode=3017620422003']);
 await close();
 if(process.env.LOOM_LABEL_PHOTO){
  const b64=(await readFile(process.env.LOOM_LABEL_PHOTO)).toString('base64');
  await js("(()=>{const click=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){if(this.type!=='file')return click.call(this);};})()");
  await button('Scan label');await button('Choose photo');
  await js('(()=>{const t=new DataTransfer();t.items.add(new File([Uint8Array.from(atob('+JSON.stringify(b64)+'),x=>x.charCodeAt(0))],"local-scan-test.jpg",{type:"image/jpeg"}));const input=document.querySelector("#sheet input[type=file]");input.files=t.files;input.dispatchEvent(new Event("change"));})()');
  for(let i=0;i<575;i++){if(await js('!!document.querySelector("#sheet [name=kcal]")'))break;await delay(150);}
  const values=await js('[...document.querySelectorAll("#sheet [name]")].filter(f=>["basis","kcal","fat","satFat","carbs","fibre","sodium","protein","sugar","cholesterol"].includes(f.name)).map(f=>[f.name,f.value])');
  assert.ok(values.length,'Expected the scan review form: '+await js('document.querySelector("#sheet .loom-food-notice")?.textContent'));
  console.log('Local label review: '+JSON.stringify(values));
  assert.equal(requests.length,2,'Label scanning must not trigger the public database');
  await snap('Loom Nutrition - Label scan review');await close();
 }
await button('Log food');await button('Enter manually');
 await set('name','Test breakfast oats');await set('kcal','150');await set('protein','4');await set('qty','2');await set('meal','Breakfast');
 await visibleText('.loom-food-entry-math','300 kcal');
 await click('#sheet button[type=submit]');await visibleText('.loom-food-entry','Test breakfast oats');
 await visibleText('.loom-food-energy','300');await snap('Loom Nutrition - Food log');
 await click('.loom-food-entry');await set('qty','1.5');await click('#sheet button[type=submit]');await visibleText('.loom-food-entry','225');
 await click('.loom-food-entry');await button('Save as favourite');await visibleText('#sheet .loom-food-notice','Favourites updated');await close();
 await button('Log food');await visibleText('#sheet .loom-food-quick','Favourites');await close();
 await button('Trends');await visibleText('.loom-food-trends','225 kcal per logged day');await snap('Loom Nutrition - Weekly trends');
 await button('Back');await page('Tools');await click('#tabs [data-tab=Today]');await page('Today');
 await seen('[data-nutrition-shortcut]');await visibleText('[data-nutrition-shortcut]','225 kcal');
 await click('#tabs [data-tab=Insights]');await page('Insights');await seen('[data-nutrition-shortcut]');
 await click('[data-nutrition-shortcut]');await page('Nutrition');await seen('.loom-food-trends');
 await button('Turn off tracker');await click('#sheet button.primary');await seen('.loom-food-intro');await button('Back');await page('Insights');await hidden();
 await click('#tabs [data-tab=Today]');await page('Today');await hidden();
 await click('#tabs [data-tab=Tools]');await page('Tools');await click('[data-tool=nutrition]');await page('Nutrition');await button('Enable calorie tracker');
 await visibleText('.loom-food-entry','Test breakfast oats');await click('.loom-food-entry');await button('Remove entry');await click('#sheet button.primary');
 await visibleText('.loom-food-summary','Nothing logged');
 await cdp('Page.reload');await page('Today');await seen('[data-nutrition-shortcut]');await visibleText('[data-nutrition-shortcut]','No food logged');
 const store=await js("import('/storage.js').then(async m=>{const d=await m.read();return JSON.stringify(d)})");
 assert.doesNotMatch(store,/nutrition-v1|Test breakfast oats/);
 console.log('Nutrition: local chat drafts, opt-in, manual amounts, editing, favourites, trends, Today, Insights, opt-out, retention, deletion, and local-only data passed.');

}finally{ws?.close();chrome.kill();server.kill()}
