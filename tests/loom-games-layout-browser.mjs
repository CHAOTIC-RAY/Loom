import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39677, debug=39678;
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
 await wait(()=>shown('#main[data-page=Welcome]'));await button('Skip tour');await completeWelcomeName(js);
 await wait(()=>shown('#main[data-page=Setup]'));await button('Skip setup');
 await wait(()=>shown('#main[data-page=Today'));

 const games=[
  ['Flower Coloring','color','.quiet-games-color-paper'],
  ['Petal Loops','loops','.quiet-games-loops'],
  ['Garden Path','path','.quiet-games-path'],
  ['Petal Pairs','pairs','.quiet-games-pairs'],
  ['Shade Garden','shade','.loom-shade-board'],
  ['Dream Grove','dream','.grove-board']
 ];
 const sizes=[[280,520],[320,568],[360,640],[393,852],[568,320],[667,375],[1024,768]];
 await js('localStorage.setItem("loom-puzzle-level-v1:pairs","12");localStorage.setItem("loom-shade-garden-v1",JSON.stringify({active:"peony",palettes:{peony:{level:30}}}));localStorage.setItem("loom-dream-grove-v1",JSON.stringify({chapter:48,moves:[]}));true');
 await click('[data-tab=Tools]');await click('[data-tool=play]');
 await wait(()=>shown('#sheet .quiet-games-choice'));
 const results=[];
 for(const [name,id,selector] of games){
  await js('Array.from(document.querySelectorAll("#sheet .quiet-games-choice")).find(x=>x.getAttribute("aria-label").startsWith('+JSON.stringify(name)+')).click()');
  if(id==='color'){
   await click('[data-endless-color-page=endless-v1-1]');
   await js('document.querySelector(".quiet-games-coloring-art [data-region]").dispatchEvent(new MouseEvent("click",{bubbles:true}))');
   await button('Finish coloring');
   await wait(()=>shown('.quiet-games-color-next:not([hidden])'));
  }
  await wait(()=>shown('#sheet '+selector));
  if(id==='pairs')assert.equal(await js('document.querySelectorAll(".quiet-games-pairs button").length'),20);
  if(id==='shade')assert.equal(await js('document.querySelectorAll(".loom-shade-tile").length'),25);
  if(id==='dream')assert.match(await js('document.querySelector(".grove-chapter").textContent'),/49/);
  for(const [width,height] of sizes){
   await metrics(width,height,width<700);
   await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
   const report=await js('(()=>{const board=document.querySelector('+JSON.stringify(selector)+'),b=board.getBoundingClientRect(),s=document.querySelector("#sheet"),container=s.getBoundingClientRect(),r=x=>x.getBoundingClientRect();const over=[...s.querySelectorAll(".quiet-games-view button:not([hidden]),.quiet-games-view select")].filter(x=>x.getClientRects().length&&!x.closest(".quiet-games-palette")).map(x=>[x,r(x)]).filter(([x,q])=>q.left<container.left-2||q.right>container.right+2||q.top<container.top-2||q.bottom>container.bottom+2).map(([x,q])=>[x.getAttribute("aria-label")||x.textContent,Math.round(q.bottom)]);return {board:Math.floor(b.width),balance:Math.abs((b.left+b.right-container.left-container.right)/2),innerWidth,innerHeight,overflow:s.scrollHeight-s.clientHeight,over};})()');
   results.push({game:id,width,height,...report});
  }
  if(id==='color')assert.equal(await js('window.loomBack()'),true);
  assert.equal(await js('window.loomBack()'),true);
  await wait(()=>shown('#sheet .quiet-games-choice'));
 }
 for(const r of results){
  assert.equal(r.innerWidth,r.width,JSON.stringify(r));
  assert.ok(r.board>Math.min(r.width,r.height)*.48,JSON.stringify(r));
  assert.ok(r.overflow<=2&&r.over.length===0,JSON.stringify(r));
  if(r.width<r.height)assert.ok(r.balance<5,JSON.stringify(r));
 }
 console.log('All six Loom games fit on seven viewport sizes, including the 20-card memory level.');
}finally{ws?.close();chrome.kill();server.kill()}
