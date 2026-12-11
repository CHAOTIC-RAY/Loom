import {pairsForRound,readPuzzleRound,rememberPuzzleWin} from '../app/loom-puzzle-levels.js';
import {endlessColoringPage,loadEndlessColorIndex,markEndlessColorLevel,nextEndlessColorLevel,readEndlessColorLevel} from '../app/loom-endless-coloring.js';
import {boundColorViewport,zoomColorViewport} from '../app/loom-color-gestures.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
 allLoopsClosed,applyColoringEdits,coloringCategories,coloringPages,coloringReplayPace,compactColoringHistory,loopRoutes,makeGardenPath,makePetalLoops,mountQuietGames,pathRoutes,readColoringHistory,readColoringPageState,reachablePath,rotatePath,shufflePairs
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
test('endless puzzles stay deterministic, diverse, and solvable well beyond the opening levels',()=>{
 const paths=new Set(),loops=new Set(),decks=new Set();
 for(let round=4;round<800;round++){
  const path=makeGardenPath(round),loop=makePetalLoops(round),deck=pairsForRound(round);
  paths.add(path.solution.join(','));loops.add(loop.start.join(','));decks.add(deck.join(','));
  assert.deepEqual(path,makeGardenPath(round));assert.deepEqual(loop,makePetalLoops(round));
  assert.equal(reachablePath(path.start).has(15),false,'unsolved path '+round);
  assert.equal(reachablePath(path.solution).has(15),true);
  assert.equal(allLoopsClosed(loop.start),false);
  assert.equal(allLoopsClosed(loop.solution),true);
  for(const {start,solution} of [path,loop])for(let i=0;i<16;i++){
   const a=start[i],b=rotatePath(a),c=rotatePath(b),d=rotatePath(c);assert.ok([a,b,c,d].includes(solution[i]));
  }
  assert.deepEqual(deck,pairsForRound(round));
  for(const face of new Set(deck))assert.equal(deck.filter(x=>x===face).length,2);
 }
 assert.ok(paths.size>100&&loops.size>650&&decks.size>700);
 assert.deepEqual([0,2,5,10].map(level=>pairsForRound(level).length),[8,12,16,20]);
});
test('puzzle progress is monotonic and remains separate across games',()=>{
 const old=globalThis.localStorage,store=new Map();
 globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 try{
  assert.equal(readPuzzleRound('path'),0);rememberPuzzleWin('path',3);
  assert.equal(readPuzzleRound('path'),4);rememberPuzzleWin('path',1);
  assert.equal(readPuzzleRound('path'),4);assert.equal(readPuzzleRound('loops'),0);
  store.set('loom-puzzle-level-v1:path','NaN');
  assert.equal(readPuzzleRound('path'),0);
 }finally{globalThis.localStorage=old}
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
const choose=(root,id)=>find(root,e=>e.dataset.colorPage===id)[0];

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
  assert.equal(document.activeElement.textContent,'Coloring library');
  assert.equal(find(root,e=>e.getAttribute('data-region')!==undefined).length,0);
  click(choose(root,'quick-flower'));
  assert.equal(document.activeElement.textContent,'Quick Flower');
  const petals=find(root,e=>e.getAttribute('data-region')!==undefined);
  const first=petals[2],second=petals[3],paper=first.getAttribute('fill');
  first.send('keydown',{key:' ',preventDefault(){}});
  const rose=first.getAttribute('fill');
  assert.notEqual(rose,paper);
  click(byText(root,'Lilac'));click(second);
  const lilac=second.getAttribute('fill');assert.notEqual(lilac,rose);
  click(byText(root,'Erase'));click(first);
  assert.equal(first.getAttribute('fill'),paper);
  assert.equal(byText(root,'Export').hidden,true);
  click(byText(root,'Replay'));
  await runFrames(1);assert.equal(second.getAttribute('fill'),paper);
  await runFrames(3);assert.equal(first.getAttribute('fill'),rose);assert.equal(second.getAttribute('fill'),lilac);
  await runFrames(8);assert.equal(first.getAttribute('fill'),paper);
  assert.ok(byText(root,'Replay complete.'));
  click(byText(root,'Replay'));stop();
  await Promise.resolve();await Promise.resolve();
  assert.ok(byText(root,'Replay stopped.'));
  assert.equal(tasks.size,0);
  const reopened=mountQuietGames({node,add,button}).root;
  click(find(reopened,e=>e.getAttribute('aria-label')?.startsWith('Flower Coloring'))[0]);
  assert.match(choose(reopened,'quick-flower').getAttribute('aria-label'),/1 area colored/);
  click(choose(reopened,'quick-flower'));
  assert.equal(find(reopened,e=>e.getAttribute('data-region')==='3')[0].getAttribute('fill'),lilac);
  click(byText(root,'Reset colors'));
  assert.equal(storage.size,1);
  click(byText(root,'Confirm reset'));
  assert.equal(storage.size,0);
  assert.ok(petals.every(p=>p.getAttribute('fill')===paper));
  assert.ok(byText(root,'Replay').disabled);
  click(find(root,e=>e.getAttribute('aria-label')==='Back to coloring library')[0]);
  assert.equal(document.activeElement,choose(root,'quick-flower'));
  click(find(root,e=>e.getAttribute('aria-label')==='Back to all games')[0]);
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
  assert.equal(byText(root,'Next level').disabled,false);
  click(byText(root,'Next level'));
  assert.ok(byText(root,'Level 2'));
  assert.equal(byText(root,'Next level').disabled,true);
  assert.equal(board.dataset.solved,'false');
  click(find(root,e=>e.getAttribute('aria-label')==='Back to all games')[0]);
  click(byLabel(root,'Shade Garden'));
  assert.ok(byText(root,'Gradient preview'));
  click(find(root,e=>e.getAttribute('aria-label')==='Back to all games')[0]);
  assert.equal(closed,1);
  click(byLabel(root,'Dream Grove'));
  assert.ok(byText(root,'Dream preview'));
 }finally{globalThis.document=previous}
});

test('23 diverse drawings cover five categories and preserve the two existing detailed design slots',()=>{
 assert.equal(coloringCategories.length,5);
 assert.equal(coloringPages.length,23);
 assert.equal(new Set(coloringPages.map(p=>p.id)).size,23);
 assert.equal(new Set(coloringPages.map(p=>p.regions.map(r=>r.d).join('|'))).size,23);
 assert.deepEqual(coloringPages.slice(0,3).map(p=>p.id),['quick-flower','peony-mandala','moon-garden']);
 for(const page of coloringPages.slice(1)){
  assert.ok(coloringCategories.some(c=>c.id===page.category));
  assert.ok(page.regions.length>=28&&page.regions.length<150);
  assert.ok(page.regions.every(r=>/^M[^<>]+Z$/.test(r.d)));
  assert.equal(new Set(page.regions.map(r=>r.label)).size,page.regions.length);
  const i=page.regions.length-1,edits=[[i,'#ed96b0']];
  assert.equal(readColoringHistory(JSON.stringify({edits})).history.length,0);
  assert.deepEqual(readColoringHistory(JSON.stringify({edits}),page).history,edits);
  assert.equal(applyColoringEdits(edits,page)[i],'#ed96b0');
 }
});
test('category selection filters previews; Android Back returns to the same filter, then games',()=>{
 const previous={document:globalThis.document,localStorage:globalThis.localStorage};
 globalThis.document={createElementNS:(_,tag)=>node(tag)};
 globalThis.localStorage={getItem:()=>null};
 try{
  const {root,back}=mountQuietGames({node,add,button});
  click(find(root,e=>e.getAttribute('aria-label')?.startsWith('Flower Coloring'))[0]);
  assert.equal(find(root,e=>e.dataset.colorPage).length,23);
  const night=find(root,e=>e.dataset.colorCategory==='night'&&e.tag==='button')[0];
  click(night);
  assert.equal(night.getAttribute('aria-pressed'),'true');
  assert.equal(find(root,e=>e.dataset.colorPage).length,4);
  assert.equal(choose(root,'quick-flower'),undefined);
  click(choose(root,'midnight-planet'));
  assert.equal(document.activeElement.textContent,'Midnight Planet');
  assert.equal(back(),true);
  assert.equal(document.activeElement,choose(root,'midnight-planet'));
  assert.equal(find(root,e=>e.dataset.colorPage).length,4);
  assert.equal(back(),true);
  assert.equal(root.dataset.screen,'menu');
  assert.equal(back(),false);
 }finally{Object.assign(globalThis,previous)}
});

test('autosave keeps drawings independently through back, fresh mount, undo and reset',()=>{
 const previous={document:globalThis.document,localStorage:globalThis.localStorage};
 globalThis.document={createElementNS:(_,tag)=>node(tag)};
 const store=new Map([['loom-quiet-games-coloring-v1:peony-mandala',JSON.stringify({edits:[[0,'#9fc296']]})]]);
 globalThis.localStorage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
 try{
  const start=()=>{const app=mountQuietGames({node,add,button});click(find(app.root,e=>e.getAttribute('aria-label')?.startsWith('Flower Coloring'))[0]);return app};
  const {root,back}=start();
  const first=(pane=root)=>find(pane,e=>e.getAttribute('data-region')==='0')[0];
  click(choose(root,'quick-flower'));click(first());assert.equal(first().getAttribute('fill'),'#ed96b0');
  assert.equal(back(),true);
  click(choose(root,'peony-mandala'));assert.equal(first().getAttribute('fill'),'#9fc296','unchanged previous-release key');
  assert.equal(back(),true);
  click(choose(root,'orchid-branch'));const empty=first().getAttribute('fill');
  click(byText(root,'Lilac'));click(first());assert.equal(first().getAttribute('fill'),'#bba5de');
  assert.equal(store.size,3);
  click(byText(root,'Undo'));assert.equal(first().getAttribute('fill'),empty);
  click(first());assert.equal(store.size,3);
  assert.equal(back(),true);
  const next=start().root;
  click(choose(next,'orchid-branch'));assert.equal(first(next).getAttribute('fill'),'#bba5de');
  click(byText(next,'Reset colors'));assert.equal(first(next).getAttribute('fill'),'#bba5de');
  click(byText(next,'Confirm reset'));assert.equal(first(next).getAttribute('fill'),empty);
  assert.equal(store.size,2,'only one drawing reset');
 }finally{Object.assign(globalThis,previous)}
});

test('Continue coloring shows the most recent unfinished pages and restores their exact entry button',()=>{
 const previous={document:globalThis.document,localStorage:globalThis.localStorage};
 globalThis.document={createElementNS:(_,tag)=>node(tag)};
 const prefix='loom-quiet-games-coloring-v1';
 const entry=(updatedAt,edits=[[0,'#ed96b0']])=>JSON.stringify({edits,updatedAt});
 const complete=Array.from({length:11},(_,i)=>[i,'#9fc296']);
 const store=new Map([[prefix,entry(400,complete)],[prefix+':orchid-branch',entry(200)],[prefix+':stained-glass',entry(300)]]);
 globalThis.localStorage={getItem:key=>store.get(key)??null};
 try{
  const {root,back}=mountQuietGames({node,add,button});
  click(find(root,e=>e.getAttribute('aria-label')?.startsWith('Flower Coloring'))[0]);
  const resume=()=>find(root,e=>e.dataset.resumeColorPage);
  assert.deepEqual(resume().map(e=>e.dataset.resumeColorPage),['stained-glass','orchid-branch']);
  const category=find(root,e=>e.dataset.colorPage==='stained-glass')[0];assert.ok(category);
  click(resume()[0]);assert.equal(back(),true);
  assert.equal(document.activeElement,resume()[0]);
  assert.notEqual(document.activeElement,category);
 }finally{Object.assign(globalThis,previous)}
});

test('finished status migrates full legacy pages without making intentionally reopened or erased pages finished',()=>{
 const edits=Array.from({length:11},(_,i)=>[i,'#ed96b0']);
 assert.equal(readColoringPageState(JSON.stringify({edits,updatedAt:400})).completedAt,400);
 assert.equal(readColoringPageState(JSON.stringify({edits,finished:false,completedAt:400})).finished,false);
 assert.equal(readColoringPageState(JSON.stringify({edits:[[0,'#ed96b0']],finished:true,completedAt:400})).finished,true);
 assert.equal(readColoringPageState(JSON.stringify({edits:[[0,'#ed96b0'],[0,'#fff7ee']],finished:true})).finished,false);
 assert.equal(readColoringPageState(JSON.stringify({edits:[[0,'not a color']],finished:true})).finished,false);
});

test('a finished page opens from the painted gallery and Reopen moves it back without losing any colors',()=>{
 const previous={document:globalThis.document,localStorage:globalThis.localStorage};
 globalThis.document={createElementNS:(_,tag)=>node(tag)};
 const data=new Map();
 globalThis.localStorage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
 const start=()=>{
  const app=mountQuietGames({node,add,button});
  click(find(app.root,e=>e.getAttribute('aria-label')?.startsWith('Flower Coloring'))[0]);return app;
 };
 try{
  let {root,back}=start();
  const gallery=()=>find(root,e=>e.dataset.colorGallery==='open')[0];
  const completed=()=>find(root,e=>e.dataset.finishedColorPage);
  const region=(i)=>find(root,e=>e.getAttribute('data-region')===String(i))[0];
  click(gallery());assert.equal(completed().length,0);assert.equal(back(),true);assert.equal(document.activeElement,gallery());
  click(choose(root,'quick-flower'));assert.ok(byText(root,'Finish').disabled);
  click(region(0));click(byText(root,'Finish'));assert.equal(back(),true);
  assert.equal(find(root,e=>e.dataset.resumeColorPage).length,0);
  ({root,back}=start());
  click(gallery());assert.equal(completed().length,1);
  assert.match(decodeURIComponent(find(completed()[0],e=>e.tag==='img')[0].src),/fill="#ed96b0" fill-opacity="1"/);
  click(completed()[0]);assert.equal(region(0).getAttribute('fill'),'#ed96b0');click(region(1));assert.equal(back(),true);
  assert.equal(document.activeElement,completed()[0]);
  click(completed()[0]);click(byText(root,'Reopen'));assert.equal(back(),true);
  assert.equal(completed().length,0);assert.equal(back(),true);
  assert.equal(find(root,e=>e.dataset.resumeColorPage).length,1);
  click(find(root,e=>e.dataset.resumeColorPage)[0]);assert.equal(region(1).getAttribute('fill'),'#ed96b0');
  for(let i=2;i<11;i++)click(region(i));
  assert.equal(byText(root,'Reopen').getAttribute('aria-label'),'Move to in progress');
  click(byText(root,'Reopen'));assert.equal(back(),true);
  assert.equal(find(root,e=>e.dataset.resumeColorPage).length,1,'a fully painted page can be deliberately reopened');
 }finally{Object.assign(globalThis,previous)}
});

test('the midpoint anchors a pinch while the board never pans beyond its artwork',()=>{
 const b={width:300,height:450,aspect:1},origin={scale:1,x:0,y:0};
 const focus={x:-45,y:20};
 assert.deepEqual(zoomColorViewport(origin,b,focus,focus,2),{scale:2,x:45,y:-20});
 assert.deepEqual(zoomColorViewport(origin,b,focus,focus,999),{scale:4,x:135,y:-60});
 assert.deepEqual(zoomColorViewport({scale:4,x:70,y:-70},b,focus,focus,.01),origin);
 assert.deepEqual(boundColorViewport({scale:4,x:999,y:-999},b),{scale:4,x:450,y:-375});
 assert.deepEqual(boundColorViewport({scale:1.1,x:0,y:50},b),{scale:1.1,x:0,y:0});
 assert.deepEqual(boundColorViewport({scale:NaN,x:Infinity,y:-Infinity},b),origin);
});

test('endless designs vary indefinitely while preserving stable versioned region indexes',()=>{
 const signatures=new Set(),designs=new Set();
 for(let level=1;level<=300;level++){
  const page=endlessColoringPage(level);
  assert.equal(page.id,'endless-v1-'+level);
  assert.equal(page.level,level);
  assert.ok(page.regions.length>=15&&page.regions.length<=40);
  assert.ok(page.regions.every(({d})=>d.startsWith('M')&&d.endsWith('Z')&&!/NaN|Infinity/.test(d)));
  assert.equal(new Set(page.regions.map(region=>region.label)).size,page.regions.length);
  assert.deepEqual(page,endlessColoringPage(level));
  signatures.add(page.regions.map(region=>region.d).join('|'));
  designs.add(page.design);
 }
 assert.equal(signatures.size,300);
 assert.deepEqual([...designs],['Petal mandala','Wildflower posy','Leaf wreath','Night garden']);
 assert.equal(endlessColoringPage(Number.MAX_SAFE_INTEGER).level,Number.MAX_SAFE_INTEGER);
 assert.equal(nextEndlessColorLevel(Number.MAX_SAFE_INTEGER),Number.MAX_SAFE_INTEGER);
 for(const input of [0,-2,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'2'])assert.equal(endlessColoringPage(input),null);
});

test('endless progression is monotonic and indexes only records that actually exist',()=>{
 const record=new Map([
  ['coloring:endless-v1-3',JSON.stringify({edits:[[1,'rose']],finished:true,completedAt:240})],
  ['coloring:endless-v1-2481',JSON.stringify({edits:[[0,'sage']],finished:false,updatedAt:200})],
  ['coloring:endless-v1-100','invalid json'],
  ['coloring:endless-v1-9007199254740992',JSON.stringify({edits:[[0,'rose']],finished:true})],
  ['coloring:endless-v1-08',JSON.stringify({edits:[[0,'rose']],finished:true})],
  ['coloring:static-page',JSON.stringify({edits:[[2,'lilac']],finished:true})],
 ]);
 const storage={get length(){return record.size;},key:i=>[...record.keys()][i],
  getItem:key=>record.get(key)??null,setItem:(key,value)=>record.set(key,value)};
 assert.equal(readEndlessColorLevel(storage),1);
 assert.equal(markEndlessColorLevel(storage,2481),true);
 assert.equal(markEndlessColorLevel(storage,3),true);
 assert.equal(readEndlessColorLevel(storage),2481);
 assert.deepEqual(loadEndlessColorIndex(storage,'coloring'),[
  {id:'endless-v1-3',level:3,finished:true,completedAt:240,updatedAt:0},
  {id:'endless-v1-2481',level:2481,finished:false,completedAt:0,updatedAt:200},
 ]);
 assert.equal(record.get('coloring:static-page'),JSON.stringify({edits:[[2,'lilac']],finished:true}));
});
