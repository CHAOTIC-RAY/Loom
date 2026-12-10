import assert from 'node:assert/strict';
import test from 'node:test';
import {
 allLoopsClosed,applyColoringEdits,coloringReplayPace,compactColoringHistory,loopRoutes,makeGardenPath,makePetalLoops,mountQuietGames,pathRoutes,readColoringHistory,reachablePath,rotatePath,shufflePairs
} from '../app/loom-quiet-games.js';

test('all garden boards start unsolved and are solved using rotations only',()=>{
 pathRoutes.forEach((route,i)=>{
  const {start,solution}=makeGardenPath(i);
  assert.equal(reachablePath(start).has(15),false);
  assert.deepEqual([...reachablePath(solution)].sort(),[...route].sort());
  start.forEach((mask,index)=>{
   const rotations=[mask];
   for(let j=0;j<3;j++)rotations.push(rotatePath(rotations.at(-1)));
   assert.ok(rotations.includes(solution[index]));
   if(index===0||index===15)assert.equal(solution[index],mask);
  });
 });
});
test('all four Petal Loops boards start open and can close every port without endpoints',()=>{
 for(let round=0;round<loopRoutes.length;round++){
  const {start,solution}=makePetalLoops(round);
  assert.equal(allLoopsClosed(start),false);
  assert.equal(allLoopsClosed(solution),true);
  assert.equal(allLoopsClosed(Array(16).fill(0)),false);
  assert.equal(allLoopsClosed(solution.slice(0,-1)),false);
  solution.forEach((mask,i)=>{
   assert.equal(mask.toString(2).replace(/0/g,'').length,2);
   const a=start[i],b=rotatePath(a),c=rotatePath(b),d=rotatePath(c);
   assert.ok([a,b,c,d].includes(mask));
  });
 }
});
test('memory deck contains six fair pairs after shuffle',()=>{
 const deck=shufflePairs(()=>.184);
 assert.deepEqual([...deck].sort(),[0,0,1,1,2,2,3,3,4,4,5,5]);
 assert.notDeepEqual(deck,[0,1,2,3,4,5,0,1,2,3,4,5]);
});
test('replay reconstructs recolors and erases in chronological order',()=>{
 const blank=applyColoringEdits([]);
 assert.equal(blank.length,11);
 const edits=[[4,'rose'],[2,'blue'],[4,'sage'],[2,blank[2]],[10,'sky']];
 const stages=edits.map((_,i)=>applyColoringEdits(edits.slice(0,i+1)));
 assert.deepEqual(stages.map(stage=>[stage[2],stage[4],stage[10]]),[
  [blank[2],'rose',blank[10]],['blue','rose',blank[10]],['blue','sage',blank[10]],
  [blank[2],'sage',blank[10]],[blank[2],'sage','sky']
 ]);
 for(const count of [1,48,220,1000]){
  const {step,opening,hold}=coloringReplayPace(count);
  assert.ok(step<=150 && step>0);
  assert.ok(step*count+opening+hold<=6840.01);
 }
});

test('saved coloring is bounded, validated, and compacts without losing the visible art',()=>{
 const valid=[[0,'#ed96b0'],[1,'#9fc296']];
 assert.deepEqual(readColoringHistory(JSON.stringify({edits:valid,compacted:true})),{history:valid,compacted:true});
 for(const edits of [[[50,'#ed96b0']],[[0,'url(evil)']],[[1.2,'#ed96b0']],new Array(501).fill(valid[0])]){
  assert.deepEqual(readColoringHistory(JSON.stringify({edits,compacted:true})),{history:[],compacted:false});
 }
 const history=Array.from({length:555},(_,i)=>[i%11,valid[i%2][1]]);
 const compressed=compactColoringHistory(history);
 assert.ok(compressed.length<=500);
 assert.deepEqual(applyColoringEdits(compressed),applyColoringEdits(history));
 assert.deepEqual(readColoringHistory(JSON.stringify({edits:compressed,compacted:true})).history,compressed);
});

class Element{
 constructor(tag,text,cls){this.tag=tag;this.textContent=text??'';this.className=cls??'';this.children=[];this.dataset={};this.attrib={};this.handlers={};this.style={setProperty(){}}}
 append(...elements){this.children.push(...elements)}
 prepend(...elements){this.children.unshift(...elements)}
 replaceChildren(...elements){this.children=elements}
 setAttribute(k,v){this.attrib[k]=String(v)}
 getAttribute(k){return this.attrib[k]}
 addEventListener(event,fn){(this.handlers[event]??=[]).push(fn)}
 focus(){document.activeElement=this}
 send(event,data={}){for(const fn of this.handlers[event]??[])fn(data)}
 set innerHTML(markup){this.children=Array.from(markup.matchAll(/<(?:path|ellipse|circle)\b/g),()=>new Element('path'))}
 get firstChild(){return this.children[0]}
}
const node=(...args)=>new Element(...args);
const add=(e,...children)=>{e.append(...children.filter(Boolean));return e};
const button=(text,cb,cls)=>{const e=node('button',text,cls);e.addEventListener('click',cb);return e};
const find=(root,pred)=>[...(pred(root)?[root]:[]),...root.children.flatMap(c=>find(c,pred))];
const byText=(root,text)=>find(root,e=>e.textContent===text)[0];
const click=e=>{if(!e.disabled)e.send('click')};

test('coloring is keyboard playable, can erase, replay, stop, and reset with no video encoder',async()=>{
 const last={document:globalThis.document,localStorage:globalThis.localStorage,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 globalThis.document={createElementNS:(ns,t)=>node(t)};
 const storage=new Map();
 globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 let frame=0,clock=0;const tasks=new Map();
 globalThis.requestAnimationFrame=callback=>{tasks.set(++frame,callback);return frame};
 globalThis.cancelAnimationFrame=id=>tasks.delete(id);
 const runFrames=async(n)=>{for(let i=0;i<n;i++){
  const batch=[...tasks.values()];tasks.clear();clock+=160;batch.forEach(task=>task(clock));
  await Promise.resolve();
 }};
 try{
  const {root,stop}=mountQuietGames({node,add,button});
  const tile=find(root,e=>e.getAttribute('aria-label')?.startsWith('Flower Coloring'))[0];
  click(tile);
  assert.equal(document.activeElement.textContent,'Flower Coloring');
  const petals=find(root,e=>e.getAttribute('data-region')!==undefined);
  const first=petals[2],second=petals[3],paper=first.getAttribute('fill');
  first.send('keydown',{key:' ',preventDefault(){}});
  const rose=first.getAttribute('fill');
  assert.notEqual(rose,paper);
  click(byText(root,'Lilac'));click(second);
  const lilac=second.getAttribute('fill');assert.notEqual(lilac,rose);
  click(byText(root,'Erase'));click(first);
  assert.equal(first.getAttribute('fill'),paper);
  assert.equal(byText(root,'Save replay video').hidden,true);
  click(byText(root,'Replay coloring'));
  await runFrames(1);assert.equal(second.getAttribute('fill'),paper);
  await runFrames(3);assert.equal(first.getAttribute('fill'),rose);assert.equal(second.getAttribute('fill'),lilac);
  await runFrames(8);assert.equal(first.getAttribute('fill'),paper);
  assert.ok(byText(root,'Replay complete.'));
  click(byText(root,'Replay coloring'));stop();
  await Promise.resolve();await Promise.resolve();
  assert.ok(byText(root,'Replay stopped.'));
  assert.equal(tasks.size,0);
  const reopened=mountQuietGames({node,add,button}).root;
  click(find(reopened,e=>e.getAttribute('aria-label')?.startsWith('Flower Coloring'))[0]);
  assert.equal(find(reopened,e=>e.getAttribute('data-region')==='3')[0].getAttribute('fill'),lilac);
  click(byText(root,'New page'));
  assert.equal(storage.size,0);
  assert.ok(petals.every(p=>p.getAttribute('fill')===paper));
  assert.ok(byText(root,'Replay coloring').disabled);
  click(byText(root,'‹ All games'));
  assert.equal(document.activeElement,tile);
 }finally{Object.assign(globalThis,last)}
});


test('loop tiles can be solved and reset, and optional games open inside the same collection',()=>{
 const previous=globalThis.document;
 globalThis.document={createElementNS:(_,tag)=>node(tag)};
 const byLabel=(root,text)=>find(root,e=>e.getAttribute('aria-label')?.startsWith(text))[0];
 let closed=0;
 try{
  const {root}=mountQuietGames({node,add,button,mountShadeGame:()=>({root:node('span','Gradient preview'),stop(){closed++}}),mountDreamGrove:()=>node('span','Dream preview')});
  click(byLabel(root,'Petal Loops'));
  const board=find(root,e=>e.getAttribute('aria-label')==='Ribbon loop tiles')[0];
  const {start,solution}=makePetalLoops();
  for(let i=0;i<16;i++){
   let value=start[i];
   while(value!==solution[i]&&board.dataset.solved!=='true'){
    click(board.children[i]);value=rotatePath(value);
   }
  }
  assert.equal(board.dataset.solved,'true');
  assert.ok(byText(root,'Every ribbon comes full circle.'));
  click(byText(root,'Next board'));
  assert.equal(board.dataset.solved,'false');
  click(byText(root,'‹ All games'));
  click(byLabel(root,'Shade Garden'));
  assert.ok(byText(root,'Gradient preview'));
  click(byText(root,'‹ All games'));
  assert.equal(closed,1);
  click(byLabel(root,'Dream Grove'));
  assert.ok(byText(root,'Dream preview'));
 }finally{globalThis.document=previous}
});

test('two illustrated pages have many independently addressable bounded fill areas',async()=>{
 const {coloringPages}=await import('../app/loom-quiet-games.js');
 assert.deepEqual(coloringPages.map(p=>p.id),['quick-flower','peony-mandala','moon-garden']);
 for(const page of coloringPages.slice(1)){
  assert.ok(page.regions.length>=95);
  assert.ok(page.ink.length>1000);
  assert.ok(page.regions.every(r=>/^M[0-9., MZ]+Z$/.test(r.d)));
  assert.equal(new Set(page.regions.map(r=>r.label)).size,page.regions.length);
  const i=page.regions.length-1,edits=[[i,'#ed96b0']];
  assert.equal(readColoringHistory(JSON.stringify({edits})).history.length,0);
  assert.deepEqual(readColoringHistory(JSON.stringify({edits}),page).history,edits);
  assert.equal(applyColoringEdits(edits,page)[i],'#ed96b0');
 }
});
test('switching detailed drawings preserves each painting, supports undo, does not replace the original',()=>{
 const previous={document:globalThis.document,localStorage:globalThis.localStorage};
 globalThis.document={createElementNS:(_,tag)=>node(tag)};
 const store=new Map();
 globalThis.localStorage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
 try{
  const {root}=mountQuietGames({node,add,button});
  click(find(root,e=>e.getAttribute('aria-label')?.startsWith('Flower Coloring'))[0]);
  const first=()=>find(root,e=>e.getAttribute('data-region')==='0')[0];
  click(first());
  click(byText(root,'Peony Mandala'));
  const empty=first().getAttribute('fill');
  click(first());
  click(byText(root,'Moon Garden'));
  assert.equal(first().getAttribute('fill'),empty);
  click(byText(root,'Lilac'));click(first());
  assert.equal(store.size,3);
  click(byText(root,'Undo'));
  assert.equal(first().getAttribute('fill'),empty);
  click(byText(root,'Peony Mandala'));
  assert.equal(first().getAttribute('fill'),'#ed96b0');
  click(byText(root,'Clear colors'));
  assert.equal(first().getAttribute('fill'),'#ed96b0');
  click(byText(root,'Clear colors'));
  assert.equal(first().getAttribute('fill'),empty);
  click(byText(root,'Quick Flower'));
  assert.equal(first().getAttribute('fill'),'#ed96b0');
 }finally{Object.assign(globalThis,previous)}
});
