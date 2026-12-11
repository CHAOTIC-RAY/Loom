import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const url='http://127.0.0.1:4428/', debug=39773, generate=process.argv.includes('--generate');
const profile=await mkdtemp(path.join(os.tmpdir(),'loom-ember-forward-qa-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:'4428'},stdio:'ignore',windowsHide:true});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--no-first-run',
 '--disable-background-networking','--disable-default-apps','--disable-sync','--remote-debugging-port='+debug,
 '--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,label){let error;for(let i=0;i<160;i++){try{const value=await fn();if(value)return value}catch(e){error=e}await sleep(35)}throw Error(label+(error?': '+error.message:''));}
let ws;
try{
  const target=await until(async()=>{const list=await(await fetch('http://127.0.0.1:'+debug+'/json/list')).json();return list.find(x=>x.type==='page')},'Chrome did not start');
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
  let id=0;const pending=new Map(),errors=[];
  ws.onmessage=e=>{const msg=JSON.parse(e.data);if(msg.id){const p=pending.get(msg.id);pending.delete(msg.id);if(msg.error)p?.reject(Error(msg.error.message));else p?.resolve(msg.result)}
    else if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.text);};
  const run=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
  const ev=async expression=>{const r=await run('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  await run('Page.enable');await run('Runtime.enable');
  await until(async()=> (await fetch(url+'manifest.webmanifest')).ok,'Server unavailable');
  await run('Emulation.setDeviceMetricsOverride',{width:1000,height:820,deviceScaleFactor:1,mobile:false});
  await run('Page.navigate',{url:url+'manifest.webmanifest'});
  await until(()=>ev('location.href.startsWith('+JSON.stringify(url)+')'),'Local manifest unavailable');
  await ev('(async()=>{window.reference=await import("/mascot.js");document.body.replaceChildren();document.body.style.margin="0";window.fixtureStill=true;window.fixtureMood="Tender";const stage=document.createElement("section");const canvas=document.createElement("canvas");canvas.hidden=true;const photo=document.createElement("img");photo.src="/assets/velvet-bud.png";[stage,canvas,photo].forEach(x=>x.style.width="640px");stage.style.height="640px";stage.append(photo,canvas);document.body.append(stage);window.stage=stage;window.canvas=canvas;window.dispose=reference.mountVelvetBud(stage,()=>fixtureMood,()=>fixtureStill);window.wake=()=>stage.dispatchEvent(new Event("loom:mascot-update"));window.readGlints=(source,w,h)=>{const s=w/640,p=source.getImageData(0,0,w,h).data;const out=[];for(const [x0,x1] of [[262,307],[388,432]]){let n=0,sx=0,sy=0;for(let y=Math.floor(311*s);y<Math.floor(390*s);y++){for(let x=Math.floor(x0*s);x<Math.floor(x1*s);x++){const at=(y*w+x)*4;if(p[at]>236&&p[at+1]>214&&p[at+2]>186&&p[at+3]>175){n++;sx+=x;sy+=y;}}}out.push(n?[sx/(n*s),sy/(n*s),n]:null);}return out;};window.eyes=()=>readGlints(canvas.getContext("2d"),canvas.width,canvas.height);})()');
  await until(()=>ev('!canvas.hidden&&stage.dataset.rendered==="velvet"&&stage.dataset.motionState==="still"'),'Forward sprite unavailable');
  const rest=await ev('eyes()');
  assert.ok(rest[0]&&rest[1],JSON.stringify(rest));
  assert.ok(Math.abs(rest[0][1]-rest[1][1])<1.8,JSON.stringify(rest));
  if(generate){
    const png=await ev('canvas.toDataURL("image/png").split(",")[1]');
    await writeFile('app/assets/velvet-bud-forward.png',Buffer.from(png,'base64'));
  }
  const staticPair=await ev('(async()=>{const make=async src=>{const i=new Image();i.src=src;await i.decode();const c=Object.assign(document.createElement("canvas"),{width:640,height:640}),x=c.getContext("2d");x.drawImage(i,0,0,640,640);return [i,readGlints(x,640,640)];}; const [orig,a]=await make("/assets/velvet-bud.png"),[fresh,b]=await make(reference.velvetBudSource);window.comparison=Object.assign(document.createElement("canvas"),{width:900,height:510});const x=comparison.getContext("2d");x.fillStyle="#f9ebe7";x.fillRect(0,0,900,510);x.fillStyle="#392833";x.font="26px Georgia";x.fillText("Previous Ember",40,50);x.fillText("Forward-facing Ember",480,50);x.drawImage(orig,0,28,450,450);x.drawImage(fresh,450,28,450,450);return {a,b};})()');
  assert.ok(staticPair.b.every(Boolean));
  assert.ok(Math.abs(staticPair.b[0][1]-staticPair.b[1][1])<1.8,JSON.stringify(staticPair));
  if(generate)await writeFile('ember-before-after.png',Buffer.from(await ev('comparison.toDataURL("image/png").split(",")[1]'),'base64'));
  await ev('window.fixtureStill=false; const r=stage.getBoundingClientRect();stage.dispatchEvent(new PointerEvent("pointermove",{pointerType:"mouse",clientX:r.right-2,clientY:r.top+24}));wake()');
  async function sample(samples){
    const stats={eyeLines:0,closed:0,drift:0,change:false};
    let first=null;
    for(let k=0;k<samples;k++){
      const [a,b,data]=await ev('[...eyes(),canvas.toDataURL("image/png").slice(-176)]');
      first??=data;stats.change||=first!==data;
      if(a&&b){
        stats.eyeLines++;stats.drift=Math.max(stats.drift,Math.abs(a[1]-b[1]));
        assert.ok(Math.abs((a[0]+b[0])/2-(rest[0][0]+rest[1][0])/2)<7,'The gaze drifted horizontally');
      }else stats.closed++;
      await sleep(40);
    }
    return stats;
  }
  const right=await sample(53);
  await ev('const r2=stage.getBoundingClientRect();stage.dispatchEvent(new PointerEvent("pointermove",{pointerType:"mouse",clientX:r2.left+2,clientY:r2.bottom-24}));stage.dispatchEvent(new Event("click"));');
  const left=await sample(53);
  assert.ok(right.eyeLines>18&&left.eyeLines>18);
  assert.ok(right.change||left.change);
  assert.ok(Math.max(right.drift,left.drift)<7,JSON.stringify({right,left}));
  // Eye height still differs for mood, while centered eyes and the mouth stay on the same face.
  await ev('fixtureStill=true;fixtureMood="Calm";wake()');
  await until(()=>ev('stage.dataset.expression==="Calm"'),'Calm pose unavailable');
  assert.ok(await ev('eyes().every(Boolean)'),'Calm should have open, centered eyes between blinks');
  assert.deepEqual(errors,[]);
  console.log('Ember front-facing: balanced eyes at rest, no sideways pupils under either pointer extreme, animated canvas changes, and calm still keeps open eyes.');
  console.log(JSON.stringify({staticPair,rest,right,left}));
}finally{
  ws?.close();chrome.kill();server.kill();await sleep(450);
  const rel=path.relative(os.tmpdir(),profile);
  if(/^loom-ember-forward-qa-[a-z0-9]+$/i.test(rel))await rm(profile,{recursive:true,force:true,maxRetries:2}).catch(()=>{});
}
