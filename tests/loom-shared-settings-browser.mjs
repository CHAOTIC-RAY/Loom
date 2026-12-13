import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {getCode,newShare} from '../app/partner-crypto.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const base=new URL(process.env.LOOM_TEST_URL||'http://127.0.0.1:4228/');
const expected=['Preferences','Privacy & data','AI & device','About Loom'];
const errors=[];
async function open(role,width,theme='light'){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width<700,hasTouch:width<700,
  serviceWorkers:'block',colorScheme:theme,reducedMotion:'reduce'});
 const page=await context.newPage();page.setDefaultTimeout(8000);page.on('pageerror',error=>errors.push(error.message));
 const sent=[];
 await page.route('**/api/**',route=>{sent.push(route.request().postData()||'');return route.fulfill({status:503,json:{error:'synthetic relay offline'}});});
 if(role==='ember'){
  await page.addInitScript(code=>localStorage.setItem('loom-partner-reader-v1',code),getCode(newShare()));
 }else{
  await page.goto(new URL('manifest.webmanifest',base).href);
  await page.evaluate(async()=>{const storage=await import('/storage.js');await storage.dismissWelcomeTour();await storage.transact(journal=>journal.settings.profile={goals:[],pillTracking:null,context:[],checkinStyle:null,completed:true});});
 }
 await page.goto(base.href);
 await page.locator('#tabs [data-tab=Tools]').click();
 await page.locator('[data-tool=settings]').click();
 const settings=page.locator('.loom-settings');
 await settings.waitFor();
 return {page,context,settings,sent};
}
try{
 for(const [width,theme] of [[320,'light'],[390,'light'],[1280,'dark']]){
  const styles=[];
  for(const role of ['pia','ember']){
   const {page,context,settings,sent}=await open(role,width,theme);
   await page.evaluate(()=>document.fonts.ready);
   assert.deepEqual(await settings.locator('.settings-group-heading h2').allTextContents(),expected);
   assert.deepEqual(await settings.getByRole('link').allTextContents(),expected);
   const appearance=settings.locator('.settings-section').filter({has:page.getByRole('heading',{name:'Appearance',exact:true})});
   const themeSelect=settings.getByLabel('Theme');
   assert.deepEqual(await themeSelect.locator('option').allTextContents(),['Use device setting','Light','Dark']);
   const version=settings.getByRole('heading',{name:'Version and updates',exact:true});
   assert.equal(await version.count(),1);
   assert.equal(await settings.getByRole('button',{name:'Check for updates',exact:true}).count(),1);
   assert.equal(await settings.getByRole('button',{name:'Partner sharing',exact:true}).count(),Number(role==='pia'));
   assert.equal(await settings.getByText('Back up or restore a received connection',{exact:true}).count(),Number(role==='ember'));
   assert.equal(await settings.getByLabel('Character expression').count(),0);
   assert.equal(await settings.getByRole('heading',{name:'Journal data',exact:true}).count(),Number(role==='pia'));
   assert.equal(await page.locator('html').evaluate(el=>el.scrollWidth),width);
   styles.push(await appearance.evaluate(el=>{
    const heading=el.closest('.loom-settings').querySelector('h1'), row=el.querySelector('button');
    const values=(target,props)=>props.map(key=>getComputedStyle(target)[key]);
    return [values(el,['padding','borderRadius','display']),values(heading,['fontSize','lineHeight']),values(row,['minHeight','fontSize'])];
   }));
   if(process.env.LOOM_SETTINGS_SHOTS&&width===390)await page.screenshot({path:process.env.LOOM_SETTINGS_SHOTS+'/Loom Settings - '+role+'.png'});
   await settings.getByRole('link',{name:'Privacy & data'}).focus();
   await page.keyboard.press('Enter');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'settings-privacy');
   assert.equal(await page.evaluate(()=>location.hash),'');
   await themeSelect.selectOption('dark');
   await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
   const reduce=settings.getByRole('button',{name:'Reduce motion'});
   await reduce.click();
   await page.waitForFunction(()=>document.documentElement.dataset.reduced==='true');
   const discreet=settings.getByRole('button',{name:'Discreet Home'});
   await discreet.click();
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('.loom-settings button')).some(el=>el.textContent==='Discreet Home'&&el.getAttribute('aria-pressed')==='true'));
   if(role==='ember'){
    const storage=await page.evaluate(()=>JSON.parse(localStorage.getItem('loom-partner-preferences-v1')));
    assert.equal(storage.discreet,true);assert.equal(storage.reduced,true);
    await settings.getByText('Connection options',{exact:true}).click();
    await settings.getByRole('button',{name:'Disconnect and return to my Loom'}).waitFor();
   }else{
    const storage=await page.evaluate(async()=> (await (await import('/storage.js')).read()).settings);
    assert.equal(storage.discreet,true);assert.equal(storage.reduced,true);
   }
   await settings.getByRole('button',{name:'Back to Tools'}).click();
   await page.locator('[data-tool=settings]').waitFor();
   if(role==='ember'&&width===390){
    // Reject legacy selection, then log privately from Today and test the actual drawn expression.
    await page.evaluate(()=>localStorage.setItem('loom-partner-bud-expression','Joyful'));
    await page.reload();
    const avatar=page.locator('.ember-today-avatar');
    await avatar.waitFor();
    await page.waitForFunction(()=>document.querySelector('.ember-today-avatar')?.dataset.expression==='Tender');
    const getMood=()=>page.getByRole('dialog',{name:'Your private mood'});
    await page.getByRole('button',{name:'Log my mood',exact:true}).click();
    await getMood().getByRole('radio',{name:'Worried',exact:true}).check();
    await getMood().getByRole('button',{name:'Save mood'}).click();
    await avatar.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('.ember-today-avatar')?.dataset.expression==='Worried');
    assert.equal(await page.evaluate(()=>{
     const key=Object.keys(localStorage).find(k=>k.startsWith('loom-partner-private-mood:'));
     return JSON.parse(localStorage.getItem(key))?.mood;
    }),'Worried');
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('.ember-today-avatar')?.dataset.expression==='Worried');
    await page.locator('.ember-today').getByRole('button',{name:'Ask Ember',exact:true}).click();
    await page.getByRole('dialog',{name:'Ask Ember'}).getByRole('button',{name:'Log my mood',exact:true}).click();
    assert.equal(await getMood().getByRole('radio',{name:'Worried',exact:true}).isChecked(),true);
    await getMood().getByRole('button',{name:'Clear today’s mood',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('.ember-today-avatar')?.dataset.expression==='Tender');
    assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('loom-partner-private-mood:'))),false);
    const currentRelay=await page.evaluate(()=>localStorage.getItem('loom-partner-reader-v1'));
    const {slot}=(await import('../app/partner-crypto.js')).parseCode(currentRelay);
    await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({day:'2020-01-01',mood:'Joyful'})),'loom-partner-private-mood:'+slot);
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('.ember-today-avatar')?.dataset.expression==='Tender');
    assert.ok(sent.length>0);
    assert.doesNotMatch(sent.join(' '),/Worried|Joyful|private-mood/);
    console.log('Ember follows today’s private mood, persists after reload, and resets when cleared');
   }
   await context.close();
  }
  assert.deepEqual(styles[0],styles[1],width+'px uses identical settings styles');
  console.log(width+'px '+theme+': the same Settings component, options, spacing and keyboard navigation for Pia and Ember');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
