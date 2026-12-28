import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {encryptUpdate,newShare,parseCode,getCode} from '../app/partner-crypto.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
import {handlePartnerPhotos} from '../server/partner-photos.mjs';
import {handlePartnerClips} from '../server/partner-clips.mjs';
import {createPartnerDatesClient,datesAccess,encryptPartnerEnergy,encryptSharedMarkers} from '../app/loom-partner-dates-client.js';
import {createPartnerMemoriesClient} from '../app/loom-partner-memories-client.js';
import {dateKey,shift} from '../app/model.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.LOOM_TEST_URL||'http://127.0.0.1:4227/';
const origin=new URL(url).origin;
const shotDir=process.env.LOOM_PREVIEW_DIR;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const day=dateKey();
const photo=new Blob([await readFile(process.env.LOOM_PREVIEW_PHOTO||new URL('./fixtures/partner-memory-canvas.jpg',import.meta.url))],{type:'image/jpeg'});
const req=(path,data)=>new Request(origin+path,{method:'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:JSON.stringify(data)});
const errors=[];
async function fixture({theme,width,height,discreet=false,ready=true}){
 const p=newShare(),code=getCode(p),reader=parseCode(code), db=new Map();
 let lock=Promise.resolve();
 const worker=new PartnerShare({storage:{get:k=>structuredClone(db.get(k)),put:(k,v)=>db.set(k,structuredClone(v)),delete:k=>db.delete(k),deleteAll:()=>db.clear(),setAlarm:()=>{},getAlarm:()=>null},
  blockConcurrencyWhile(fn){const result=lock.then(fn);lock=result.catch(()=>{});return result;}});
 const env={LOOM_PARTNER_RATE:{limit:async()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:k=>k,get:()=>worker}};
 const share=async(action,pair,fields={})=>{
  const owner=action==='read'?undefined:['dates-read','dates-write','energy-write','energy-clear'].includes(action)?pair.access:pair.owner;
  const response=await handlePartnerShare(req('/api/partner-share',{action,slot:pair.slot,...(owner?{owner}:{}),...fields}),env);
  const data=await response.json();
  if(!response.ok)throw Object.assign(Error(data.error),{code:response.status===412?'not-ready':data.error});
  return data;
 };
 const access=await datesAccess(reader);
 const setPhoneEnergy=async energy=>share(energy?'energy-write':'energy-clear',{...reader,access},energy?await encryptPartnerEnergy(reader,day,energy):{});
 if(ready){
  await share('publish',p,{...await encryptUpdate(p,{v:2,day,cycleDay:2,stage:'period-recorded',energy:'Low'}),protocol:2});
  const dates=createPartnerDatesClient({getPair:()=>p,exchange:share});
  await dates.change(()=>[{id:crypto.randomUUID(),title:'Sunset coffee',day:shift(day,1),kind:'date',note:'private-to-invite-note',time:'18:30',place:'Harbour walk'}]);
  await share('dates-markers-set',p,await encryptSharedMarkers(p,[[day,['period']],[shift(day,12),['ovulationEstimate']]]));
  await setPhoneEnergy('High');
 }
 const photoId=crypto.randomUUID();
 if(ready){
  const ex=async(action,pair,owner,fields={})=>{
   const response=await handlePartnerPhotos(req('/api/partner-photos',{action,slot:pair.slot,owner,...fields}),env);
   const data=await response.json();
   if(!response.ok)throw Object.assign(Error(data.error),{status:response.status});
   return data;
  };
  const sender=createPartnerMemoriesClient({getPair:()=>p,exchange:ex}),recipient=createPartnerMemoriesClient({getPair:()=>reader,exchange:ex});
  await sender.enable();await recipient.enable();await sender.send({id:photoId,blob:photo});
 }
 const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block',colorScheme:theme,reducedMotion:'reduce'});
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/api/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  const handler={'/api/partner-share':handlePartnerShare,'/api/partner-photos':handlePartnerPhotos,'/api/partner-clips':handlePartnerClips}[path];
  if(!handler)return route.fulfill({status:404});
  const response=await handler(req(path,JSON.parse(request.postData())),env);
  return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
 });
 await page.addInitScript(({code,slot,day,theme,discreet,ready})=>{
  localStorage.setItem('loom-partner-reader-v1',code);
  localStorage.setItem('loom-partner-theme',theme);
  if(!ready)localStorage.setItem('loom-partner-energy-v1:'+slot,JSON.stringify({day,energy:'High'}));
  localStorage.setItem('loom-partner-preferences-v1',JSON.stringify({discreet}));
  localStorage.setItem('loom-private-memory-sync:partner:'+slot,'on');
 },{code,slot:p.slot,day,theme,discreet,ready});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 return {page,context,setPhoneEnergy};
}
try{
 for(const [theme,width,height] of [['light',390,844],['dark',390,844],['light',320,640],['dark',430,932]]){
  const {page,context,setPhoneEnergy}=await fixture({theme,width,height});
  const today=page.locator('.ember-today');
  await today.getByText('Linked',{exact:true}).waitFor();
  await today.getByText('Sunset coffee',{exact:true}).waitFor();
  await today.getByText('Latest photo from your partner',{exact:true}).waitFor();
  await page.waitForFunction(()=>document.querySelector('.ember-memory-thumb')?.naturalWidth>0);
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('html').evaluate(el=>el.scrollWidth),width);
  const week=today.locator('.ember-home-calendar');
  assert.equal(await week.locator('[data-date]').count(),7);
  assert.equal(await week.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  assert.match(await week.locator('[aria-current=date]').getAttribute('aria-label'),/Menstruation/);
  assert.equal(await today.getByText('A little closer today',{exact:true}).count(),0);
  await page.waitForSelector('.daily-book-card');
  assert.equal(await today.locator('.ember-today-header + .ember-home-calendar + .ember-today-hero + .daily-book-card').count(),1);
  assert.match(await today.locator('.ember-energy-row').innerText(),/You\s+High\s+Partner\s+Low/i);
  assert.equal(await today.getByText('private-to-invite-note').count(),0);
  const quizAction=today.getByRole('button',{name:'Open daily quiz'});
  await quizAction.scrollIntoViewIfNeeded();
  const quiz=await quizAction.boundingBox();
  assert.ok(quiz.y+quiz.height<=height,'Quiz remains reachable at '+width);
  await page.evaluate(()=>window.scrollTo(0,0));
  if(theme==='light'&&width===390){
   const energy=()=>today.locator('.ember-energy-row');
   await setPhoneEnergy('Medium');
   await today.getByRole('button',{name:'Linked · shared connection'}).click();
   await energy().getByText('Medium',{exact:true}).waitFor({timeout:16000});
   await setPhoneEnergy(null);
   await energy().getByText('Not logged',{exact:true}).waitFor({timeout:16000});
   assert.match(await energy().innerText(),/You\s+Not logged\s+Partner\s+Low/i);
  }
  if(shotDir&&width===390){
   await page.screenshot({path:shotDir+'/Loom Partner Today - '+theme+'.png'});
   if(theme==='light'){
    await today.getByRole('button',{name:'Open latest'}).scrollIntoViewIfNeeded();
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    await page.screenshot({path:shotDir+'/Loom Partner Today - shared plans and memories.png'});
    await page.evaluate(()=>window.scrollTo(0,0));
   }
  }
  await page.getByRole('button',{name:'Today, ask Ember'}).click();
  const ask=page.locator('dialog[open]').filter({has:page.getByRole('textbox',{name:'Message Ember'})});
  await ask.waitFor();
  assert.match(await ask.innerText(),/A period was logged by your partner today/);
  await page.keyboard.press('Escape');
  await ask.waitFor({state:'hidden'});
  await today.getByRole('button',{name:'Open invitation'}).click();
  await page.locator('.loom-invite-card').getByRole('heading',{name:'Sunset coffee',exact:true}).waitFor({timeout:7500});
  await page.locator('[data-tab=Today]').click();
  await today.getByRole('button',{name:'Open latest'}).click();
  const memory=page.getByRole('dialog',{name:'Memory photo'});
  await memory.waitFor();
  await memory.getByRole('button',{name:'Reply with photo'}).waitFor();
  await memory.getByRole('button',{name:'Close',exact:true}).click();
  await page.locator('[data-tab=Today]').click();
  await today.locator('.ember-home-calendar [aria-current=date]').click();
  const calendar=page.locator('.partner-shared-calendar');
  await calendar.getByRole('heading',{name:'Shared calendar'}).waitFor();
  assert.match(await calendar.locator('[aria-current=date]').getAttribute('aria-label'),/Menstruation/);
  assert.equal(await calendar.locator('[aria-current=date]').getAttribute('aria-pressed'),'true');
  if(shotDir&&width===390&&theme==='light')await page.screenshot({path:shotDir+'/Loom Partner Insights - shared calendar.png'});
  await context.close();
  console.log(theme+' '+width+'px: real linked Today, private attribution, quiz, Ask Ember, and exact invitation');
 }
 for(const [discreet,ready] of [[true,true],[false,false]]){
  const {page,context}=await fixture({theme:'light',width:390,height:844,discreet,ready});
  const today=page.locator('.ember-today');
  await today.getByText(ready?'Linked':'Link ended',{exact:true}).waitFor();
  await today.getByText('A moment for you',{exact:true}).waitFor();
  assert.doesNotMatch(await today.innerText(),/Sunset coffee|period was logged|Latest photo|\bLow\b/);
  assert.match(await today.innerText(),/High/);
  assert.equal(await today.locator('.ember-home-calendar').isVisible(),false);
  assert.equal(await today.locator('.ember-home-calendar [data-date]').count(),0);
  if(shotDir&&ready)await page.screenshot({path:shotDir+'/Loom Partner Today - discreet.png'});
  await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
