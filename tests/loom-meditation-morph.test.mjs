import test from 'node:test';
import assert from 'node:assert/strict';
import {breathingCue,flowerFrame,mountPetalMeditation} from '../app/loom-meditation.js';

const pathPoints=d=>d.match(/[MC][^MCZ]+/g).map(segment=>segment.slice(1).split(' ').map(Number).slice(-2));
function tips(d){
 const r=pathPoints(d).slice(0,-1).map(([x,y])=>Math.hypot(x-200,y-200));
 return r.filter((v,i)=>v>r[(i+r.length-1)%r.length]&&v>=r[(i+1)%r.length]).length;
}
test('rose, lotus, and daisy have distinct radial outlines and palettes',()=>{
 const forms=[0,8000,16000].map(flowerFrame);
 assert.deepEqual(forms.map(form=>tips(form.d)),[6,5,9]);
 assert.equal(new Set(forms.map(form=>form.glow)).size,3);
 assert.equal(new Set(forms.map(form=>form.colors.join())).size,3);
 assert.ok(forms.every(form=>form.colors.length===14&&pathPoints(form.d).length===73));
 assert.ok(forms.every(form=>pathPoints(form.d).flat().every(x=>Number.isFinite(x)&&x>=20&&x<=380)));
});
test('the same closed path topology interpolates continuously through the loop seam',()=>{
 const start=flowerFrame(0), halfway=flowerFrame(4000), next=flowerFrame(8000);
 assert.deepEqual(flowerFrame(24000),start);
 assert.deepEqual(flowerFrame(-900),start);
 assert.deepEqual(flowerFrame(NaN),start);
 assert.notEqual(halfway.d,start.d);assert.notEqual(halfway.d,next.d);
 assert.notDeepEqual(halfway.colors,start.colors);assert.notDeepEqual(halfway.colors,next.colors);
 for(const border of [8000,16000,24000]){
  const left=pathPoints(flowerFrame(border-1).d).flat();
  const right=pathPoints(flowerFrame(border+1).d).flat();
  assert.equal(left.length,right.length);
  assert.ok(left.every((v,i)=>Math.abs(v-right[i])<.11));
 }
 assert.deepEqual([0,3999,4000,7999,8000,12000].map(breathingCue),[
  'Breathe in gently','Breathe in gently','Breathe out gently','Breathe out gently','Breathe in gently','Breathe out gently'
 ]);
});
test('running art morphs; pause, background, reduced motion and cleanup stop it',t=>{
 let count=0,now=0;
 const queue=new Map(),events=new Map(),mediaEvents=new Map();
 class Element{
  constructor(text=null,cls=''){
   this.className=cls;this.textContent=text;this.attributes=new Map();this.dataset={};this.children=[];
   const styles=new Map();
   this.style={getPropertyValue:k=>styles.get(k)||'',setProperty:(k,v)=>styles.set(k,v)};
  }
  getAttribute(k){return this.attributes.get(k)??null;}
  setAttribute(k,v){this.attributes.set(k,String(v));if(k==='class')this.className=String(v);}
  append(...nodes){this.children.push(...nodes);}
  addEventListener(){}
 }
 const document={
  hidden:false,createElementNS:()=>new Element(),
  addEventListener:(key,fn)=>events.set(key,fn),removeEventListener:key=>events.delete(key)
 };
 const media={
  matches:false,
  addEventListener:(key,fn)=>mediaEvents.set(key,fn),removeEventListener:key=>mediaEvents.delete(key)
 };
 const old={};let cleanup=()=>{};
 for(const [key,value] of Object.entries({
  document,matchMedia:()=>media,
  requestAnimationFrame:fn=>{queue.set(++count,fn);return count;},
  cancelAnimationFrame:key=>queue.delete(key)
 })){
  old[key]=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 }
 t.after(()=>{cleanup();for(const [key,desc] of Object.entries(old)){if(desc)Object.defineProperty(globalThis,key,desc);else delete globalThis[key];}});
 t.mock.method(performance,'now',()=>now);
 const node=(_,label,cls)=>new Element(label,cls);
 const add=(e,...kids)=>{e.append(...kids);return e;};
 const button=(label,click)=>Object.assign(new Element(label),{click});
 const {root,stop}=mountPetalMeditation({node,add,button,primary:button});
 cleanup=stop;
 const find=(root,cls)=>root.className===cls?root:root.children.map(child=>find(child,cls)).find(Boolean);
 const outline=find(root,'loom-flower-outline'),toggle=find(root,'loom-meditation-controls').children[0];
 const initial=outline.getAttribute('d');
 const step=(time)=>{now=time;const pending=[...queue.values()];queue.clear();pending.forEach(fn=>fn(now));};
 toggle.click();step(2700);
 assert.notEqual(outline.getAttribute('d'),initial);
 toggle.click();const paused=outline.getAttribute('d');step(7100);
 assert.equal(queue.size,0);assert.equal(outline.getAttribute('d'),paused);
 toggle.click();step(8800);
 assert.notEqual(outline.getAttribute('d'),paused);
 document.hidden=true;events.get('visibilitychange')();
 assert.equal(root.dataset.running,'false');assert.equal(queue.size,0);
 document.hidden=false;
 toggle.click();media.matches=true;mediaEvents.get('change')();
 step(14000);
 assert.equal(outline.getAttribute('d'),initial);assert.equal(queue.size,0);
 assert.equal(root.dataset.still,'true');
 stop(); assert.equal(events.size,0);assert.equal(mediaEvents.size,0);
});
