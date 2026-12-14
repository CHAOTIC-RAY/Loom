import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {newShare,getCode,encryptUpdate} from '../app/partner-crypto.js';
import {reminderBits as b} from '../app/loom-log-reminders-model.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.LOOM_TEST_URL||'http://127.0.0.1:4237/';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox']});
const day='2026-11-19',pair=newShare(),code=getCode(pair),errors=[];
const snapshot=await encryptUpdate(pair,{v:2,day,cycleDay:1,stage:'period-recorded',energy:null});
async function pageFor(role,native){
 const context=await browser.newContext({timezoneId:'Indian/Maldives',viewport:{width:390,height:844},isMobile:true,serviceWorkers:'block'});
 const page=await context.newPage();await page.clock.setFixedTime(new Date(day+'T01:00:00Z'));
 page.on('pageerror',error=>errors.push(String(error)));
 await page.addInitScript(({code,role,native,snapshot})=>{
  if(role==='partner')localStorage.setItem('loom-partner-reader-v1',code);
  if(!native)return;
  window.__plans=[];
  window.LoomAndroid={
   permission:()=> 'allowed',systemDark:()=>false,installedVersion:()=> '0.1.85',
   dailyInsightReminderPermission:()=> 'allowed',
   syncLogReminders:(...args)=>{window.__plans.push(args);return 'ok'},
   requestPartnerShare:(id,action)=>{
    setTimeout(()=>window.loomPartnerShareResult(id,200,JSON.stringify(action==='read'?{snapshot}:{revision:0})),30);
    return true;
   }
  };
 },{code,role,native,snapshot});
 if(role==='owner'){
  await page.goto(new URL('manifest.webmanifest',url).href);
  await page.evaluate(async () => {
   const store=await import('/storage.js');await store.dismissWelcomeTour();
   await store.transact(data=>{
    data.settings.profile={completed:true,goals:[],context:[],pillTracking:null,checkinStyle:null};
    data.periods=[['2026-08-01','2026-08-05'],['2026-08-29','2026-09-02'],['2026-09-26','2026-09-30'],['2026-10-24','2026-10-28']].map(([start,end],i)=>({id:'test-'+i,start,end,kind:'period'}));
   });
  });
 }
 await page.goto(url);
 return page;
}
async function settings(page){
 await page.locator('#tabs [data-tab=Tools]').click();
 await page.getByRole('button',{name:'Settings',exact:true}).click();
}
try{
 const a=await pageFor('owner',true);
 await settings(a);
 const form=a.locator('.loom-daily-insight-reminder').filter({hasText:'Period and cycle estimates'});
 for(const text of ['Log my mood','Period and cycle estimates','Daily Games']){
  const check=form.getByRole('checkbox',{name:text});assert.equal(await check.isChecked(),false);await check.check();
 }
 await form.getByLabel('Reminder time').fill('18:30');
 await form.getByRole('button',{name:'Save reminders'}).click();
 await form.getByText('Reminder preferences saved.').waitFor();
 assert.deepEqual(await a.evaluate(()=>window.__plans.at(-1)),['owner','18:30',day,3,0,`${day}:4,2026-11-21:8`]);
 await a.evaluate(mask=>window.loomOpenLogReminder(mask),b.before|b.mood|b.games);
 await a.getByRole('heading',{name:'Period estimate',exact:true}).waitFor();
 await a.getByRole('button',{name:'Log mood',exact:true}).click();
 await a.locator('.checkin-page').waitFor();

 const ember=await pageFor('partner',true);
 await ember.waitForFunction(()=>/period/i.test(document.querySelector('main')?.innerText||''));
 await settings(ember);
 const emberForm=ember.locator('.loom-daily-insight-reminder').filter({hasText:'Shared cycle updates'});
 for(const text of ['Log my mood','Shared cycle updates','Daily Games'])await emberForm.getByRole('checkbox',{name:text}).check();
 await emberForm.getByRole('button',{name:'Save reminders'}).click();
 await emberForm.getByText('Reminder preferences saved.').waitFor();
 assert.deepEqual(await ember.evaluate(()=>window.__plans.at(-1)),['partner','19:00',day,3,0,`${day}:128`]);
 await ember.evaluate(mask=>window.loomOpenLogReminder(mask),b.sharedPeriod|b.mood|b.games);
 await ember.getByRole('heading',{name:'Shared period update',exact:true}).waitFor();
 await ember.getByRole('button',{name:'Log mood',exact:true}).click();
 const edit=ember.getByRole('dialog',{name:'Your private mood'});
 await edit.getByRole('radio').first().check();
 await edit.getByRole('button',{name:'Save mood'}).click();
 assert.equal((await ember.evaluate(()=>window.__plans.at(-1)))[4],b.mood);
 await ember.evaluate(()=>{
  const key='loom-partner-reader-v1';localStorage.removeItem(key);
  dispatchEvent(new StorageEvent('storage',{key}));
 });
 assert.equal((await ember.evaluate(()=>window.__plans.at(-1)))[5],'');

 const web=await pageFor('owner',false);await settings(web);
 assert.equal(await web.getByRole('button',{name:'Save reminders'}).count(),0);
 assert.deepEqual(errors,[]);
 console.log('Pia, Ember, and web reminder flows passed with local dates and simulated Android bridge/partner data.');
}finally{await browser.close()}
