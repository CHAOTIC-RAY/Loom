import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39595, debug=39596;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-color-library-'));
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
const page=id=>'#sheet [data-color-page='+id+']';
const region=i=>'#sheet [data-region="'+i+'"]';
const outline='#fff7ee';
const selected=async()=>js('document.querySelector("#sheet .quiet-games-heading h3")?.textContent');
const paint=i=>js('document.querySelector('+JSON.stringify(region(i))+').dispatchEvent(new MouseEvent("click",{bubbles:true}))');
async function touchArt(x,y){
 const p=await js('(()=>{const svg=document.querySelector(".quiet-games-coloring-art");const pt=new DOMPoint('+x+','+y+').matrixTransform(svg.getScreenCTM());return {x:pt.x,y:pt.y}})()');
 await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
 await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
const getFill=i=>js('document.querySelector('+JSON.stringify(region(i))+').getAttribute("fill")');
async function photo(name){
 const dest=process.env.SCREENSHOTS;if(!dest)return;
 await mkdir(dest,{recursive:true});
 await js('document.fonts.ready.then(()=>true)');
 const snap=await cdp('Page.captureScreenshot',{format:'png'});
 await writeFile(join(dest,name+'.png'),Buffer.from(snap.data,'base64'));
}
async function openColor(){
 await click('[data-tab=Tools]');
 await click('[data-tool=play]');
 await wait(()=>shown('#sheet .quiet-games-choice'));
 await js('Array.from(document.querySelectorAll("#sheet .quiet-games-choice")).find(x=>x.getAttribute("aria-label").startsWith("Flower Coloring")).click()');
 await wait(async()=>await selected()==='Coloring library');
}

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
 await openColor();
 assert.equal(await js('document.querySelectorAll("#sheet [data-color-page]").length'),23);
 assert.equal(await shown(region(0)),false);
 await wait(()=>js('document.querySelector("[data-color-page=peony-mandala] img").naturalWidth>0'));
 await photo('Loom - Coloring library');
 await click('button[data-color-category=places]');
 assert.equal(await js('document.querySelectorAll("#sheet [data-color-page]").length'),4);
 await wait(()=>js('document.querySelector("[data-color-page=lighthouse-cove] img").naturalWidth>0'));
 await photo('Loom - Quiet places coloring pages');
 await click(page('lighthouse-cove'));
 await wait(async()=>await selected()==='Lighthouse Cove');
 assert.equal(await getFill(0),outline);
 // Use real CDP multitouch. Pinches and pans cannot paint, even if they
 // begin over a fillable region; tap-to-fill still works at the new scale.
 const fills=()=>js('[...document.querySelectorAll("#sheet [data-region]")].map(r=>r.getAttribute("fill"))');
 const camera=()=>js('(()=>{const m=new DOMMatrix(getComputedStyle(document.querySelector(".quiet-games-coloring-art")).transform);return [m.a,m.e,m.f]})()');
 const sendTouch=(type,...touchPoints)=>cdp('Input.dispatchTouchEvent',{type,touchPoints});
 const point=async (x,y,id)=>({...await js('(()=>{const p=document.querySelector(".quiet-games-color-paper").getBoundingClientRect();return {x:p.left+p.width*'+x+',y:p.top+p.height*'+y+'}})()'),id});
 const before=await fills();
 const a=await point(.43,.46,1),b=await point(.57,.46,2);
 const outA=await point(.08,.46,1),outB=await point(.92,.46,2);
 await sendTouch('touchStart',a,b);await sendTouch('touchMove',outA,outB);await sendTouch('touchEnd');
 const zoomed=await camera();
 assert.ok(zoomed[0]>1.5&&zoomed[0]<=4,JSON.stringify(zoomed));
 assert.deepEqual(await fills(),before);
 assert.equal(await js('[...document.querySelectorAll("#sheet button")].some(x=>/zoom/i.test(x.getAttribute("aria-label")||x.textContent))'),false);
 const dragFrom=await point(.45,.45,3),dragTo=await point(.67,.55,3);
 await sendTouch('touchStart',dragFrom);await sendTouch('touchMove',dragTo);await sendTouch('touchEnd');
 const panned=await camera();
 assert.equal(panned[0],zoomed[0]);assert.notDeepEqual(panned.slice(1),zoomed.slice(1));
 assert.deepEqual(await fills(),before);
 await sendTouch('touchStart',dragFrom);await sendTouch('touchCancel');
 assert.deepEqual(await fills(),before);
 const zoomTap=await js('(()=>{const p=document.querySelector(".quiet-games-color-paper").getBoundingClientRect();for(let y=p.top+18;y<p.bottom-18;y+=8)for(let x=p.left+18;x<p.right-18;x+=8){const r=document.elementFromPoint(x,y)?.closest("[data-region]");if(r)return {x,y,id:4,region:Number(r.getAttribute("data-region"))}}})()');
 assert.ok(zoomTap,'A zoomed region is visible and tappable');
 const {region:zoomRegion,...zoomTouch}=zoomTap;
 await sendTouch('touchStart',zoomTouch);await sendTouch('touchEnd');
 assert.equal(await getFill(zoomRegion),'#ed96b0');
 const touchRegionStyle='getComputedStyle(document.querySelector('+JSON.stringify(region(zoomRegion))+'))';
 assert.equal(await js(touchRegionStyle+'.webkitTapHighlightColor'),'rgba(0, 0, 0, 0)','Touch coloring must not draw a browser box over the ink');
 assert.equal(await js(touchRegionStyle+'.outlineStyle'),'none','Touch does not add a region outline');
 await button('Undo');
 assert.deepEqual(await fills(),before);
 // Keyboard-only controls can reset the same canvas without a zoom button.
 await js('document.querySelector(".quiet-games-color-paper").dispatchEvent(new KeyboardEvent("keydown",{key:"0"}))');
 assert.deepEqual(await camera(),[1,0,0]);
 await js('document.querySelector(".quiet-games-color-paper").focus()');
 await cdp("Input.dispatchKeyEvent",{type:"keyDown",key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
 await cdp("Input.dispatchKeyEvent",{type:"keyUp",key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
 assert.equal(await js('document.activeElement.matches("[data-region]:focus-visible")'),true,"Keyboard users can still focus individual regions");
 assert.equal(await js('getComputedStyle(document.activeElement).stroke'),"rgb(49, 21, 43)","Keyboard focus still follows the region shape");
 const positions=await js('(()=>{const top=document.querySelector(".quiet-games-color-header-actions").getBoundingClientRect(),paper=document.querySelector(".quiet-games-color-paper").getBoundingClientRect(),palette=document.querySelector(".quiet-games-palette").getBoundingClientRect();return [top.bottom<=paper.top,paper.bottom<=palette.top,palette.bottom<=innerHeight]})()');
 assert.deepEqual(positions,[true,true,true]);
 await button('Sky');await touchArt(275,40);assert.equal(await getFill(0),'#a4c9e2');
 await button('Replay coloring');
 await touchArt(150,230);
 await button('Stop replay');
 await wait(()=>js('document.querySelector(".quiet-games-color-dock [role=status]").textContent==="Replay stopped."'));
 assert.equal(await getFill(0),'#a4c9e2');
 assert.equal((await fills()).filter(x=>x!==outline).length,1);
 await button('Butter');await paint(1);
 await button('Lilac');for(let i=11;i<15;i++)await paint(i);
 await button('Rose');await paint(19);await paint(21);
 await button('Sage');await paint(25);await paint(27);
 await photo('Loom - Lighthouse Cove');
 assert.equal(await js('window.loomBack()'),true);
 assert.equal(await selected(),'Coloring library');
 assert.equal(await js('document.activeElement.dataset.colorPage'),'lighthouse-cove');
 assert.equal(await shown(page('quick-flower')),false);
 assert.match(await js('document.querySelector("[data-color-page=lighthouse-cove]").getAttribute("aria-label")'),/10 areas colored/);
 await click(page('alpine-lake'));assert.equal(await getFill(0),outline);await button('Sage');await paint(0);
 assert.equal(await js('window.loomBack()'),true);
 assert.equal(await js('window.loomBack()'),true);
 assert.equal(await shown('#sheet .quiet-games-choice'),true);
 await cdp('Page.reload',{ignoreCache:true});
 await wait(()=>shown('#main[data-page=Today'));
 await openColor();
 assert.equal(await js('document.querySelectorAll("[data-resume-color-page]").length'),2);
 await photo('Loom - Continue coloring');
 await click('[data-resume-color-page=lighthouse-cove]');assert.equal(await getFill(0),'#a4c9e2');
 await metrics(320,568,true);
 assert.equal(await js('document.querySelector("#sheet").scrollWidth<=innerWidth'),true);
 assert.equal(await js('document.querySelector(".quiet-games-color-controls").getBoundingClientRect().bottom<=innerHeight'),true);
 await metrics(740,390,true);
 assert.equal(await js('document.querySelector("#sheet").scrollWidth<=innerWidth'),true);
 assert.equal(await js('document.querySelector(".quiet-games-color-controls").getBoundingClientRect().bottom<=innerHeight'),true);
 await button('Reset colors');assert.equal(await getFill(0),'#a4c9e2');
 await button('Confirm reset');assert.equal(await getFill(0),outline);
 await js('window.loomBack()');await click(page('alpine-lake'));assert.equal(await getFill(0),'#9fc296');
 for(const [color,areas] of [['Sky',[1,2,3,4,5,6]],['Lilac',[7,9,12,17]],['Sage',[8,13,18,20]],['Butter',[10,14,19]],['Rose',[11,15,16]]]){
  await button(color);for(const i of areas)await paint(i);
 }
 await button('Finish coloring');
 assert.equal(await getFill(0),'#9fc296');
 await js('window.loomBack()');
 await click('button[data-color-category=all]');await click(page('quick-flower'));
 for(const [color,areas] of [['Sage',[0,1]],['Lilac',[2,4,6,8]],['Rose',[3,5,7,9]],['Butter',[10]]]){
  await button(color);for(const i of areas)await paint(i);
 }
 assert.equal(await js('document.querySelector(".quiet-games-color-finish").dataset.finished'),'true','all areas automatically finish a drawing');
 await js('window.loomBack()');await click('[data-color-gallery=open]');
 assert.equal(await selected(),'Finished gallery');assert.equal(await shown('[data-finished-color-page=alpine-lake]'),true);
 await wait(()=>js('document.querySelector("[data-finished-color-page=alpine-lake] img").naturalWidth>0'));
 assert.equal(await js('decodeURIComponent(document.querySelector("[data-finished-color-page=alpine-lake] img").src).includes("#9fc296")'),true);
 await metrics(393,791,true);await photo('Loom - Finished coloring gallery');
 await cdp('Page.reload',{ignoreCache:true});await wait(()=>shown('#main[data-page=Today'));
 await openColor();assert.equal(await shown('[data-resume-color-page=alpine-lake]'),false);
 await click('[data-color-gallery=open]');await click('[data-finished-color-page=alpine-lake]');
 assert.equal(await getFill(0),'#9fc296');
 await button('Rose');await paint(1);
 assert.equal(await js('window.loomBack()'),true);assert.equal(await selected(),'Finished gallery');
 assert.equal(await js('document.activeElement.dataset.finishedColorPage'),'alpine-lake');
 await click('[data-finished-color-page=alpine-lake]');assert.equal(await getFill(1),'#ed96b0');
 await button('Move to in progress');await js('window.loomBack()');
 assert.equal(await selected(),'Finished gallery');assert.equal(await shown('[data-finished-color-page=alpine-lake]'),false);
 await js('window.loomBack()');assert.equal(await selected(),'Coloring library');
 assert.equal(await shown('[data-resume-color-page=alpine-lake]'),true);
 // Endless artwork lives beside the unchanged collection, progresses
 // into the next editable design, and restores previous work after reload.
 await click('button[data-color-category=endless]');
 assert.equal(await js('document.querySelectorAll("[data-color-page]").length'),0);
 await click('[data-endless-color-page=endless-v1-1]');assert.equal(await selected(),'Garden 1');
 assert.equal(await js('document.querySelector(".quiet-games-color-next").hidden'),true);
 await button('Sky');await paint(1);await button('Finish coloring');
 assert.equal(await js('document.querySelector(".quiet-games-color-next").hidden'),false);
 await button('Next design');assert.equal(await selected(),'Garden 2');
 assert.equal(await getFill(1),outline);
 await button('Rose');await paint(1);
 assert.equal(await js('window.loomBack()'),true);assert.equal(await selected(),'Coloring library');
 assert.equal(await js('document.activeElement.dataset.endlessColorPage'),'endless-v1-2');
 await cdp('Page.reload',{ignoreCache:true});await wait(()=>shown('#main[data-page=Today'));
 await openColor();
 assert.equal(await js('document.querySelectorAll("#sheet [data-color-page]").length'),23);
 await click('[data-endless-color-page=endless-v1-2]');assert.equal(await getFill(1),'#ed96b0');
 assert.equal(await js('window.loomBack()'),true);
 await click('[data-color-gallery=open]');await click('[data-finished-color-page=endless-v1-1]');
 assert.equal(await getFill(1),'#a4c9e2');
 assert.equal(await shown('.quiet-games-color-next'),false);
 assert.equal(await js('window.loomBack()'),true);
 // Paginated DOM remains bounded without removing older completed pages.
 await js('(()=>{for(let n=101;n<=114;n++)localStorage.setItem("loom-quiet-games-coloring-v1:endless-v1-"+n,JSON.stringify({edits:[[0,"#a4c9e2"]],finished:true,completedAt:100+n,updatedAt:100+n}));})()');
 await js('window.loomBack()');await click('[data-color-gallery=open]');
 assert.equal(await js('document.querySelectorAll("[data-finished-color-page]").length'),12);
 await button('More');assert.ok(await shown('[data-finished-color-page=endless-v1-101]'));
 assert.equal(await js('document.querySelectorAll("[data-finished-color-page]").length'),4);
 assert.ok(await js('!!localStorage.getItem("loom-quiet-games-coloring-v1:endless-v1-114")'));
 console.log('Library and Gallery verified: endless progression and pagination, pinch, bounded pan, replay safety, toolbars, offline design art, mode/viewport fit, native Back, true-color preview, reload persistence, continued editing, and return to in progress.');
}finally{
 ws?.close();
 const closed=new Promise(resolve=>chrome.once('exit',resolve));
 chrome.kill();server.kill();
 await Promise.race([closed,delay(1000)]);await rm(profile,{recursive:true,force:true,maxRetries:2}).catch(()=>{});
}
