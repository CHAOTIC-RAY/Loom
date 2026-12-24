import {createRequire} from 'node:module';
const {chromium:pw}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
import assert from 'node:assert/strict';
import {completeWelcomeName} from './setup-browser-fixture.mjs';
const browser=await pw.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const out=process.env.LOOM_PREVIEW_DIR||'deliverables/notepad-qa';await (await import('node:fs/promises')).mkdir(out,{recursive:true});
const base=process.env.LOOM_TEST_URL||'http://127.0.0.1:4176/';
let writes=[],blocked=false;
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',async r=>{
 const url=r.request().url();
 if(!url.startsWith(base))return r.abort();
 if(!url.includes('/api/'))return r.continue();
 const request=r.request();
 if(url.includes('/api/partner-share')&&request.method()==='POST'){
  const body=request.postDataJSON();
  if(body.action==='book-index')return r.fulfill({json:{index:{}}});
  if(body.action==='book-write'){if(blocked)return r.fulfill({status:503,json:{error:'offline'}});writes.push(body);return r.fulfill({json:{revision:Number(body.ciphertext.split('.')[1])+1}})}
  if(body.action==='publish')return r.fulfill({json:{ok:true}});
 }
 return r.fulfill({status:503,json:{error:'Test fixture offline'}});
});

const view=()=>page.locator('.daily-book-page');
const note=()=>view().getByRole('textbox',{name:'My daily note'});
const back=async()=>{await view().getByRole('button',{name:'Back',exact:true}).click();await view().waitFor({state:'hidden'})};
const shared=async()=>{await page.getByRole('button',{name:'Open shared daily notepad'}).click();await note().waitFor();assert.equal(await view().getByRole('heading',{name:'Shared notebook'}).count(),1);assert.equal(await view().getByRole('switch').count(),0);assert.equal(await view().getByRole('button',{name:'Together',exact:true}).count(),0)};
const privatePage=async()=>{await page.locator('#tabs').getByRole('button',{name:'Journal',exact:true}).click();await page.getByRole('button',{name:'Open private daily notepad'}).click();await note().waitFor();assert.equal(await view().getByRole('heading',{name:'Private notebook'}).count(),1)};
const ownerHome=async()=>{await back();await page.waitForSelector('#main[data-page=Today],#main[data-page=Journal]',{timeout:10000});if(await page.locator('#main').getAttribute('data-page')==='Journal')await page.locator('#tabs').getByRole('button',{name:'Today',exact:true}).click();await page.getByRole('button',{name:'Open shared daily notepad'}).waitFor()};
try{
 await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForSelector('.loom-welcome-dock',{timeout:25000});await completeWelcomeName(s=>page.evaluate(s));await page.getByText('Skip setup',{exact:true}).click();await page.waitForSelector('#main[data-page=Today]');
 await page.getByRole('button',{name:'Open shared daily notepad'}).waitFor();
 assert.ok(await page.evaluate(()=>[...document.querySelector('#main').children].indexOf(document.querySelector('.daily-book-card'))<[...document.querySelector('#main').children].indexOf(document.querySelector('.bloom-garden'))));
 await page.screenshot({path:out+'/12 - Final C Home owner.png'});
 await shared();await note().fill('My unlinked draft.');await view().getByText('Saved on this device.',{exact:true}).waitFor();
 assert.equal(await view().getByRole('button',{name:'Connect to share'}).isDisabled(),true);
 await page.screenshot({path:out+'/13 - Final C unlinked draft.png'});
 await back();await privatePage();await note().fill('My private personal note.');await view().getByText('Saved on this device.',{exact:true}).waitFor();assert.equal(writes.length,0);
 await page.screenshot({path:out+'/14 - Final C private notebook.png'});
 await ownerHome();await shared();assert.equal(await note().inputValue(),'My unlinked draft.');
 await back();
 const p=await page.evaluate(async()=>{
  const {newShare,getCode}=await import('/partner-crypto.js'),{bookStorage}=await import('/storage.js'),{dateKey,shift}=await import('/model.js');
  const p={...newShare(),published:true,startedAt:Date.now(),consentId:crypto.randomUUID()};
  localStorage.setItem('loom-partner-publisher-v1',JSON.stringify(p));
  localStorage.setItem('loom-partner-auto-consent-v2',JSON.stringify({slot:p.slot,id:p.consentId,energy:false}));
  const day=dateKey(),yesterday=shift(day,-1);
  await bookStorage('owner',p.slot+':'+day+'.partner',{page:{prompt:0,text:'The little moments with you are my favourite. Thank you for making today so lovely.',photos:[]},revision:1,dirty:false});
  await bookStorage('owner','personal:'+yesterday+'.owner',{page:{prompt:0,text:'Yesterday privately remembered.',photos:[]},revision:0,dirty:true});
  await bookStorage('owner',p.slot+':'+yesterday+'.owner',{page:{prompt:0,text:'Yesterday together.',photos:[]},revision:1,dirty:false});
  return {slot:p.slot,code:getCode(p),day};
 });
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('#main[data-page=Today]');
 await shared();assert.equal(await note().inputValue(),'');
 await view().getByRole('button',{name:'Use unlinked draft'}).click();assert.equal(await note().inputValue(),'My unlinked draft.');
 assert.equal(writes.length,0);
 assert.ok(!(await note().inputValue()).includes('private personal'));
 await note().fill('I loved our little walk this evening. Let’s find a quiet café next weekend.');
 await view().getByText('Saved on this device.',{exact:true}).waitFor();assert.equal(writes.length,0);
 await note().evaluate(e=>e.blur());await page.waitForTimeout(400);
 await page.screenshot({path:out+'/15 - Final C shared notebook.png'});
 const share=view().getByRole('button',{name:'Save & share',exact:true});assert.equal(await share.isDisabled(),false);
 blocked=true;await share.click();await view().getByText(/Could not share. Your draft stays/).waitFor();assert.equal(writes.length,0);assert.match(await note().inputValue(),/little walk/);
 blocked=false;await share.click();await view().getByText('Page saved and shared.',{exact:true}).waitFor();assert.equal(writes.length,1);assert.ok(!JSON.stringify(writes).includes('little walk'));assert.ok(!JSON.stringify(writes).includes('private personal'));
 await page.screenshot({path:out+'/16 - Final C page saved shared.png'});
 await view().getByRole('button',{name:'Past pages',exact:true}).click();await view().locator('.book-entry summary').first().waitFor();
 assert.equal(await view().getByText('Yesterday privately remembered.',{exact:true}).count(),0);
 await ownerHome();await privatePage();assert.equal(await note().inputValue(),'My private personal note.');
 await view().getByRole('button',{name:'Past pages',exact:true}).click();await view().locator('.book-entry summary').first().click();await view().getByText('Yesterday privately remembered.',{exact:true}).waitFor();assert.equal(await view().getByText('Yesterday together.',{exact:true}).count(),0);
 await ownerHome();await shared();await page.setViewportSize({width:320,height:640});await page.waitForTimeout(350);assert.ok(await view().evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.screenshot({path:out+'/17 - Final C 320px.png'});
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>document.documentElement.dataset.theme='dark');await page.waitForTimeout(400);await page.screenshot({path:out+'/18 - Final C dark.png'});
 await back();
 const partner=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 partner.on('pageerror',e=>errors.push('partner: '+e.message));
 await partner.route('**/*',async r=>{
  if(!r.request().url().startsWith(base))return r.abort();
  if(!r.request().url().includes('/api/'))return r.continue();
  const body=r.request().postDataJSON();
  if(body?.action==='book-index')return r.fulfill({json:{index:{}}});
  if(body?.action==='book-write'){writes.push(body);return r.fulfill({json:{revision:Number(body.ciphertext.split('.')[1])+1}})}
  return r.fulfill({status:503,json:{error:'Offline fixture'}});
 });
 await partner.addInitScript(code=>localStorage.setItem('loom-partner-reader-v1',code),p.code);
 await partner.goto(base,{waitUntil:'domcontentloaded'});await partner.waitForSelector('#main[data-page=PartnerToday]');
 assert.ok(await partner.evaluate(()=>{const x=document.querySelector('.ember-today');return [...x.children].indexOf(x.querySelector('.daily-book-card'))<[...x.children].indexOf(x.querySelector('.ember-energy-card'))}));
 await partner.screenshot({path:out+'/19 - Final C partner Home.png'});
 await partner.getByRole('button',{name:'Open shared daily notepad'}).click();await partner.getByRole('textbox',{name:'My daily note'}).fill('A partner sample page.');
 await partner.getByText('Saved on this device.',{exact:true}).waitFor();assert.equal(writes.length,1);assert.equal(await partner.getByRole('switch').count(),0);
 await partner.getByRole('button',{name:'Save & share',exact:true}).click();await partner.getByText('Page saved and shared.',{exact:true}).waitFor();assert.equal(writes.length,2);
 await partner.screenshot({path:out+'/20 - Final C partner shared page.png'});
 await partner.getByRole('button',{name:'Back',exact:true}).click();await partner.waitForSelector('#main[data-page=PartnerToday]');
 assert.deepEqual(errors,[]);console.log('PASS owner and partner explicit save/share, unlinked draft persists, local private pages never transmitted, linked share retry after failure, no toggles, separate archive, mobile widths, back navigation; no browser errors.');
}catch(e){console.log('DOM',await page.locator('#main').getAttribute('data-page').catch(()=>null),await page.locator('#tabs').evaluate(e=>({hidden:e.hidden,text:e.innerText})).catch(()=>null),'ERRORS',errors);await page.screenshot({path:out+'/debug-c.png'}).catch(()=>{});throw e}finally{await browser.close()}
