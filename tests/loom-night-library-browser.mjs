import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=Number(process.env.NIGHT_TEST_PORT||39597),debug=port+1;
const base='http://127.0.0.1:'+port+'/', usingBuild=process.env.NIGHT_TEST_BUILD==='1';
const profile=await mkdtemp(join(tmpdir(),'loom-night-library-'));
const server=spawn(process.execPath,['scripts/serve.mjs',...(usingBuild?[]:['source'])],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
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
const click=async selector=>{
 const temporary=selector.startsWith('[data-sound=')&&!await exists('.quiet-sheet[open]');
 if(temporary)await click('.quiet-mixer-open');
 await js('document.querySelector('+JSON.stringify(selector)+').click()');
 if(temporary)await click('.quiet-sheet-bottom .quiet-tint');
};
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+'||b.getAttribute("aria-label")==='+JSON.stringify(text)+').click()');
const exists=selector=>js('!!document.querySelector('+JSON.stringify(selector)+')');
const layer=id=>'[data-sound='+id+']';
const status=()=>js('document.querySelector(".night-sounds-status")?.textContent');
async function photo(name='Loom - Night Sounds'){
 const dir=process.env.SCREENSHOTS;if(!dir)return;
 await mkdir(dir,{recursive:true});
 await js('document.fonts.ready.then(()=>true)');
 const snap=await cdp('Page.captureScreenshot',{format:'png'});
 await writeFile(join(dir,name+'.png'),Buffer.from(snap.data,'base64'));
}

try{
 await wait(async()=> (await fetch(base)).ok);
 const target=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');await metrics(393,791,true);
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`(() => {
  window.loomNightSources=[];
  const play=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
   window.loomNightSources.push({duration:this.buffer.duration,loop:this.loop});
   return play.call(this,...args);
  };
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(target,...opts){
   if(target===this.context.destination&&!window.loomNightQA){
    const analyser=this.context.createAnalyser();analyser.fftSize=2048;
    connect.call(this,analyser);window.loomNightQA=analyser;
   }
   return connect.call(this,target,...opts);
  };
 })()`});
 await cdp('Page.navigate',{url:base});
 await wait(()=>exists('#main[data-page=Welcome]'));await completeWelcomeName(js);
 await wait(()=>exists('#main[data-page=Setup]'));await button('Skip setup');await wait(()=>exists('#main[data-page=Today]'));
 assert.equal(await js('document.querySelector(".loom-night-now").hidden'),true);
 await click('[data-tab=Tools]');await click('[data-tool=night]');await wait(()=>exists('#main[data-page=NightSounds] .loom-night-sounds'));
 assert.equal(await js('document.querySelector("#sheet").open||!document.querySelector("#tabs").hidden'),false);
 assert.deepEqual(await js('Array.from(document.querySelectorAll("[data-sound-group]"),e=>e.dataset.soundGroup)'),['rain','outside','steady','music']);
 assert.equal(await js('document.querySelectorAll(".night-sounds-layer").length'),15);
 assert.equal(await exists('.next-wallpaper'),false);
 assert.equal(await exists('.quiet-sheet[open]'),false);
 assert.equal(await js('!!document.querySelector(".night-sounds-mixer-bar select")'),false);
 assert.equal(await js('document.querySelectorAll(".night-sounds-layer[data-selected=true]").length'),2);
 const frame=()=>js('document.querySelector(".loom-night-scene").dataset.frame');
 const loaded=()=>js('(()=>{const s=document.querySelector(".loom-night-scene"),i=s.querySelector("img"),c=s.querySelector("canvas");return i.complete&&i.naturalWidth===c.width&&i.naturalHeight===c.height&&i.src.endsWith(s.dataset.scene+"-"+s.dataset.frame+".webp")})()');
 for(const [w,h,f] of [[320,900,'tall'],[393,791,'portrait'],[700,791,'square'],[740,355,'wide'],[393,791,'portrait']]){
  await metrics(w,h,true);
  await wait(async()=>await frame()===f);
  await wait(loaded);
  await photo('Night Sounds - '+f);
 }
 await photo('Loom - Full-screen Night Sounds');
 await click('.quiet-mixer-open');
 assert.equal(await exists('.quiet-sheet[data-view=mixer][open]'),true);
 for(const [id,scene] of [['waves','shore'],['hearth','camp'],['keys','quiet']]){
  await click(layer(id)+' button');
  await js(`(()=>{const x=document.querySelector("[data-sound=${id}] input");x.value="100";x.dispatchEvent(new Event("input",{bubbles:true}));scrollTo(0,0)})()`);
  await wait(()=>js(`document.querySelector(".loom-night-scene").dataset.scene==="${scene}"`));
  await wait(loaded);
  await photo('Night Sounds - '+scene);
  await click(layer(id)+' button');
 }
 await wait(()=>js('document.querySelector(".loom-night-scene").dataset.scene==="cabin"'));
 await wait(loaded);
 await js('document.querySelector("[data-sound-group=outside]").scrollIntoView({block:"start"})');
 await photo();
 await js('document.querySelector("[data-sound-group=music]").scrollIntoView({block:"end"})');
 assert.equal(await js('(()=>{const p=document.querySelector(".quiet-sheet-bottom .quiet-filled").getBoundingClientRect(),s=innerHeight;return p.top>=0&&p.bottom<=s})()'),true);
 await button('Done');
 if(process.env.TEST_SCENE_SHUFFLE==='1'){
  await js(`Promise.all(['cabin','shore','camp','quiet'].map(id=>new Promise((ok,fail)=>{
   const x=new Image();x.onload=ok;x.onerror=fail;x.src='/assets/night-scene/'+id+'-portrait.webp';
  }))).then(()=>true)`);
  await click(layer('hearth')+' button');
  await js('scrollTo({top:0,behavior:"instant"})');
  await wait(()=>js('document.querySelector(".loom-night-scene").dataset.scene==="camp"'));
  await button('Play Night Sounds');
  await wait(async()=>await status()==='Playing 3 layers');
  const currentScene=()=>js('document.querySelector(".loom-night-scene").dataset.scene');
  assert.equal(await currentScene(),'camp');
  await button('Pause Night Sounds');await wait(async()=>await status()==='Mix paused.');
  await delay(650);assert.equal(await currentScene(),'camp');
  await button('Resume Night Sounds');await wait(async()=>await status()==='Playing 3 layers');
  await js('window.musicCues=0;document.querySelector(".loom-night-scene").addEventListener("loom:night-cue",e=>{if(e.detail.kind==="chord")window.musicCues++})');
  const changeBy=Date.now()+70000;
  while(await currentScene()==='camp'&&Date.now()<changeBy)await delay(130);
  assert.notEqual(await currentScene(),'camp','a real audio-clock shuffle occurs');
  assert.ok(await js('!!document.querySelector(".loom-night-scene-outgoing")'),'old poster crossfades');
  assert.equal(await status(),'Playing 3 layers');
  const before=await js('window.musicCues');
  const cueBy=Date.now()+8000;
  while(await js('window.musicCues')<=before&&Date.now()<cueBy)await delay(130);
  assert.ok(await js('window.musicCues')>before,'audio-driven chord animation survives the transition');
  await button('Stop mix');await click(layer('hearth')+' button');
  await wait(()=>js('document.querySelector(".loom-night-scene").dataset.scene==="cabin"'));
  console.log('Opening choice, pause, real-time crossfade and post-transition audio cue verified.');
 }
 if(usingBuild)await wait(()=>js('!!navigator.serviceWorker.controller'));
 await cdp('Network.enable');
 await cdp('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 // Exercise the actual app controls with network disabled and measure the Web Audio signal.
 const soloIds=await js('Array.from(document.querySelectorAll("[data-sound]"),e=>e.dataset.sound)');
 const readRms=()=>js(`(() => {const a=window.loomNightQA;if(!a)return 0;const b=new Float32Array(a.fftSize);
  a.getFloatTimeDomainData(b);return Math.sqrt(b.reduce((sum,x)=>sum+x*x,0)/b.length)})()`);
 for(const id of soloIds){
  const selected=await js('Array.from(document.querySelectorAll("[data-sound][data-selected=true]"),e=>e.dataset.sound)');
  for(const k of selected.filter(k=>k!==id))await click(layer(k)+' button');
  if(!selected.includes(id))await click(layer(id)+' button');
  await button('Play Night Sounds');
  await wait(async()=>await status()==='Playing 1 layer');
  const end=Date.now()+3100;let best=0;
  do{best=Math.max(best,await readRms());if(best>.002)break;await delay(75)}while(Date.now()<end);
  assert.ok(best>.002,id+' must reach the actual output bus, RMS '+best);
  if(usingBuild&&['window','canopy'].includes(id)){
   assert.deepEqual(await js('window.loomNightSources.at(-1)'),{duration:30,loop:true},
    id+' is playing the actual offline recording, not the synthesized fallback');
  }
  console.log('Offline solo playback:',id,best.toFixed(4));
  await button('Stop mix');await delay(405);
 }
 await click(layer(soloIds.at(-1))+' button');
 await click(layer('window')+' button');await click(layer('pad')+' button');
 await button('Play Night Sounds');
 await wait(async()=>await status()==='Playing 2 layers');
 await js('scrollTo({top:0,behavior:"instant"})');
 await wait(()=>js('document.querySelector(".loom-night-scene")?.dataset.scene==="cabin"'));
 assert.equal(await js('(()=>{const art=document.querySelector(".quiet-artwork"),r=art.getBoundingClientRect(),stage=art.querySelector("figure");return r.top===0&&Math.abs(r.width-innerWidth)<2&&r.bottom>=innerHeight*.9&&getComputedStyle(stage).borderRadius==="0px"})()'),true);
 assert.equal(await js('Array.from(document.querySelectorAll(".night-sounds-layer")).every(card=>card.querySelector("button")&&card.querySelector("input[type=range]"))'),true);
 await js('window.thunderCues=[];document.querySelector(".loom-night-scene").addEventListener("loom:night-cue",e=>{if(e.detail.kind==="thunder")window.thunderCues.push(e.detail)})');
 await click(layer('thunder')+' button');
 await wait(()=>js('window.thunderCues.length>0'));
 await click(layer('thunder')+' button');
 await wait(async()=>await status()==='Playing 2 layers');
 await button('Pause Night Sounds');
 await wait(async()=>await status()==='Mix paused.');
 await button('Resume Night Sounds');
 await wait(async()=>await status()==='Playing 2 layers');
 await click(layer('waves')+' button');
 await js('(()=>{const x=document.querySelector("[data-sound=waves] input");x.value="100";x.dispatchEvent(new Event("input",{bubbles:true}));})()');
 await wait(()=>js('document.querySelector(".loom-night-scene")?.dataset.scene==="shore"'));
 await photo('Loom - Moonlit Shore player');
 await click(layer('waves')+' button');
 await wait(()=>js('document.querySelector(".loom-night-scene")?.dataset.scene==="cabin"'));
 await click(layer('fan')+' button');
 await wait(async()=>await status()==='Playing 3 layers');
 await photo('Loom - Playback and timer');
 const vol=await js('(()=>{const bar=document.querySelector("[data-sound=fan] input");bar.value="20";bar.dispatchEvent(new Event("input",{bubbles:true}));return document.querySelector("[data-sound=fan] .night-sounds-percent").textContent})()');
 assert.equal(vol,'20%');
 await click('.quiet-timer-open');await button('15 min');await button('Start 15 min timer');
 await button('Sleep mode');
 assert.equal(await js('document.querySelector(".quiet-sleep").hidden'),false);
 await click('.quiet-sleep');
 assert.equal(await js('document.querySelector(".quiet-sleep").hidden'),true);
 assert.match(await js('document.querySelector(".quiet-timer-open span").textContent'),/^(15:00|14:59)$/);
 assert.equal(await js('window.loomBack()'),true);await wait(()=>exists('#main[data-page=Tools]'));
 assert.equal(await js('document.querySelector(".loom-tools").dataset.soundPlaying'),'true');
 await click('[data-tab=Today]');
 await wait(()=>js('!document.querySelector(".loom-night-now")?.hidden'));
 assert.equal(await js('document.querySelector(".loom-night-now").nextElementSibling.classList.contains("loom-featured-home")'),true);
 await js('document.querySelector(".loom-night-now").scrollIntoView({block:"center",behavior:"instant"})');
 await photo('Loom - Today Night Sounds widget');
 await button('Open Night Sounds');await wait(async()=>await status()==='Playing 3 layers');

 assert.match(await js('document.querySelector(".quiet-timer-open span").textContent'),/^14:\d{2}$|^15:00$/);
 await photo('Loom - Sleep timer active');
 await click('.quiet-timer-open');await button('Cancel timer');
 assert.equal(await js('document.querySelector(".quiet-timer-open span").textContent'),'Timer');
 for(const [w,h] of [[320,568],[360,640],[740,355]]){
  await metrics(w,h,true);
  await js('document.querySelector("[data-sound=bells]").scrollIntoView({block:"end",behavior:"instant"})');
  assert.equal(await js('document.documentElement.scrollWidth<=innerWidth'),true);
  await click('.quiet-mixer-open');
  assert.equal(await js('(()=>{const t=document.querySelector(".quiet-sheet-bottom .quiet-filled"),r=t.getBoundingClientRect();return r.height>=44&&r.right<=innerWidth&&t.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2))})()'),true);
  await button('Done');
  assert.equal(await js('(()=>{const t=document.querySelector(".loom-night-primary"),b=t.getBoundingClientRect();return b.top>=0&&b.bottom<innerHeight&&b.right<=innerWidth&&b.height>=44&&t.contains(document.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2))})()'),true);
 }
 const selectedLevels=()=>js(`Object.fromEntries([...document.querySelectorAll('[data-sound][data-selected="true"]')].map(x=>[x.dataset.sound,+x.querySelector('input').value]))`);
 const saved=await selectedLevels();
 await button('Saved');
 assert.equal(await js(`document.querySelector('.quiet-actions .night-sounds-presets').getAttribute('aria-expanded')`),'true');
 assert.equal(await js(`(()=>{const p=document.querySelector('.night-sounds-presets-panel').getBoundingClientRect();return p.top>=0&&p.left>=0&&p.right<=innerWidth&&p.bottom<=innerHeight})()`),true);
 await js(`(()=>{const name=document.querySelector('[aria-label="Preset name"]');name.value='Rain Reading';name.form.requestSubmit()})()`);
 assert.equal(await js(`document.querySelector('.night-sounds-preset-message').textContent`),'Saved Rain Reading.');
 await photo('Loom - Saved mix presets');
 await button('Close');
 await button('Randomize mix');
 const shuffled=await selectedLevels();
 assert.ok(Object.keys(shuffled).length>=2&&Object.keys(shuffled).length<=3);
 assert.notDeepEqual(shuffled,saved);
 assert.match(await status(),/^Playing /);
 await button('Saved');await button('Load Rain Reading');
 assert.deepEqual(await selectedLevels(),saved);
 assert.match(await status(),/^Playing /);
 assert.equal(await js('window.loomBack()'),true);await wait(()=>exists('#main[data-page=Today]'));
 await button('Stop Night Sounds');
 await wait(()=>js('document.querySelector(".loom-night-now")?.hidden'));
 await cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 await cdp('Page.reload');await wait(()=>exists('#main[data-page=Today]'));
 await click('[data-tab=Tools]');await click('[data-tool=night]');await wait(()=>exists('.quiet-actions'));
 await button('Saved');await button('Load Rain Reading');
 assert.deepEqual(await selectedLevels(),saved,'saved mix survives a full page reload');
 await wait(async()=>/^Playing /.test(await status()));
 await button('Saved');await button('Delete Rain Reading');
 await button('Cancel');await button('Delete Rain Reading');await button('Confirm delete Rain Reading');
 assert.equal(await js(`document.querySelector('.night-sounds-preset-empty').textContent`),'No saved mixes yet.');
 console.log('Full-page Night Sounds, offline playback, mixer, dim mode, timer, saved presets across reload, and Now Playing verified.');
}finally{
 ws?.close();
 const closed=new Promise(resolve=>chrome.once('exit',resolve));
 chrome.kill();server.kill();
 await Promise.race([closed,delay(1000)]);await rm(profile,{recursive:true,force:true,maxRetries:2}).catch(()=>{});
}
