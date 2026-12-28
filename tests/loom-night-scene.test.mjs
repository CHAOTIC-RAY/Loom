import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {bindNightScene,createNightSceneShuffle} from '../app/loom-night-visual-link.js';
import {nightSceneIds,firstNightScene,frameNightScene,mountNightScene,nightSceneCueEnvelope,paintNightScene,pickNightScene} from '../app/loom-night-scene.js';
const state=(levels,playing=true)=>({playing,selected:new Set(Object.keys(levels)),levels:new Map(Object.entries(levels))});

test('sleep dimming stops scene work without changing audio, waking restores automatic rotation',t=>{
 const frames=new Map(),doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}}});
 let id=0,view,positionMs=0;
 for(const [key,value] of Object.entries({
  document:doc,matchMedia:()=>new EventTarget(),
  requestAnimationFrame:fn=>{frames.set(++id,fn);return id},cancelAnimationFrame:key=>frames.delete(key)
 })){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key]});
 }
 const link=bindNightScene({root:{dataset:{}},update:next=>{view=next},destroy(){}},{
  timelines:{},readTimeline:()=>({positionMs,sampledAt:Date.now(),receivedAt:Date.now()})
 });
 const mix=state({window:65});
 const tick=time=>{const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(time))};
 link.update(mix);
 tick(100);
 assert.equal(view.sceneOverride,'cabin');
 assert.equal(link.nextWallpaper,undefined);
 link.setDimmed(true);
 assert.equal(frames.size,0);
 assert.equal(view.playing,false);
 assert.equal(mix.playing,true);
 positionMs=70000;link.setDimmed(false);tick(200);
 assert.equal(view.playing,true);
 assert.notEqual(view.sceneOverride,'cabin');
 link.destroy();
 assert.equal(frames.size,0);
});

test('pixel art follows strongest track, ignores muted layers, and resists slider jitter',()=>{
 assert.equal(pickNightScene(state({window:65,pad:41})),'cabin');
 assert.equal(pickNightScene(state({hearth:85,waves:48})),'camp');
 assert.equal(pickNightScene(state({waves:70,fan:0})),'shore');
 assert.equal(pickNightScene(state({bells:52,keys:41,thunder:8})),'quiet');
 assert.equal(pickNightScene(state({thunder:72})),'cabin');
 assert.equal(pickNightScene(state({hearth:0,wind:0})),'quiet');
 assert.equal(pickNightScene(state({window:41,waves:45}),'cabin'),'cabin');
 assert.equal(pickNightScene(state({window:41,waves:49}),'cabin'),'shore');
});
test('all eight scenes have distinct local compositions sized for each aspect',async()=>{
 const formats={tall:[144,280],portrait:[144,208],square:[192,176],wide:[280,144]};
 const clips=[];
 for(const [format,[w,h]] of Object.entries(formats)){
  assert.equal(frameNightScene(w,h),format);
  for(const id of nightSceneIds){
   const clip=await readFile(new URL('../app/assets/night-scene/'+id+'-'+format+'.webp',import.meta.url));
   clips.push(clip);
   assert.equal(clip.subarray(8,16).toString(),'WEBPVP8L');
   const dims=clip.readUInt32LE(21);
   assert.equal((dims&0x3fff)+1,w);
   assert.equal(((dims>>14)&0x3fff)+1,h);
  }
 }
 assert.ok(clips.reduce((sum,clip)=>sum+clip.length,0)<470000);
 assert.equal(new Set(clips.map(clip=>clip.toString('base64'))).size,32);
 // The illustrated focal subjects stay inside the visible portion on phones and desktop.
 for(const [w,h] of [[320,700],[393,609],[540,595],[760,650],[1366,590],[740,273]]) {
  const [aw,ah]=formats[frameNightScene(w,h)];
  const scale=Math.max(w/aw,h/ah);
  assert.ok(w/scale>=100);
  assert.ok((ah-h/scale)/2<=ah*.30 && (ah+h/scale)/2>=ah*.67);
 }
});
function fakeCanvas(){
 const ops=[];
 const ctx={ops,globalAlpha:1,fillStyle:'',clearRect(){ops.push(['clear']);},fillRect(x,y,w,h){ops.push([this.fillStyle,x,y,w,h,this.globalAlpha]);},
 beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){ops.push(['polygon',this.fillStyle,this.globalAlpha]);}};
 return ctx;
}
test('audio cue has a smooth bounded rise, does not appear before its timestamp, and cannot stack to a flash',()=>{
 assert.equal(nightSceneCueEnvelope('thunder',-5),0);
 assert.equal(nightSceneCueEnvelope('thunder',0),0);
 assert.equal(nightSceneCueEnvelope('thunder',225),1);
 assert.equal(nightSceneCueEnvelope('thunder',880),0);
 const ctx=fakeCanvas(),cue={kind:'thunder',at:1000,strength:1};
 paintNightScene(ctx,'cabin',500,[cue],999);
 assert.ok(!ctx.ops.some(([col])=>col==='#a993d2'));
 ctx.ops.length=0;
 paintNightScene(ctx,'cabin',500,[cue,cue,cue],1225);
 const glow=ctx.ops.filter(([col])=>col==='#a993d2');
 assert.ok(glow.length>10);assert.ok(glow.every(op=>op.at(-1)<=.14));
 ctx.ops.length=0;paintNightScene(ctx,'quiet',500,[cue],1225);
 const lit=ctx.ops.filter(([col])=>col==='#a993d2');
 assert.equal(lit.length,1);
 assert.deepEqual(lit[0].slice(1,5),[67,61,42,18]);
 assert.ok(lit[0].at(-1)<=.1);
 const dry=fakeCanvas(),wet=fakeCanvas();
 paintNightScene(dry,'cabin',500,[],500,0);paintNightScene(wet,'cabin',500,[],500,1);
 assert.ok(wet.ops.length>dry.ops.length+100);
});
test('hero loads only its active poster, settles before replacing it, and shuts down animations',async t=>{
 const old={},who={listeners:new Map()},pref={listeners:new Map(),matches:false};
 for(const o of [who,pref]){
  o.addEventListener=(key,fn)=>o.listeners.set(key,fn);o.removeEventListener=key=>o.listeners.delete(key);
 }
 who.hidden=false;who.documentElement={dataset:{}};
 let now=0,sequence=0;
 const frames=new Map(),timers=new Map(),loads=[];
 const context=fakeCanvas();
 const node=tag=>{
  const n={tag,attributes:{},dataset:{},append(...kids){this.kids=kids},setAttribute(k,v){this.attributes[k]=v;}};
  if(tag==='canvas')n.getContext=()=>context;
  if(tag==='img')Object.defineProperty(n,'src',{set:url=>loads.push(url)});
  return n;
 };
 for(const [key,value] of Object.entries({
  document:who,matchMedia:()=>pref,
  requestAnimationFrame:fn=>{frames.set(++sequence,fn);return sequence},
  cancelAnimationFrame:id=>frames.delete(id),
  setTimeout:fn=>{timers.set(++sequence,fn);return sequence},
  clearTimeout:id=>timers.delete(id),
 })){
  old[key]=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
 }
 t.mock.method(performance,'now',()=>now);
 let dispose=()=>{};
 t.after(()=>{dispose();for(const [key,desc] of Object.entries(old)){if(desc)Object.defineProperty(globalThis,key,desc);else delete globalThis[key];}});
 const step=time=>{now=time;const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(now));};
 const flush=()=>{const pending=[...timers.values()];timers.clear();pending.forEach(fn=>fn());};
 const hero=mountNightScene({node});dispose=hero.destroy;
 hero.update(state({window:70,pad:25},false));
 assert.equal(loads.length,1);assert.match(loads[0],/cabin-portrait.webp$/u);
 assert.equal(frames.size,0);
 hero.update(state({window:70,pad:25}));step(20);
 assert.equal(frames.size,1);
 assert.equal(hero.cue({kind:'thunder',at:150,strength:.6}),true);
 step(140);assert.ok(!context.ops.some(op=>op[0]==='#a993d2'));
 step(350);assert.ok(context.ops.some(op=>op[0]==='#a993d2'));
 hero.update(state({window:70,waves:74}));
 assert.equal(timers.size,0);
 hero.update(state({window:65,waves:90}));
 assert.equal(timers.size,1);assert.equal(loads.length,1);
 flush();assert.equal(hero.root.dataset.scene,'shore');
 assert.match(loads.at(-1),/shore-portrait.webp$/u);
 pref.matches=true;pref.listeners.get('change')();
 assert.equal(frames.size,0);assert.equal(hero.cue({kind:'wave',at:400}),false);
 pref.matches=false;pref.listeners.get('change')();
 who.hidden=true;who.listeners.get('visibilitychange')();
 assert.equal(frames.size,0);
 who.hidden=false;who.listeners.get('visibilitychange')();assert.equal(frames.size,1);
 hero.update(state({waves:0}));assert.equal(frames.size,0);
 hero.destroy();assert.equal(pref.listeners.size,0);assert.equal(who.listeners.size,0);
});


test('the first explicit audible choice wins over defaults and later choices',()=>{
 const mix=state({window:65,pad:40,hearth:45,waves:55});
 assert.equal(firstNightScene(mix,['hearth','waves']),'camp');
 assert.equal(firstNightScene(state({window:65,pad:40,hearth:0,waves:55}),['hearth','waves']),'shore');
 assert.equal(firstNightScene(mix,[]),'cabin');
 assert.equal(firstNightScene(state({pad:40,keys:55}),['absent','keys']),'quiet');
});

test('shuffle uses audio time, waits for music or a bounded grace, and never repeats adjacent scenes',()=>{
 const s=createNightSceneShuffle({min:1000,spread:0,grace:400,random:()=>0});
 s.reset('camp');
 assert.equal(s.step(0),null);
 assert.equal(s.step(920,{music:true,cue:true}),null);
 for(let i=0;i<5;i++)assert.equal(s.step(920),null); // paused audio clock
 assert.equal(s.step(1001,{music:true}),null);
 const one=s.step(1210,{music:true,cue:true});
 assert.notEqual(one,'camp');
 assert.equal(s.step(2599,{music:true}),null);
 const two=s.step(2610,{music:true});
 const three=s.step(3610);
 assert.equal(new Set(['camp',one,two,three]).size,4);
 assert.notEqual(s.step(4610),three);
 assert.equal(s.step(80),null); // reset clock after reattaching
});
