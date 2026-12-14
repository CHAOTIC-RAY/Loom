import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {newShare,getCode,parseCode,encryptUpdate} from '../app/partner-crypto.js';
import {datesAccess} from '../app/loom-partner-dates-client.js';
import {makeGardenPath,makePetalLoops,rotatePath} from '../app/loom-quiet-games.js';
import {pairsForRound} from '../app/loom-puzzle-levels.js';
import {dailyQuietGame} from '../app/loom-daily-games-model.js';
import {pigmentDay,pigmentPalette,pigmentResult} from '../app/loom-petal-pigments-model.js';
import {handlePartnerShare,PartnerShare} from '../server/partner-share.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.LOOM_TEST_URL||'http://127.0.0.1:4237/';
const origin=new URL(url).origin;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox']});
const pair=newShare(),code=getCode(pair),secret=await datesAccess(parseCode(code));
const today=Date.parse(pigmentDay());
const day=Array.from({length:8},(_,i)=>pigmentDay(new Date(today+i*86400000))).find(d=>dailyQuietGame(d).id==='pigment');
let fixed=new Date(Date.parse(day)+12*3600000);
Date.now=()=>fixed.getTime();
const db=new Map(),g=structuredClone;
let lock=Promise.resolve();
const worker=new PartnerShare({storage:{get:k=>g(db.get(k)),put:(k,v)=>db.set(k,g(v)),setAlarm:()=>{},deleteAll:()=>db.clear()},blockConcurrencyWhile(fn){const v=lock.then(fn);lock=v.catch(()=>{});return v;}});
const env={LOOM_PARTNER_RATE:{limit:async()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:k=>k,get:()=>worker}};
const seen=[],errors=[];
const api=(p)=>handlePartnerShare(new Request(origin+'/api/partner-share',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(p)}),env);
const ownerReq=(action,fields)=>api({action,owner:pair.owner,slot:pair.slot,...fields});
await ownerReq('publish',{protocol:2,...await encryptUpdate(pair,{v:2,day,cycleDay:2,stage:'period-recorded',energy:'Low'})});
await ownerReq('dates-init',{ciphertext:secret});
const consentId='f0000000-0000-4000-8000-000000000000';
async function pageFor(role,viewport,colorScheme,reducedMotion){
 const context=await browser.newContext({viewport,colorScheme,reducedMotion,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const page=await context.newPage();await page.clock.setFixedTime(fixed);page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/api/**',async route=>{
  if(new URL(route.request().url()).pathname!=='/api/partner-share')return route.fulfill({status:404});
  const data=route.request().postDataJSON(); seen.push([role,data.action]);
  const response=await api(data);return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
 });
 if(role==='owner'){
  await page.goto(new URL('manifest.webmanifest',url).href);
  await page.evaluate(async({pair,consentId,colorScheme})=>{
   localStorage.setItem('loom-partner-publisher-v1',JSON.stringify({...pair,consentId,published:true,startedAt:Date.now()}));
   localStorage.setItem('loom-partner-auto-consent-v2',JSON.stringify({id:consentId,slot:pair.slot,energy:false}));
   const store=await import('/storage.js');
   await store.dismissWelcomeTour();await store.transact(d=>{d.settings.profile={completed:true,goals:[],context:[],pillTracking:null,checkinStyle:null};d.settings.theme=colorScheme;});
  },{pair,consentId,colorScheme});
 }else await page.addInitScript(({code,colorScheme})=>{
  localStorage.setItem('loom-partner-reader-v1',code);localStorage.setItem('loom-partner-theme',colorScheme);
 },{code,colorScheme});
 await page.goto(url);
 await page.locator('#tabs [data-tab=Tools]').click({timeout:6500}).catch(async e=>{throw Error(role+' '+errors.join(' | ')+' '+(await page.locator('body').innerText()).slice(0,600),{cause:e});});
 assert.equal(await page.locator('[data-tool=daily]').count(),0);
 await page.getByRole('button',{name:'Quiet Games',exact:true}).waitFor();
 await page.locator('#tabs [data-tab=Today]').click();
 await page.getByRole('button',{name:'Daily Games',exact:true}).click();
 const game=dailyQuietGame(pigmentDay(fixed));
 await page.getByRole('button',{name:new RegExp(game.title)}).waitFor();
 assert.equal(await page.locator('.quiet-games-choice').count(),1);
 await page.getByRole('button',{name:new RegExp(game.title)}).click();
 return {page,context};
}
async function fill(page,recipe){
 for(const [i,n] of recipe.entries())for(let j=0;j<n;j++)await page.locator('.pigment-color').nth(i).tap();
 await page.getByRole('button',{name:'Score color',exact:true}).tap();
}
try{
 const a=await pageFor('owner',{width:320,height:640},'light','no-preference');
 const b=await pageFor('partner',{width:390,height:844},'dark','reduce');
 const game=p=>p.locator('.petal-pigments');
 const goals=pigmentPalette(day).map(x=>x.drops);
 assert.equal(await a.page.locator('.pigment-target strong').innerText(),await b.page.locator('.pigment-target strong').innerText());
 const targetStyle=await a.page.locator('.pigment-target').evaluate(el=>({color:getComputedStyle(el).backgroundColor, text:el.textContent}));
 assert.equal(targetStyle.color,'rgb('+pigmentPalette(day)[0].hex.match(/[a-f0-9]{2}/gi).map(x=>parseInt(x,16)).join(', ')+')');
 assert.ok(!targetStyle.text.includes('Your mix'));
 await a.page.waitForFunction(()=>Boolean(document.querySelector('.pigment-dish canvas')?.getContext('2d')));
 for(const {page,context} of [a,b]){
  assert.equal(await page.getByRole('button',{name:'Score color',exact:true}).isDisabled(),true);
  const info=await game(page).evaluate(el=>{
   const d=el.closest('dialog'),actions=el.querySelector('.pigment-actions').getBoundingClientRect();
   return {w:d.scrollWidth,c:d.clientWidth,bottom:actions.bottom,viewport:innerHeight};
  });
  assert.equal(info.w,info.c);
  assert.ok(info.bottom<=info.viewport,JSON.stringify(info));
  await page.locator('.pigment-color').nth(0).tap();await page.locator('.pigment-color').nth(1).tap();
  await page.getByRole('button',{name:'Undo',exact:true}).tap();
  assert.equal(await page.locator('.pigment-count').nth(1).innerText(),'0');
  await page.getByRole('button',{name:'Clear',exact:true}).tap();
 }
 const inkBounds=page=>page.locator('.pigment-dish canvas').evaluate(el=>{
  const {data}=el.getContext('2d').getImageData(0,0,el.width,el.height);
  let area=0,top=el.height; const hues=new Set();
  for(let i=3;i<data.length;i+=4)if(data[i]>205){
   area++;top=Math.min(top,Math.floor((i-3)/4/el.width));
   const r=data[i-3],g=data[i-2],b=data[i-1];hues.add(r>b+65?'warm':b>r+65?'cool':g>r+65?'green':'other');
  }
  return {area,top,hues:[...hues]};
 });
 const record=process.env.LOOM_PIGMENT_RECORD, frames=[];
 let cast;
 if(record){
  await mkdir(record,{recursive:true});
  cast=await a.context.newCDPSession(a.page);
  cast.on('Page.screencastFrame',event=>{
   frames.push([event.metadata.timestamp,Buffer.from(event.data,'base64')]);
   void cast.send('Page.screencastFrameAck',{sessionId:event.sessionId}).catch(()=>{});
  });
  await cast.send('Page.startScreencast',{format:'jpeg',quality:90,maxWidth:480,maxHeight:800,everyNthFrame:1});
  await a.page.waitForTimeout(400);
 }
 await a.page.locator('.pigment-color').nth(0).tap();
 assert.equal(await a.page.locator('.pigment-nozzle[data-nozzle="0"]').getAttribute('data-active'),'true');
 await a.page.waitForTimeout(205);
 assert.equal(await a.page.locator('.pigment-dish').getAttribute('data-pouring'),'true');
 const inFlight=await a.page.locator('.pigment-dish canvas').evaluate(el=>{
  const {data}=el.getContext('2d').getImageData(0,72,el.width,41);
  return Array.from({length:data.length/4},(_,i)=>i*4).some(i=>data[i]>data[i+2]+55&&data[i+3]>170);
 });
 assert.equal(inFlight,true,'red paint is visible between the nozzle and the jar');
 if(process.env.LOOM_PIGMENT_SHOTS)await a.page.screenshot({path:process.env.LOOM_PIGMENT_SHOTS+'/Loom - Paint dispenser - falling.png'});
 await a.page.locator('.pigment-color').nth(2).tap();
 await a.page.waitForTimeout(470);
 const low=await inkBounds(a.page);
 assert.ok(low.hues.includes('warm')&&low.hues.includes('cool'),JSON.stringify(low));
 for(let i=0;i<8;i++)await a.page.locator('.pigment-color').nth(1).tap();
 for(let i=0;i<11;i++)await a.page.locator('.pigment-color').nth(2).tap();
 await a.page.waitForTimeout(470);
 const partlyFull=await inkBounds(a.page);
 assert.ok(partlyFull.area>low.area*1.7&&partlyFull.top<low.top-12,JSON.stringify({low,partlyFull}));
 if(process.env.LOOM_PIGMENT_SHOTS)await a.page.screenshot({path:process.env.LOOM_PIGMENT_SHOTS+'/Loom - Paint tin - poured.png'});
 await a.page.getByRole('button',{name:'Mix',exact:true}).tap();
 assert.equal(await a.page.locator('.pigment-dish').getAttribute('data-mixing'),'true');
 await a.page.waitForTimeout(1020);
 if(process.env.LOOM_PIGMENT_SHOTS)await a.page.screenshot({path:process.env.LOOM_PIGMENT_SHOTS+'/Loom - Paint tin - mixed.png'});
 if(cast){
  await a.page.waitForTimeout(550);
  await cast.send('Page.stopScreencast');
  const intro=frames[0]?.[0];
  assert.ok(frames.length>30&&Number.isFinite(intro),'preview includes motion frames');
  const sorted=frames.filter((item,i)=>i===0||item[0]>frames[i-1][0]);
  const lines=[];
  for(const [i,[t,bytes]] of sorted.entries()){
   const file='paint-'+String(i).padStart(4,'0')+'.jpg';await writeFile(record+'/'+file,bytes);
   lines.push("file '"+file+"'","duration "+Math.max(.015,sorted[i+1]?sorted[i+1][0]-t:.8));
  }
  lines.push(lines[lines.length-2]);await writeFile(record+'/frames.txt',lines.join('\n')+'\n');
 }
 await a.page.getByRole('button',{name:'Clear',exact:true}).tap();
 // Practice is nested under Quiet Games, never a tab or a shared score.
 await b.page.getByRole('button',{name:'Back to Daily Games'}).click();
 await b.page.keyboard.press('Escape');
 await b.page.locator('#tabs [data-tab=Tools]').click();
 await b.page.getByRole('button',{name:'Quiet Games',exact:true}).click();
 await b.page.getByRole('button',{name:/Petal Pigments/}).click();
 assert.equal(await b.page.getByRole('button',{name:'Practice',exact:true}).count(),0);
 for(let i=0;i<3;i++)await fill(b.page,[1,0,1,0,0]);
 await b.page.getByRole('button',{name:'Next palette',exact:true}).waitFor();
 assert.equal(seen.filter(x=>x[1]==='pigment-submit').length,0);
 await b.page.getByRole('button',{name:'Back to all games'}).click();
 await b.page.keyboard.press('Escape');
 await b.page.locator('#tabs [data-tab=Insights]').click();
 await b.page.getByText('No daily challenges finished in the last 7 days.').waitFor();
 await b.page.locator('#tabs [data-tab=Today]').click();
 await b.page.getByRole('button',{name:'Daily Games',exact:true}).click();
 await b.page.getByRole('button',{name:/Petal Pigments/}).click();
 for(const recipe of goals)await fill(a.page,recipe);
 await a.page.getByText('Score synced. Waiting for your partner to finish.',{exact:true}).waitFor();
 assert.equal(await a.page.getByRole('heading',{name:'Partner score'}).count(),0);
 assert.equal(seen.filter(x=>x[0]==='owner'&&x[1]==='pigment-submit').length,1);
 const yours=[[1,0,0,0,0],[0,1,0,1,0],[0,0,2,1,0]];
 for(const recipe of yours)await fill(b.page,recipe);
 for(const {page} of [a,b])await page.getByRole('heading',{name:'Partner score'}).waitFor({timeout:20000});
 assert.equal(await a.page.locator('.pigment-comparison .pigment-total strong').innerText(),String(pigmentResult(day,yours).total));
 assert.equal(await b.page.locator('.pigment-comparison .pigment-total strong').innerText(),'300');
 if(process.env.LOOM_PIGMENT_SHOTS)await b.page.screenshot({path:process.env.LOOM_PIGMENT_SHOTS+'/Loom - Petal Pigments - partner score.png'});
 await a.page.getByRole('button',{name:'Back to Daily Games'}).click();
 await a.page.getByRole('button',{name:/Petal Pigments/}).click();
 await a.page.getByRole('heading',{name:'Partner score'}).waitFor();
 assert.equal(seen.filter(x=>x[1]==='pigment-submit').length,2);
 for(const {page} of [a,b]){
  await page.getByRole('button',{name:'Back to Daily Games'}).click();
  await page.keyboard.press('Escape');
  const card=page.locator('[data-daily-game-card=today]');
  await card.getByText('Petal Pigments · Completed',{exact:true}).waitFor();
  await page.locator('#tabs [data-tab=Insights]').click();
  const insights=page.locator('[data-daily-game-card=insights]');
  await insights.getByText('1 of 7 daily challenges finished.',{exact:true}).waitFor();
  await insights.getByText('Petal Pigments',{exact:true}).waitFor();
  assert.equal(await insights.getByText('Partner score').count(),0);
 }
 await a.context.close();await b.context.close();
 const base=Date.parse(day);
 for(const id of ['loops','path','pairs']){
  const stamp=Array.from({length:8},(_,i)=>pigmentDay(new Date(base+(i+1)*86400000))).find(date=>dailyQuietGame(date).id===id);
  fixed=new Date(Date.parse(stamp)+12*3600000);
  const ps=await pageFor('owner',{width:320,height:640},'light','reduce');
  const pt=await pageFor('partner',{width:390,height:844},'dark','reduce');
  const challenge=dailyQuietGame(stamp);
  const grid=p=>p.locator('.quiet-games-grid button');
  assert.deepEqual(await grid(ps.page).evaluateAll(xs=>xs.map(x=>x.getAttribute('aria-label'))),await grid(pt.page).evaluateAll(xs=>xs.map(x=>x.getAttribute('aria-label'))));
  assert.equal(await ps.page.getByRole('button',{name:'Restart',exact:true}).count(),0);
  let moves=[];
  if(id==='pairs'){
   const deck=pairsForRound(challenge.round);
   moves=[...new Set(deck)].flatMap(v=>deck.flatMap((value,i)=>value===v?[i]:[]));
  }else{
   const {start,solution}=(id==='loops'?makePetalLoops:makeGardenPath)(challenge.round);
   for(const [index,initial] of start.entries()){
    if(id==='path'&&(index===0||index===15))continue;
    let turns=0,v=initial;while(v!==solution[index]&&turns<4){turns++;v=rotatePath(v);}
    assert.ok(turns<4);
    moves.push(...Array(turns).fill(id==='path'?index-1:index));
   }
  }
  await grid(ps.page).nth(moves[0]).tap();
  await ps.page.reload();
  await ps.page.getByRole('button',{name:'Daily Games',exact:true}).click();
  await ps.page.getByRole('button',{name:new RegExp(challenge.title)}).click();
  await ps.page.getByText(new RegExp('1 '+challenge.unit.slice(0,-1)+' ·')).waitFor();
  const play=async(p,actions)=>{
   for(const i of actions){if(await p.locator('.daily-puzzle-score').count())break;await grid(p).nth(i).tap();}
   await p.locator('.daily-puzzle-score').first().waitFor();
  };
  await play(ps.page,moves.slice(1));
  await ps.page.getByText('Score synced. Waiting for your partner.',{exact:true}).waitFor();
  assert.equal(await ps.page.getByText('Partner score',{exact:true}).count(),0);
  await play(pt.page,moves);
  for(const {page} of [ps,pt])await page.getByText('Tie game.',{exact:true}).waitFor({timeout:17000});
  await ps.context.close();await pt.context.close();
 }
 assert.deepEqual(errors,[]);
 console.log('Petal Pigments: Daily Games in both roles, all four boards, resumed progress, automatic comparison, and private Quiet Games practice verified.');
}finally{await browser.close();}
