import test from 'node:test';
import assert from 'node:assert/strict';
import {SCENES,SCENE_BY_ID,DEFAULT_BACKGROUND,normalizeBackground,sceneProgress,sceneAccent,sceneGlassProfile,photoAccent,visibleSceneStrength,paintScene} from '../app/loom-background-scenes.js';
import {readBackground,readAppearancePresets,saveAppearancePreset,applyAppearancePreset,presetValues,backgroundControls,mountAppearanceStudio} from '../app/loom-background.js';

const fakeStorage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}};
const photo='data:image/jpeg;base64,'+'A'.repeat(24);
test('appearance library has distinct selectable presets, including all old choices and new ASCII art',()=>{
 assert.equal(new Set(SCENES.map(s=>s.id)).size,SCENES.length);
 assert.ok(SCENES.length>=15);
 for(const id of ['default','flower','dawn','lagoon','photo','paper-garden','rose-hour','stillwater','velvet-bloom','moonlit','pixel-meadow','ascii-bloom','ascii-tide','ascii-orbit'])assert.ok(SCENE_BY_ID[id],id);
 assert.equal(normalizeBackground({mode:'bad',strength:100,density:-10,filter:'bad',motion:'bad',sensitivity:NaN,accent:'bad',finish:'bad'}).mode,'default');
 assert.deepEqual(normalizeBackground(null),DEFAULT_BACKGROUND);
});
test('adaptive glass varies by scene, strength and theme and preserves explicit legacy finishes',()=>{
 assert.equal(DEFAULT_BACKGROUND.finish,'auto');
 assert.equal(normalizeBackground({mode:'paper-garden',finish:'solid'}).finish,'solid');
 assert.equal(normalizeBackground({mode:'paper-garden',finish:'soft'}).finish,'soft');
 const light=sceneGlassProfile({mode:'paper-garden',strength:60}),dark=sceneGlassProfile({mode:'moonlit',strength:60}),ascii=sceneGlassProfile({mode:'ascii-tide',strength:60}),photo=sceneGlassProfile({mode:'photo',strength:60});
 assert.notDeepEqual(light,dark);assert.ok(light.dark>light.light);assert.ok(dark.light>dark.dark);
 assert.ok(ascii.blur>light.blur);assert.ok(photo.light>=90&&photo.dark>=90);
 assert.ok(sceneGlassProfile({mode:'ascii-tide',strength:70}).light>sceneGlassProfile({mode:'ascii-tide',strength:10}).light);
 assert.deepEqual(sceneGlassProfile({mode:'paper-garden',finish:'solid'}),{light:100,dark:100,blur:0,label:'Solid',distortion:0});
 for(const scene of SCENES){
  const g=sceneGlassProfile({mode:scene.id,strength:70});
  assert.ok(g.light>=61&&g.light<=94);assert.ok(g.dark>=64&&g.dark<=94);
 }
});
test('automatic accent uses local photo colour and manual glass controls are independent, bounded and preserved',()=>{
 assert.equal(sceneAccent(normalizeBackground({mode:'paper-garden'})),'sage');
 assert.equal(photoAccent(Uint8Array.of(20,145,160,255,30,160,180,255)),'ocean');
 assert.equal(photoAccent(Uint8Array.of(202,202,202,255)),'ink');
 assert.equal(photoAccent(Uint8Array.of(220,135,35,255)),'amber');
 assert.equal(sceneAccent(normalizeBackground({mode:'photo'}),'ocean'),'ocean');
 assert.equal(sceneAccent(normalizeBackground({mode:'photo',accent:'rose'}),'ocean'),'rose');
 assert.ok(visibleSceneStrength({mode:'moonlit',strength:70},'light')<70);
 assert.ok(visibleSceneStrength({mode:'photo',strength:70},'dark')<70);
 assert.equal(visibleSceneStrength({mode:'paper-garden',strength:70},'light'),70);
 const custom=normalizeBackground({mode:'moonlit',opacity:78,distortion:88});
 assert.equal(sceneGlassProfile(custom).light,78);assert.equal(sceneGlassProfile(custom).dark,78);assert.equal(sceneGlassProfile(custom).distortion,88);
 assert.equal(normalizeBackground({opacity:1}).opacity,75);assert.equal(normalizeBackground({distortion:999}).distortion,100);
 const solid=sceneGlassProfile({...custom,finish:'solid'});assert.equal(solid.distortion,0);assert.equal(solid.light,100);
 assert.equal(presetValues(custom).opacity,78);assert.equal(presetValues(custom).distortion,88);
});
test('legacy data and large existing photos remain intact, and owner and partner choices stay separate',()=>{
 const s=fakeStorage(),legacy={mode:'flower',strength:40,filter:'warm',photo};
 s.setItem('loom-background-v1:owner',JSON.stringify(legacy));
 s.setItem('loom-background-v1:partner',JSON.stringify({mode:'moonlit',strength:25}));
 assert.deepEqual(Object.fromEntries(Object.keys(legacy).map(k=>[k,readBackground('owner',s)[k]])),legacy);
 assert.equal(readBackground('partner',s).mode,'moonlit');
 const oldPhoto='data:image/jpeg;base64,'+'A'.repeat(3000010);
 assert.equal(normalizeBackground({mode:'photo',photo:oldPhoto}).photo,oldPhoto);
});
test('saved presets are local by role, preserve existing selected photo, and do not duplicate bytes',()=>{
 const s=fakeStorage(),look={mode:'paper-garden',photo,strength:51,density:4,accent:'sage'};
 const p=saveAppearancePreset('owner','Botanical evening',look,s);
 assert.equal(readAppearancePresets('partner',s).length,0);
 assert.equal(readAppearancePresets('owner',s)[0].prefs.mode,'paper-garden');
 assert.equal('photo' in presetValues(look),false);
 assert.equal(s.getItem('loom-appearance-presets-v1:owner').includes(photo),false);
 assert.equal(applyAppearancePreset(p,{photo}).photo,photo);
 const updated=saveAppearancePreset('owner','Botanical evening',{mode:'moonlit'},s);
 assert.equal(updated.id,p.id);
 assert.equal(readAppearancePresets('owner',s).length,1);
 for(let i=0;i<15;i++)saveAppearancePreset('owner','Look '+i,look,s);
 assert.equal(readAppearancePresets('owner',s).length,12);
});
test('scroll progress reverses, responds to small swipes, caps sensitivity, and stays composed in no-overflow/reduced-motion mode',()=>{
 const p=normalizeBackground({mode:'paper-garden',sensitivity:70});
 const path=[0,15,100,250,1000,250,100,15,0].map(x=>sceneProgress(x,1000,p));
 assert.equal(path[0],0);assert.equal(path[4],1);assert.equal(path[0],path[8]);assert.equal(path[1],path[7]);assert.equal(path[2],path[6]);
 assert.ok(path[1]>.005);assert.ok(path[3]>path[2]);
 assert.equal(sceneProgress(0,0,p),1);assert.equal(sceneProgress(0,1500,p,true),1);
 assert.equal(sceneProgress(0,1500,{motion:'still'}),1);
 assert.ok(sceneProgress(100,1000,{motion:'scroll',sensitivity:100})>sceneProgress(100,1000,{motion:'gentle',sensitivity:10}));
 assert.equal(sceneAccent(normalizeBackground({mode:'ascii-tide',accent:'preset'})),'ocean');
 assert.equal(sceneAccent(normalizeBackground({mode:'paper-garden',accent:'theme'})),'theme');
});
function recordedCanvas(){
 const trace=[];
 const ctx=new Proxy({},{
  get(_o,k){if(k==='createLinearGradient'||k==='createRadialGradient')return (...args)=>{trace.push([k,...args]);return {addColorStop:(...a)=>trace.push(['colorStop',...a])}};
   return (...args)=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a),String(k));trace.push([k,...args]);};
  },
  set(_o,k,val){trace.push([k,val&&typeof val==="object"?"gradient":val]);return true;}
 });
 return {ctx,trace}
}
test('every scene draws deterministic, distinct scroll states with finite geometry and no free-running timer',()=>{
 for(const s of SCENES.filter(s=>!['default','photo'].includes(s.id))){
  const p=normalizeBackground({mode:s.id,density:3,sensitivity:60});
  const a=recordedCanvas(),b=recordedCanvas(),c=recordedCanvas();
  paintScene(a.ctx,390,780,p,.25);paintScene(b.ctx,390,780,p,.8);paintScene(c.ctx,390,780,p,.25);
  assert.ok(a.trace.length>5,s.id);assert.notDeepEqual(a.trace,b.trace,s.id);assert.deepEqual(a.trace,c.trace,s.id);
  const d=recordedCanvas();paintScene(d.ctx,120,58,p,1);assert.ok(d.trace.length>0,s.id);
 }
});
class Element {
 constructor(tag,text='',className=''){this.tag=tag;this.textContent=text||'';this.className=className||'';this.children=[];this.dataset={};this.attrs={};this.style={};this.listeners={};this.classList={add:()=>{}};this.isConnected=true;this.value='';this.hidden=false;this.disabled=false;this.clientWidth=150;this.clientHeight=66;this.scrollTop=0;this.scrollHeight=200;}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,v){this.listeners[k]=v}
 getContext(){return recordedCanvas().ctx}
 queryAll(fn){return [this,...this.children.flatMap(e=>e.queryAll(fn))].filter(fn)}
}
test('appearance controls preview without writing to the device until Apply, and Cancel restores the original role look',()=>{
 const oldDescriptors=Object.fromEntries(['localStorage','Option','document','matchMedia','requestAnimationFrame','ResizeObserver'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const storage=fakeStorage();storage.setItem('loom-background-v1:owner',JSON.stringify({mode:'flower',photo}));
 const values={localStorage:storage,Option:class extends Element{constructor(label,value){super('option',label);this.value=value}},
  document:{createElement:tag=>new Element(tag),documentElement:{dataset:{}}},
  matchMedia:()=>({matches:false}),requestAnimationFrame:()=>1,ResizeObserver:undefined};
 for(const [k,v] of Object.entries(values))Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
 try{
  const node=(t,s,c)=>new Element(t,s,c),add=(e,...els)=>(e.append(...els),e),button=(s,fn)=>Object.assign(node('button',s),{onclick:fn});
  let back=0;const entry=backgroundControls({node,add,button,onOpen:()=>back++},'owner');entry.queryAll(e=>e.attrs['aria-label']==='Open appearance studio')[0].onclick();assert.equal(back,1);
  const panel=mountAppearanceStudio({node,add,button,onBack:()=>back++},'owner');
  const find=fn=>{const e=panel.queryAll(fn)[0];assert.ok(e);return e};
  const original=storage.getItem('loom-background-v1:owner');
  const tiles=panel.queryAll(e=>e.className==='skin-option');
  assert.equal(tiles.length,7);
  for(const tile of tiles){
   tile.onclick();
   assert.equal(tile.attrs['aria-pressed'],'true');
   assert.equal(tiles.filter(e=>e.attrs['aria-pressed']==='true').length,1);
   assert.equal(storage.getItem('loom-background-v1:owner'),original);
  }
  assert.ok(find(e=>e.tag==='section'&&e.className==='scenery-editor'));assert.equal(panel.queryAll(e=>e.tag==='dialog').length,0);
  assert.equal(panel.queryAll(e=>Boolean(e.dataset.scene)).length,SCENES.length);
  find(e=>e.className==='scenery-category'&&e.textContent==='Botanical').onclick();
  assert.equal(panel.queryAll(e=>Boolean(e.dataset.scene)).length,3);
  find(e=>e.className==='scenery-category'&&e.textContent==='All').onclick();
  assert.equal(panel.queryAll(e=>Boolean(e.dataset.scene)).length,SCENES.length);
  find(e=>e.dataset.scene==='paper-garden').onclick();
  assert.equal(storage.getItem('loom-background-v1:owner'),original);
  find(e=>e.dataset.scene==='ascii-orbit').onclick();
  find(e=>e.attrs['aria-label']==='Cancel changes').onclick();
  assert.equal(find(e=>e.dataset.scene==='flower').attrs['aria-pressed'],'true');
  find(e=>e.dataset.scene==='paper-garden').onclick();
  find(e=>e.textContent==='Apply appearance').onclick();
  assert.equal(readBackground('owner',storage).mode,'paper-garden');
  assert.equal(readBackground('owner',storage).finish,'auto');
  assert.equal(readBackground('owner',storage).photo,photo);
  assert.equal(readBackground('partner',storage).mode,'default');
 }finally{for(const [k,d] of Object.entries(oldDescriptors))if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}
});

test('page changes animate at most four surfaces, cancel stale work and honor reduced motion',async()=>{
 const {viewMotion,cancelViewMotion}=await import('../app/motion.js');
 const previous=globalThis.document;
 const dataset={reduced:'false'};
 globalThis.document={documentElement:{dataset}};
 const calls=[];
 const targets=Array.from({length:9},()=>({animate(frames,options){
  let end;
  const work={finished:new Promise(resolve=>{end=resolve}),cancel(){this.canceled=true;end()},frames,options};
  calls.push(work);return work;
 }}));
 const main={querySelectorAll:()=>targets};
 try{
  viewMotion(main,1);
  assert.equal(calls.length,4);
  viewMotion(main,-1);
  assert.ok(calls.slice(0,4).every(animation=>animation.canceled));
  assert.notEqual(calls[0].frames[0].transform,calls[4].frames[0].transform);
  dataset.reduced='true';viewMotion(main,1);
  assert.equal(calls.length,8);
  assert.ok(calls.every(animation=>animation.canceled));
 }finally{
  cancelViewMotion(main);
  if(previous===undefined)delete globalThis.document;else globalThis.document=previous;
 }
});
