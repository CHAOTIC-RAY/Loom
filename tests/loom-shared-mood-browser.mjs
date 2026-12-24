import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {newShare,getCode,parseCode,encryptUpdate} from '../app/partner-crypto.js';
import {datesAccess} from '../app/loom-partner-dates-client.js';
import {dateKey} from '../app/model.js';
import {openSharedMood} from '../app/loom-shared-mood.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.LOOM_TEST_URL||'http://127.0.0.1:4191/',origin=new URL(url).origin;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const pair=newShare(),code=getCode(pair),access=await datesAccess(parseCode(code)),day=dateKey(),db=new Map(),errors=[];
let lock=Promise.resolve();
const worker=new PartnerShare({storage:{get:k=>structuredClone(db.get(k)),put:(k,v)=>db.set(k,structuredClone(v)),delete:k=>db.delete(k),deleteAll:()=>db.clear(),setAlarm:()=>{},getAlarm:()=>null},blockConcurrencyWhile(fn){const result=lock.then(fn);lock=result.catch(()=>{});return result;}});
const env={LOOM_PARTNER_RATE:{limit:async()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:x=>x,get:()=>worker}};
const requests=[];
const call=body=>handlePartnerShare(new Request(origin+'/api/partner-share',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)}),env);
await call({action:'publish',slot:pair.slot,owner:pair.owner,protocol:2,...await encryptUpdate(pair,{v:2,day,cycleDay:null,stage:null,energy:null})});
await call({action:'dates-init',slot:pair.slot,owner:pair.owner,ciphertext:access});
async function pageFor(role,discreet=false){
 const context=await browser.newContext({viewport:{width:390,height:844},colorScheme:role==='owner'?'light':'dark',reducedMotion:'reduce',isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/api/**',async route=>{
  if(new URL(route.request().url()).pathname!=='/api/partner-share')return route.fulfill({status:404});
  const data=route.request().postDataJSON();requests.push(data);
  const response=await call(data);
  return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
 });
 if(role==='owner'){
  await page.goto(new URL('manifest.webmanifest',url).href);
  const consentId=crypto.randomUUID();
  await page.evaluate(async({pair,consentId,day,discreet})=>{
   localStorage.setItem('loom-partner-publisher-v1',JSON.stringify({...pair,consentId,published:true,startedAt:Date.now()}));
   localStorage.setItem('loom-partner-auto-consent-v2',JSON.stringify({id:consentId,slot:pair.slot,energy:false}));
   const store=await import('/storage.js');
   await store.dismissWelcomeTour();await store.transact(d=>{d.settings.profile={completed:true,goals:[],context:[],pillTracking:null,checkinStyle:null};d.settings.discreet=discreet;d.entries[day]={mood:'Hopeful'};});
  },{pair,consentId,day,discreet});
 }else await page.addInitScript(({code,slot,day,discreet})=>{
  localStorage.setItem('loom-partner-reader-v1',code);localStorage.setItem('loom-partner-theme','dark');
  localStorage.setItem('loom-partner-private-mood:'+slot,JSON.stringify({day,mood:'Tender'}));
  localStorage.setItem('loom-partner-preferences-v1',JSON.stringify({discreet}));
 },{code,slot:pair.slot,day,discreet});
 await page.goto(url);return {context,page};
}
try{
 const a=await pageFor('owner'),b=await pageFor('partner');
 const card=p=>p.locator('.loom-pair-mood');
 for(const [role,{page}] of [['Pia',a],['Ember',b]]){
  await card(page).getByRole('button',{name:/^Your mood:/}).waitFor({timeout:7000}).catch(async error=>{console.log(role,await page.locator('body').innerText(),errors);throw error});
  await card(page).locator('.pair-mood-theirs .pair-mood-hint').getByText('Only if they choose to share').waitFor({timeout:15000});
  assert.equal(await card(page).getByRole('button').count(),1);
  assert.equal(await card(page).evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  assert.equal(await card(page).getAttribute('data-direction'),'orbit');
  assert.equal(await card(page).locator('.pair-mood-mine .pair-mood-name').innerText(),role+' · You');
  assert.equal(await card(page).locator('.pair-mood-theirs .pair-mood-value').innerText(),'Not shared');
  assert.equal(await card(page).locator('.pair-mood-mine .pair-mood-hint').innerText(),'Private · only you');
 }
 assert.equal(requests.filter(r=>r.action==='mood-write').length,0);
 await a.page.getByRole('button',{name:/^Your mood:/}).click();
 await a.page.getByRole('dialog',{name:'Your mood'}).getByRole('button',{name:'Edit private mood'}).waitFor();
 await a.page.getByRole('dialog',{name:'Your mood'}).screenshot({path:process.env.LOOM_PREVIEW_DIR?process.env.LOOM_PREVIEW_DIR+'/Own Mood Dialog.png':undefined});
 await a.page.getByRole('dialog',{name:'Your mood'}).getByRole('combobox').selectOption('Calm');
 await a.page.getByRole('button',{name:'Share mood today'}).click();
 await b.page.getByRole('button',{name:/^Your mood:/}).click();
 await b.page.getByRole('dialog',{name:'Your mood'}).getByRole('combobox').selectOption('Tender');
 await b.page.getByRole('button',{name:'Share mood today'}).click();
 await card(a.page).locator('.pair-mood-theirs .pair-mood-value').getByText('Soft-hearted',{exact:true}).waitFor({timeout:25000});
 await card(b.page).locator('.pair-mood-theirs .pair-mood-value').getByText('Calm',{exact:true}).waitFor({timeout:25000});
 assert.equal(await card(a.page).locator('.pair-mood-mine .pair-mood-value').innerText(),'Hopeful');
 assert.equal(await card(a.page).locator('.pair-mood-mine .pair-mood-hint').innerText(),'Sharing Calm');
 assert.equal(await openSharedMood(pair,'owner',day,db.get('share').moods.owner),'Calm');
 assert.equal(await openSharedMood(pair,'partner',day,db.get('share').moods.partner),'Tender');
 assert.ok(requests.filter(r=>r.action==='mood-write').every(r=>!JSON.stringify(r).includes('Hopeful')&&!JSON.stringify(r).includes('Tender')));
 if(process.env.LOOM_PREVIEW_DIR){
  await card(a.page).screenshot({path:process.env.LOOM_PREVIEW_DIR+'/Owner Inline Moods - light.png'});
  await card(b.page).screenshot({path:process.env.LOOM_PREVIEW_DIR+'/Partner Inline Moods - dark.png'});
 }
 await b.page.getByRole('button',{name:/^Your mood:/}).click();await b.page.getByRole('button',{name:'Stop sharing today’s mood'}).click();
 await card(a.page).locator('.pair-mood-theirs .pair-mood-value').getByText('Not shared',{exact:true}).waitFor({timeout:25000});
 assert.equal(db.get('share').moods.partner,undefined);assert.ok(db.get('share').moods.owner);
 await a.context.close();await b.context.close();
 const d=await pageFor('owner',true); await d.page.waitForSelector('#main[data-page=Today]');
 assert.equal(await card(d.page).count(),0);await d.context.close();
 assert.deepEqual(errors,[]);console.log('PASS two real Home views: private mood isolated, explicit role sharing, other sees shared mood, removal, discreet mode, no page errors.');
}finally{await browser.close()}
