import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createShadeLevel,shadePalettes} from '../app/loom-shade-game.js';

const port=39819, debug=39820;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-games-fit-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[]),'--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync',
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
let ws,seq=0;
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
const shown=selector=>js('!!document.querySelector('+JSON.stringify(selector)+')');
try{
 await wait(async()=> (await fetch(base)).ok);
 const target=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');await metrics(393,791,true);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await cdp('Page.navigate',{url:base});
 await wait(()=>shown('#main[data-page=Welcome]'));await completeWelcomeName(js);
 await wait(()=>shown('#main[data-page=Setup]'));await button('Skip setup');
 await wait(()=>shown('#main[data-page=Today'));

 await cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 await js('localStorage.setItem("loom-shade-garden-v1",JSON.stringify({active:"peony",palettes:{peony:{level:7}}}))');
 await click('[data-tab=Tools]');await click('[data-tool=play]');
 await wait(()=>shown('#sheet .quiet-games-choice'));
 await js('[...document.querySelectorAll(".quiet-games-choice")].find(x=>x.getAttribute("aria-label").startsWith("Shade Garden")).click()');
 await wait(()=>shown('.loom-shade-board'));
 const initial=createShadeLevel(shadePalettes[0],7).order;
 const selector=n=>'.loom-shade-tile[data-shade-slot="'+n+'"]';
 const touchPoint=async n=>js('(()=>{const b=document.querySelector('+JSON.stringify(selector(n))+');const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height-2,id:1}})()');
 const t=(type,points)=>cdp('Input.dispatchTouchEvent',{type,touchPoints:points});
 const touchTap=async p=>{await t('touchStart',[p]);await t('touchEnd',[])};
 const selected=()=>js('Number(document.querySelector(".loom-shade-tile[aria-pressed=true]")?.dataset.shadeSlot ?? -1)');
 const save=()=>js('JSON.parse(localStorage.getItem("loom-shade-garden-v1")||"{}").palettes?.peony');
 const proof=await js('(()=>{const board=document.querySelector(".loom-shade-board"),trace=[];board.addEventListener("pointerup",e=>{const tile=e.target.closest("[data-shade-slot]");if(tile)trace.push({slot:Number(tile.dataset.shadeSlot),at:performance.now(),pointer:e.pointerType});},true);window.touchTrace=trace;return board.querySelectorAll("button").length})()');
 assert.equal(proof,21);
 for(const [width,height] of [[320,568],[360,640]]){
  await metrics(width,height,true);await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  const [a,b]=await Promise.all([touchPoint(1),touchPoint(2)]);
  await touchTap(a);assert.equal(await selected(),1);
  await touchTap(a);assert.equal(await selected(),-1,'Second tap on same tile should deselect only once.');
  await t('touchStart',[a]);await t('touchMove',[{...a,x:b.x,y:b.y}]);await t('touchEnd',[]);
  assert.equal(await selected(),-1,'A drag across adjacent tiles must neither select nor swap.');
  await js('window.touchTrace.length=0');
  const expected=initial.slice();let expectedUndo=(await save()).undo?.length||0;
  for(let i=0;i<20;i++){
   await touchTap(a);await touchTap(b);
   [expected[1],expected[2]]=[expected[2],expected[1]];
   expectedUndo++;
  }
  const result=await save(),trace=await js('window.touchTrace');
  assert.equal(await selected(),-1);
  assert.deepEqual(result.order,expected);
  assert.equal(result.undo.length,expectedUndo,'Expected exactly one swap per pair of touch ends.');
  assert.deepEqual(trace.map(x=>[x.slot,x.pointer]),Array.from({length:40},(_,i)=>[i%2===0?1:2,'touch']));
  const values=trace.slice(1).map((row,i)=>row.at-trace[i].at).sort((a,b)=>a-b);
  assert.ok(values[values.length>>1]<75,'Median touch interval '+values[values.length>>1]+' ms');
  console.log(width+' px: 40 alternating real emulated touches, median '+values[values.length>>1].toFixed(1)+' ms, no missed or duplicate swaps.');
 }
 const keyboard=async key=>{
  const code=key===' '?'Space':'Enter',virtual=key===' '?32:13;
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key,code,text:key==='Enter'?'\r':key,windowsVirtualKeyCode:virtual});
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:virtual});
 };
 await js('document.querySelector('+JSON.stringify(selector(1))+').focus()');
 await keyboard(' ');assert.equal(await selected(),1);
 await keyboard('Enter');assert.equal(await selected(),-1);
 await click(selector(2));assert.equal(await selected(),2);
 await click(selector(2));assert.equal(await selected(),-1);
 assert.equal(await js('window.loomBack()'),true);await wait(()=>shown('#sheet .quiet-games-choice'));
 console.log('Touch/drag, keyboard, virtual activation, and native game-back passed.');
}finally{ws?.close();chrome.kill();server.kill()}
