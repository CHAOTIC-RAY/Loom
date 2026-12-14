import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {newShare,getCode} from '../app/partner-crypto.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const url=process.env.LOOM_TEST_URL||'http://127.0.0.1:4217/';
const pair=newShare(),relay=new Map(),requests=[];
let lock=Promise.resolve();
const worker=new PartnerShare({storage:{get:k=>relay.get(k),put:(k,v)=>relay.set(k,v),setAlarm:()=>{},deleteAll:()=>relay.clear()},
 blockConcurrencyWhile(fn){const result=lock.then(fn);lock=result.catch(()=>{});return result;}});
const env={LOOM_PARTNER_RATE:{limit:async()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:k=>k,get:()=>worker}};
const errors=[];
async function make(role,width){
 const context=await browser.newContext({viewport:{width,height:820},isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.route('**/api/partner-share',async route=>{
  const req=route.request(),body=req.postData();
  if(JSON.parse(body).action.startsWith('pets-'))requests.push(body);
  const response=await handlePartnerShare(new Request(req.url(),{method:'POST',headers:{Origin:new URL(url).origin,'Content-Type':'application/json'},body}),env);
  await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
 });
 await page.goto(url+'manifest.webmanifest');
 await page.evaluate(async ({role,pair,code})=>{
  const api=await import('/storage.js');const {dateKey,shift}=await import('/model.js');
  await api.dismissWelcomeTour();
  await api.transact(d=>{d.settings.profile={completed:true,goals:[],context:[],pillTracking:null,checkinStyle:null};});
  const days=[-2,-1,0].map(n=>shift(dateKey(),n));
  await new Promise((resolve,reject)=>{
   const request=indexedDB.open('loom-journal',1);
   request.onsuccess=()=>{const tx=request.result.transaction('state','readwrite');tx.objectStore('state').put(days,role==='owner'?'petals-v1':'partner-petals-v1');tx.oncomplete=resolve;tx.onerror=reject;};
   request.onerror=reject;
  });
  if(role==='owner'){
   const consentId=crypto.randomUUID();
   localStorage.setItem('loom-partner-publisher-v1',JSON.stringify({...pair,consentId,startedAt:Date.now()}));
   localStorage.setItem('loom-partner-auto-consent-v2',JSON.stringify({slot:pair.slot,id:consentId,energy:false}));
  }else localStorage.setItem('loom-partner-reader-v1',code);
 },{role,pair,code:getCode(pair)});
 await page.goto(url);
 await page.locator('[data-tab=Tools]').waitFor({timeout:18000});
 return {page,context};
}
async function tool(page){
 await page.locator('[data-tab=Tools]').click();
 await page.locator('[data-tool=home]').click();
 await page.locator('[data-nest-tab=pets]').click();
 await page.locator('.loom-home-pets[data-nest-view=pets]').waitFor();
}
async function enable(page,role){
 await page.getByRole('button',{name:'Start our shared streak'}).click();
 // Seed a previous opt-in date so that a three-day streak can be exercised immediately.
 await page.evaluate(async ({role,slot})=>{const {dateKey,shift}=await import('/model.js');localStorage.setItem('loom-streak-pets-share:v1:'+role+':'+slot,shift(dateKey(),-2))},{role,slot:pair.slot});
}
try{
 const {page:a}=await make('owner',390);
 await a.waitForFunction(()=>JSON.parse(localStorage.getItem('loom-partner-publisher-v1')).published===true);
 const {page:b}=await make('partner',320);
 await tool(a);await tool(b);assert.equal(requests.length,0);
 for(const [p,theme] of [[a,'light'],[b,'dark']]){
  await p.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
  await p.getByRole('button',{name:'Browse the pets',exact:true}).click();
  const collection=p.locator('.loom-pet-view[data-pet-view=collection]');
  await collection.waitFor();
  assert.equal(await collection.locator('.loom-pet-tile').count(),20);
  assert.ok(await collection.evaluate(node=>{
   const screen=getComputedStyle(node.closest('.loom-home-pets')),tile=getComputedStyle(node.querySelector('.loom-pet-tile'));
   return screen.backgroundImage.includes('radial-gradient')&&screen.position==='fixed'&&
    tile.backgroundColor!=='rgb(255, 255, 255)'&&getComputedStyle(node.querySelector('img')).imageRendering==='pixelated';
  }));
  await p.getByRole('button',{name:'Preview Red Panda'}).click();
  await p.locator('[data-pet-view=preview] .loom-pet-stage').waitFor();
  await p.evaluate(()=>window.loomBack());await collection.waitFor();
  await p.evaluate(()=>window.loomBack());await p.locator('.loom-pet-view[data-pet-view=home]').waitFor();
 }

 await enable(a,'owner');await enable(b,'partner');
 for(const p of [a,b])await p.getByRole('heading',{name:'Choose your first pet',exact:true}).waitFor({timeout:30000});
 await a.locator('.loom-pet-tile').filter({hasText:'Puppy'}).click();
 await a.getByPlaceholder('Choose a name').fill('Maple');
 await a.getByRole('button',{name:'Adopt',exact:true}).click();
 await a.getByRole('heading',{name:'Maple',exact:true}).waitFor();
 const pet=a.locator('.loom-pet-portrait');
 await pet.evaluate(n=>n.decode());
 const pos=await pet.evaluate(n=>({time:n.getAnimations()[0].currentTime,y:n.getBoundingClientRect().top}));
 await a.waitForFunction(({time,y})=>{const n=document.querySelector('.loom-pet-portrait');return n.getAnimations()[0]?.currentTime-time>180&&Math.abs(n.getBoundingClientRect().top-y)>1},pos);
 await a.getByRole('button',{name:'Tail wag'}).click();
 await a.locator('.loom-pet-action-frame[src*="dog-trick.webp"]').waitFor();
 await a.waitForFunction(()=>document.querySelector('.loom-pet-action-frame')?.naturalWidth>0);
 const pictureFits=page=>page.locator('.loom-pet-portrait').evaluate(n=>{const a=n.getBoundingClientRect(),b=n.parentElement.getBoundingClientRect();return a.left>=b.left&&a.top>=b.top&&a.right<=b.right&&a.bottom<=b.bottom});
 assert.ok(await pictureFits(a));
 if(process.env.LOOM_PETS_SHOT){await a.waitForTimeout(600);await a.screenshot({path:process.env.LOOM_PETS_SHOT});}
 await a.getByRole('button',{name:'Customize'}).click();
 await a.getByPlaceholder('Choose a name').fill('Maple Bean');
 await a.locator('.loom-pet-form select').selectOption('poodle');
 await a.getByRole('button',{name:'Save changes'}).click();
 await a.getByRole('heading',{name:'Maple Bean',exact:true}).waitFor();
 await a.waitForFunction(()=>document.querySelector('.loom-pet-portrait')?.naturalWidth>0&&document.querySelector('.loom-pet-portrait').src.endsWith('look-poodle.webp'));
 await b.locator('.loom-pet-tile').filter({hasText:'Cockatiel'}).click();
 await b.getByPlaceholder('Choose a name').fill('Bean');
 await b.getByRole('button',{name:'Adopt',exact:true}).click();
 await b.getByRole('heading',{name:'Bean',exact:true}).waitFor();
 assert.ok(!requests.some(body=>body.includes('Maple')||body.includes('Bean')||body.includes('poodle')));
 await b.getByRole('button',{name:'Collection',exact:true}).click();
 assert.equal(await b.locator('.loom-pet-tile').count(),20);
 assert.equal(await b.locator('html').evaluate(n=>n.scrollWidth),320);
 await b.getByRole('button',{name:'Preview Red Panda'}).click();
 await b.getByRole('button',{name:'Tail sweep'}).click();
 assert.equal(await b.locator('.loom-pet-portrait').evaluate(n=>n.getAnimations().some(a=>!a.animationName)),true);
 await b.emulateMedia({reducedMotion:'reduce'});
 await b.getByRole('button',{name:'Settle',exact:true}).click();
 await b.waitForFunction(()=>document.querySelector('.loom-pet-portrait').getAnimations().length===0);
 await b.evaluate(()=>window.loomBack());await b.locator('[data-pet-view=collection]').waitFor();
 await b.evaluate(()=>window.loomBack());
 await b.getByRole('button',{name:'Stop sharing check-ins'}).click();
 await b.getByRole('button',{name:'Start our shared streak'}).waitFor();
 await a.reload();await tool(a);
 await a.getByRole('heading',{name:'Maple Bean',exact:true}).waitFor();
 await a.waitForFunction(()=>document.querySelector('.loom-pet-portrait')?.naturalWidth>0&&document.querySelector('.loom-pet-portrait').src.endsWith('look-poodle.webp'));
 assert.deepEqual(errors,[]);
 console.log('Owner + partner in Chrome (390px/320px): live-shaped encrypted relay fixture, private naming and breed, all 20 species, pet actions, reduced motion, opt-out, reload');
}finally{await browser.close();}
