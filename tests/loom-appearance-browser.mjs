import {createRequire} from 'node:module';
const {chromium:pw}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {completeWelcomeName} from './setup-browser-fixture.mjs';
const browser=await pw.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const out=process.env.LOOM_PREVIEW_DIR||'deliverables/appearance-qa';await mkdir(out,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.LOOM_TEST_URL||'http://127.0.0.1:4176/',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('.loom-welcome-dock',{timeout:25000});
 await completeWelcomeName(s=>page.evaluate(s));await page.getByText('Skip setup',{exact:true}).click();
 await page.waitForSelector('#main[data-page=Today]');
 await page.locator('#tabs').getByText('Tools',{exact:true}).click();await page.getByText('Settings',{exact:true}).click();
 await page.getByRole('button',{name:'Open appearance studio'}).click();
 const dialog=page.getByRole('region',{name:'Appearance studio'});await dialog.waitFor();assert.equal(await page.locator('#main').getAttribute('data-page'),'Appearance');assert.equal(await page.locator('dialog[open]').count(),0);assert.ok(await page.locator('#tabs').isHidden());
 await page.locator('.scenery-option[data-scene=paper-garden]').click();
 await page.waitForTimeout(250);
 await page.screenshot({path:out+'/Full page - light.png'});await dialog.getByRole('button',{name:'Browse all'}).click();
 const verify=async()=>{
  return page.evaluate(()=>{
   const d=document.querySelector('.scenery-editor'),body=d.querySelector('.scenery-editor-body');
   const tiles=[...d.querySelectorAll('.scenery-option')].map(x=>{const r=x.getBoundingClientRect(),copy=x.querySelector('.scenery-option-desc').getBoundingClientRect(),sw=x.querySelector('.scenery-swatch').getBoundingClientRect();return {id:x.dataset.scene,overflow:copy.bottom>r.bottom+1||copy.right>r.right+1,sw:sw.height}});
   return {width:d.clientWidth,bodyWidth:body.clientWidth,bodyScroll:body.scrollWidth,tiles,footer:d.querySelector('footer').getBoundingClientRect().bottom,viewport:innerHeight};
  });
 };
 let v=await verify();console.log('390 layout',JSON.stringify(v));assert.ok(v.tiles.length===18&&v.tiles.every(x=>!x.overflow&&x.sw>=60));assert.ok(v.bodyScroll<=v.bodyWidth+1);assert.ok(v.footer<=v.viewport+1);
 const stored=await page.evaluate(()=>localStorage.getItem('loom-background-v1:owner'));
 await dialog.getByRole('button',{name:'Pixel & ASCII',exact:true}).click();assert.equal(await dialog.locator('.scenery-option').count(),5);
 await dialog.locator('.scenery-option[data-scene=ascii-tide]').click();
 assert.equal(await page.evaluate(()=>localStorage.getItem('loom-background-v1:owner')),stored);
 await dialog.locator('.scenery-editor-body').evaluate(e=>e.scrollTop=0);await page.waitForTimeout(250);await page.screenshot({path:out+'/Full page - library.png'});
 await dialog.getByRole('button',{name:'Apply appearance'}).click();await dialog.waitFor({state:'hidden'});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('loom-background-v1:owner')).mode),'ascii-tide');
 assert.equal(await page.evaluate(()=>document.querySelector('#app').dataset.sceneryFinish),'auto');
 await page.locator('#tabs').getByText('Today',{exact:true}).click();await page.waitForTimeout(250);await page.screenshot({path:out+'/Today - glass cards.png'});
 await page.locator('#tabs').getByText('Tools',{exact:true}).click();await page.getByText('Settings',{exact:true}).click();
 await page.locator('select[name=theme]').selectOption('dark');await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
 await page.getByRole('button',{name:'Open appearance studio'}).click();await dialog.waitFor();await page.locator('.scenery-option[data-scene=paper-garden]').click();
 await page.locator('.scenery-editor-body').evaluate(e=>e.scrollTop=0);await page.waitForTimeout(250);await page.screenshot({path:out+'/Full page - dark.png'});
 await dialog.getByRole('button',{name:'Fine-tune',exact:true}).click();
 await dialog.locator('.scenery-advanced').scrollIntoViewIfNeeded();await page.waitForTimeout(150);await page.screenshot({path:out+'/Full page - controls.png'});
 await dialog.getByRole('button',{name:'Backgrounds',exact:true}).click();await dialog.getByRole('button',{name:'Browse all'}).click();await page.setViewportSize({width:320,height:640});await dialog.locator('.scenery-editor-body').evaluate(e=>e.scrollTop=0);await page.waitForTimeout(200);
 v=await verify();console.log('320 layout',JSON.stringify(v));assert.ok(v.tiles.every(x=>!x.overflow&&x.sw>=60));assert.ok(v.bodyScroll<=v.bodyWidth+1);assert.ok(v.footer<=v.viewport+1);
 await page.screenshot({path:out+'/Full page - 320.png'});
 await dialog.getByRole('button',{name:'Cancel changes'}).click();await dialog.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('loom-background-v1:owner')).mode),'ascii-tide');
 console.log('PASS: full owner settings entry, 18 cards, dark + light, 320px and 390px layout, full-page route and back, filters, adaptive style, Apply/Cancel persistence. Page errors:',errors);
}finally{await browser.close()}
