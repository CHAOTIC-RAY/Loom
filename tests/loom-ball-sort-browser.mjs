import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeBallSort} from '../app/loom-ball-sort.js';

const port=39779, debug=39780;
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

 await click('[data-tab=Tools]');await click('[data-tool=play]');
 const openBallSort=()=>js('Array.from(document.querySelectorAll("#sheet .quiet-games-choice")).find(x=>x.getAttribute("aria-label").startsWith("Ball Sort")).click()');
 await wait(()=>shown("#sheet .quiet-games-choice"));await openBallSort();await wait(()=>shown('.loom-ball-sort'));
 assert.equal(await js('document.querySelector(".quiet-games-level").textContent'),'Level 1');
 async function snapshot(){
  return js('[...document.querySelectorAll(".loom-ball-tube")].map(t=>[...t.querySelectorAll(".loom-sort-ball")].map(b=>Number(b.dataset.color)))');
 }
 let {board,solution}=makeBallSort(0);
 assert.deepEqual(await snapshot(),board);
 const tapTube=n=>click('.loom-ball-tube:nth-child('+(n+1)+')');
 const move=async ([a,b])=>{await tapTube(a);await tapTube(b)};
 // Selected same-color stack should rise together without moving the tube hit box.
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await js('(()=>{window.ballBaselineNodes=[...document.querySelectorAll(".loom-sort-ball")];window.ballBounds=JSON.stringify([...document.querySelectorAll(".loom-ball-tube")].map(x=>x.getBoundingClientRect().toJSON()));return true})()');
 await tapTube(0);
 const groupCount=await js('document.querySelectorAll(".loom-sort-ball[data-lifted=true]").length');
 assert.equal(groupCount,2);
 const lift=()=>js('Array.from(document.querySelectorAll(".loom-sort-ball[data-lifted=true]")).map(b=>getComputedStyle(b).translate)');
 await wait(async()=>(await lift()).every(s=>s==="0px -5px"));
 assert.equal(await js('JSON.stringify([...document.querySelectorAll(".loom-ball-tube")].map(x=>x.getBoundingClientRect().toJSON()))===window.ballBounds'),true);
 assert.equal(await js('[...document.querySelectorAll(".loom-sort-ball")].every((x,i)=>x===window.ballBaselineNodes[i])'),true);
 assert.equal(await js('[...document.querySelectorAll(".loom-sort-ball:not([data-lifted])")].every(x=>getComputedStyle(x).translate==="0px")'),true);
 await tapTube(3);
 assert.deepEqual(await snapshot(),[[],[1,1,2],[2,2,2,1],[0,0],[0,0,1]]);
 await button('Undo');assert.deepEqual(await snapshot(),board);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await tapTube(0);assert.deepEqual(await lift(),['none','none']);
 await tapTube(0);
 await tapTube(solution[0][0]);assert.match(await js('document.querySelector(".loom-ball-status").textContent'),/selected/);
 assert.match(await js('document.querySelector(".loom-ball-tube[aria-pressed=true]").getAttribute("aria-label")'),/top to bottom/);
 await tapTube(solution[0][1]);assert.notDeepEqual(await snapshot(),board);
 await button('Undo');assert.deepEqual(await snapshot(),board);
 await move(solution[0]);await button('Restart');assert.deepEqual(await snapshot(),board);
 for(const step of solution)await move(step);
 assert.match(await js('document.querySelector(".loom-ball-status").textContent'),/Nicely sorted/);
 assert.equal(await js('document.activeElement.textContent'),'Next level');
 assert.equal(await js('localStorage.getItem("loom-puzzle-level-v1:balls")'),'1');
 assert.match(await js('localStorage.getItem("loom-games-played-v1")'),/"balls"/);
 await button('Next level');assert.deepEqual(await snapshot(),makeBallSort(1).board);
 assert.equal(await js('window.loomBack()'),true);
 await wait(()=>shown('#sheet .quiet-games-choice'));
 assert.equal(await js('window.loomBack()'),true);
 await wait(()=>js('!document.querySelector("#sheet").open'));
 for(const level of [0,1,2,8,10,20]){
  await js('localStorage.setItem("loom-puzzle-level-v1:balls",'+JSON.stringify(String(level))+')');
  await click('[data-tool=play]');await wait(()=>shown("#sheet .quiet-games-choice"));await openBallSort();
  if(level>=10){
   assert.equal(await js('document.querySelectorAll(".loom-ball-tube").length'),level===10?9:10);
   assert.equal(await js('new Set([...document.querySelectorAll(".loom-ball-tube")].map(t=>Math.round(t.getBoundingClientRect().top))).size'),2);
  }
  const sizes=[[280,520],[320,568],[360,640],[393,852],[568,320],[667,375],[1024,768]];
  for(const [width,height] of sizes){
   await metrics(width,height,width<700);
   await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
   const report=await js('(()=>{const sheet=document.querySelector("#sheet"),frame=sheet.getBoundingClientRect(),board=document.querySelector(".loom-ball-stage"),g=board.getBoundingClientRect();const out=[...document.querySelectorAll(".loom-ball-tube,.loom-ball-actions button")].filter(x=>{const r=x.getBoundingClientRect();return r.left<frame.left-1||r.right>frame.right+1||r.top<frame.top-1||r.bottom>frame.bottom+1||r.width<43||r.height<43||(x.classList.contains("loom-ball-tube")&&(r.left<g.left-1||r.right>g.right+1||r.top<g.top-1||r.bottom>g.bottom+1))}).length;return {viewport:innerWidth,overflow:sheet.scrollHeight-sheet.clientHeight,out}})()');
   assert.deepEqual(report,{viewport:width,overflow:0,out:0},JSON.stringify({level,width,height,report}));
  }
  assert.equal(await js('window.loomBack()'),true);assert.equal(await js('window.loomBack()'),true);
 }
 console.log('Ball Sort: tap, undo, restart, solve, advance, history, Android back handler, and 42 layout checks passed.');
}finally{ws?.close();chrome.kill();server.kill()}