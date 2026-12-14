import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {newShare,getCode} from '../app/partner-crypto.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const url=process.env.LOOM_TEST_URL||'http://127.0.0.1:4219/';
const errors=[];
let root;
async function setup(role,width){
 const c=await browser.newContext({viewport:{width,height:844},isMobile:width<600,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
 const p=await c.newPage();p.on('pageerror',err=>errors.push(err.message));
 await p.route('**/api/partner-share',r=>r.fulfill({status:200,json:{snapshot:null,markers:null}}));
 await p.goto(url+'manifest.webmanifest');
 await p.evaluate(async ({role,pair})=>{
  const api=await import('/storage.js');const {dateKey,shift}=await import('/model.js');
  await api.dismissWelcomeTour();
  await api.transact(d=>{d.settings.profile={completed:true,goals:[],context:[],pillTracking:null,checkinStyle:null}});
  if(role==='partner')localStorage.setItem('loom-partner-reader-v1',pair);
  else{
   localStorage.setItem('loom-streak-pets:v1:owner',JSON.stringify({collection:{active:'cat',owned:[{id:'cat',name:'Thimble',look:'original',stage:0,born:dateKey()}]}}));
   const days=Array.from({length:7},(_,i)=>shift(dateKey(),i-6));
   await new Promise((resolve,reject)=>{
    const request=indexedDB.open('loom-journal',1);
    request.onsuccess=()=>{const tx=request.result.transaction('state','readwrite');tx.objectStore('state').put(days,'petals-v1');tx.oncomplete=resolve;tx.onerror=reject;};
    request.onerror=reject;
   });
  }
 },{role,pair:getCode(newShare())});
 await p.goto(url);await p.locator('[data-tab=Tools]').waitFor();return p;
}
async function open(p){
 await p.locator('[data-tab=Tools]').click();await p.locator('[data-tool=home]').click();
 const nest=p.locator('.loom-home-pets');root=nest.locator('.loom-home');await root.waitFor();
 await p.getByRole('heading',{name:'The Nest',exact:true}).waitFor();
 assert.equal(await p.locator('#sheet').evaluate(n=>n.open),false);
 assert.equal(await p.locator('[data-tool=pets]').count(),0);
 assert.equal(await p.locator('#tabs').evaluate(n=>n.hidden),true);
 const bounds=await nest.boundingBox();
 assert.deepEqual([bounds.x,bounds.y,bounds.width,bounds.height], [0,0,p.viewportSize().width,p.viewportSize().height]);
}
async function read(p,key='owner'){
 return await p.evaluate(role=>JSON.parse(localStorage.getItem('loom-home-v1:'+role)),key);
}
try{
 const p=await setup('owner',390);
 await p.evaluate(()=>{
  window.LoomAndroid={
   setHomeWidgetScene(data){window.homeWidgetImage=data;return true}
  };
 });
 await p.evaluate(()=>window.loomHomeWidgetTrusted());
 await open(p);
 await p.locator('.loom-nest-streak').getByText('7 days').waitFor();
 await root.getByRole('button',{name:/Thimble.*View/}).click();
 await p.getByRole('heading',{name:'Thimble',exact:true}).waitFor();
 assert.ok(await p.evaluate(()=>window.loomBack()));
 await p.getByRole('heading',{name:'The Nest',exact:true}).waitFor();
 if(process.env.HOME_NEST_SHOT)await p.screenshot({path:process.env.HOME_NEST_SHOT});
 await root.getByRole('button',{name:'Decorate',exact:true}).click();
 assert.equal(await p.locator('html').evaluate(n=>n.scrollWidth),390);
 await root.getByRole('button',{name:'Tile hearth'}).click();
 await root.getByRole('status').getByText('Tile hearth unlocks at a 14-day Petals Streak.').waitFor();
 await root.getByRole('button',{name:'Finishes',exact:true}).click();
 await root.getByRole('button',{name:'Sage tiles'}).click();
 assert.equal((await read(p)).look.floor,'sage');
 await root.locator('input[type=color]').first().evaluate(n=>{n.value='#b7abc4';n.dispatchEvent(new Event('change',{bubbles:true}))});
 assert.equal((await read(p)).paint.floor,'#b7abc4');
 await root.getByRole('button',{name:'Residents',exact:true}).click();
 for(const label of ['Pia','Ember','Thimble'])assert.equal(await root.getByRole('button',{name:label,exact:true}).getAttribute('aria-pressed'),'true');
 await root.getByRole('button',{name:'Ember',exact:true}).click();
 assert.deepEqual((await read(p)).residents,['pia','cat']);
 await root.getByRole('button',{name:'Ember',exact:true}).click();
 await root.getByRole('button',{name:'Furniture',exact:true}).click();
 await root.getByRole('button',{name:'Tea table'}).click();
 await root.getByRole('button',{name:'Place Tea table',exact:true}).click();
 let table=(await read(p)).house.find(x=>x.kind==='table');
 assert.ok(table);
 await root.getByRole('button',{name:'Move right',exact:true}).click();
 assert.equal((await read(p)).house.find(x=>x.id===table.id).x,table.x+18);
 const board=root.locator('.loom-home-board'),b=await board.boundingBox();
 const tea=(await read(p)).house.find(x=>x.id===table.id);
 const xx=b.x+tea.x*b.width/600,yy=b.y+(tea.y-9)*b.height/340;
 await p.mouse.move(xx,yy);await p.mouse.down();await p.mouse.move(xx+32,yy+9,{steps:5});await p.mouse.up();
 assert.ok((await read(p)).house.find(x=>x.id===tea.id).x>tea.x);
 await root.getByRole('button',{name:'Undo last Home edit',exact:true}).click();
 assert.equal((await read(p)).house.find(x=>x.id===tea.id).x,tea.x);
 await p.waitForFunction(()=>window.homeWidgetImage?.startsWith('data:image/jpeg;base64,/9j/'));
 const houseSnapshot=await p.evaluate(()=>homeWidgetImage);
 await root.getByRole('button',{name:'Garden',exact:true}).click();
 await root.getByRole('button',{name:'Lily pond'}).click();
 await root.getByRole('button',{name:'Place Lily pond'}).click();
 assert.equal(await root.getByRole('button',{name:'Widget',exact:true}).count(),0);
 await p.waitForFunction(prior=>window.homeWidgetImage?.startsWith('data:image/jpeg;base64,/9j/')&&window.homeWidgetImage!==prior,houseSnapshot);
 const img=await p.evaluate(()=>homeWidgetImage);
 assert.ok(img.length<180000);
 const dims=await p.evaluate(async url=>{const i=new Image();i.src=url;await i.decode();return [i.naturalWidth,i.naturalHeight]},img);
 assert.deepEqual(dims,[600,340]);
 if(process.env.HOME_WIDGET_SHOT)await writeFile(process.env.HOME_WIDGET_SHOT,Buffer.from(img.split(',')[1],'base64'));
 if(process.env.HOME_GARDEN_SHOT)await p.screenshot({path:process.env.HOME_GARDEN_SHOT});
 await root.getByRole('button',{name:'Room',exact:true}).click();
 if(process.env.HOME_HOUSE_SHOT)await p.screenshot({path:process.env.HOME_HOUSE_SHOT});
 await p.reload();
 await p.locator('[data-tab=Tools]').waitFor();
 assert.equal(await p.evaluate(()=>window.loomHomeWidgetOpen()),true);
 await root.waitFor();
 assert.equal((await read(p)).paint.floor,'#b7abc4');
 assert.ok((await read(p)).garden.some(q=>q.kind==='pond'));
 assert.equal(await p.evaluate(()=>window.loomBack()),true);
 await p.locator('#main[data-page=Tools]').waitFor();
 const q=await setup('partner',320);await open(q);
 await root.getByRole('button',{name:'Decorate',exact:true}).click();
 assert.equal(await q.locator('html').evaluate(n=>n.scrollWidth),320);
 await root.getByRole('button',{name:'Lily pond'}).count().then(n=>assert.equal(n,0));
 await root.getByRole('button',{name:'Garden',exact:true}).click();
 await root.getByRole('button',{name:'Lily pond'}).click();
 await root.getByRole('status').getByText('Lily pond unlocks at a 7-day Petals Streak.').waitFor();
 assert.equal((await read(q,'partner')).garden.some(item=>item.kind==='pond'),false);
 await q.evaluate(()=>history.back());
 await q.locator('#main[data-page=PartnerTools]').waitFor();
 if(process.env.HOME_WIDGET_DEFAULT){
  const photo=await q.evaluate(async()=>{
   const [{paintHome},{loadHomeResidents},{readHome}]=await Promise.all([import('/loom-home-paint.js'),import('/loom-home-resident-pixels.js'),import('/loom-home-model.js')]);
   const people=await loadHomeResidents([{id:'pia',src:'./assets/home-residents/pia.png',pixelArt:true},{id:'ember',src:'./assets/home-residents/ember.png',pixelArt:true}]);
   const c=document.createElement('canvas');c.width=600;c.height=340;
   paintHome(c.getContext('2d'),readHome(null),'house',people,{widget:true});
   return c.toDataURL('image/webp',.92);
  });
  await writeFile(process.env.HOME_WIDGET_DEFAULT,Buffer.from(photo.split(',')[1],'base64'));
 }
 assert.deepEqual(errors,[]);
 console.log('Home UI: owner 390px and partner 320px; unlocked/locked styles, custom tint, placement, drag, arrows, undo, named pet, separate areas, automatic widget JPEG refresh without any Widget tab and return, persisted scenes.');
}finally{await browser.close();}
