import {mountDailyGameCard,refreshDailyGameCards} from './loom-daily-games-ui.js';
import {dailyQuietGame} from './loom-daily-games-model.js';
import {pigmentDay} from './loom-petal-pigments-model.js';
import {endlessColoringPage,loadEndlessColorIndex,markEndlessColorLevel,nextEndlessColorLevel,readEndlessColorLevel} from './loom-endless-coloring.js';
import {mountColorGestures} from './loom-color-gestures.js';
import {mountDailyPuzzle} from './loom-daily-puzzle.js';
import {mountPetalPigments} from './loom-petal-pigments.js';
import {mountBallSort} from './loom-ball-sort.js';
import {getGameHistory} from './loom-play-history.js';
import {backArrow} from './floral-icons.js';
import {coloringCategories,vectorColoringPages} from './loom-coloring-library-art.js';
import {petalColoringCategory,petalRewardPages} from './loom-petal-reward-pages.js';
import {detailedColoringPages} from './loom-coloring-pages.js';
import {safeRound,nextRound,gameRandom,gardenTrail,loopCover,pairsForRound,readPuzzleRound,rememberPuzzleWin} from './loom-puzzle-levels.js';
// Offline, untimed play. Puzzle levels and coloring pages are stored on this device.
const BLOOMS=[
 ['Peony','peony'],['Tulip','tulip'],['Poppy','poppy'],['Cosmos','cosmos'],['Fern','fern'],['Starflower','star'],
 ['Ribbon','loop'],['Mosaic','hue'],['Moon','dream'],['Daisy','daisy']
];
const GAMES=[
 {id:'color',title:'Flower Coloring',copy:'Color a flower, mandala, or moon garden.',tag:'COLORING',art:'peony',tone:'rose'},
 {id:'loops',title:'Petal Loops',copy:'Turn each tile until every ribbon loops back.',tag:'PUZZLE',art:'loop',tone:'rose'},
 {id:'path',title:'Garden Path',copy:'Turn the pieces to join two sprouts.',tag:'PUZZLE',art:'fern',tone:'sage'},
 {id:'pairs',title:'Petal Pairs',copy:'Find the matching flowers at your own pace.',tag:'MEMORY',art:'star',tone:'lav'}
];
const ART={
 pigment:'<path d="M3 19c1.6 5.3 5.9 8 13 8s11.4-2.7 13-8M3 19c0-2.5 5.8-4.6 13-4.6s13 2.1 13 4.6-5.8 4.6-13 4.6S3 21.5 3 19Z"/><path d="M16 4c-2 3-3.5 4.5-3.5 6.2a3.5 3.5 0 0 0 7 0C19.5 8.5 18 7 16 4Z"/>',
 tube:'<path d="M11 4h10m-8 0v6l-1 2v12a4 4 0 0 0 8 0V12l-1-2V4"/><circle cx="16" cy="16" r="1.4"/><circle cx="16" cy="22" r="1.4"/>',
 peony:'<path d="M16 26c-5.6 1.6-10.3-1.3-10.3-5.4 0-.9.2-1.7.7-2.5C2 14.7 5.1 8.4 10 9.7c.3-5.4 7.4-7.3 10-2.2 4.7-1.7 8.4 3.1 6.1 7.2 5.5 2.8 2.7 9.7-2.5 9.6-1.8 2-4.6 2.9-7.6 1.7Z"/><path d="M10.2 15.2c1.2-.4 2.6 0 3.1 1.3 1.3-3.2 5.6-3.2 7.2-.2 1 .1 1.7.5 2.3 1.2M13 22c1.6.8 4.4.8 6-.6"/>',
 tulip:'<path d="M16 27v-8m0 5c-2.8-3-5.5-3.1-7.1-3M16 19c-6.2 0-8.8-4.3-8.8-12.1 4.1.1 6 1.4 8.8 4.2 2.5-2.9 4.9-4 8.8-4.2 0 7.8-2.6 12.1-8.8 12.1Z"/><path d="m12 8.5 4-4 3.9 4"/>',
 poppy:'<path d="M16 11c-.5-5.7-6.6-7.6-8.5-2.5-4.9 1.5-4.4 7.9.7 9.2-2.2 5.1 2.4 8.1 6.1 5.5 3.8 3.8 9.1 2.1 9.1-3 5.4-1.6 5.6-8.7.6-10.4-2.2-3.5-6.4-2.6-8 1.2Z"/><circle cx="16" cy="16" r="3.2"/>',
 cosmos:'<path d="M16 6.2c2.4-5.4 7.9-2.6 6.7 3.2 5.5-1.7 8.3 3.5 3.6 6.6 4.7 3.1 1.9 8.3-3.6 6.6 1.2 5.8-4.3 8.6-6.7 3.2-2.4 5.4-7.9 2.6-6.7-3.2-5.5 1.7-8.3-3.5-3.6-6.6-4.7-3.1-1.9-8.3 3.6-6.6-1.2-5.8 4.3-8.6 6.7-3.2Z"/><circle cx="16" cy="16" r="2.6"/>',
 fern:'<path d="M8 27c2.8-7.4 9-15.7 17-21M12.4 19.5c-2 .2-5.9-1.8-6.4-6 3.3.3 5.8 1.7 6.4 6Zm3.1-4.5c-.7-1.2-1.9-4.2-.1-7.7 2.1 1.8 2.3 4.1 2 5.9m1.5-.5c2.1-1.2 4.7-1.4 7.3-.3-2.1 2.7-5.1 3.8-8.3 2.4m-5 4.6c2.1-1 4.7-.8 6.9.8-2.6 2.4-5.6 2.9-8.2 1.9"/>',
 star:'<path d="M16 3.5c2.8 0 3.7 5.7 3.6 8.8 3-1.3 8.8-3.1 9.5-.4.8 2.8-4.6 5.3-7.6 6.1 2 2.4 5.5 7.2 3.1 9-2.5 1.7-6.5-2.8-8.6-5.3-2 2.6-6.1 7-8.6 5.3C5 25.2 8.5 20.4 10.5 18c-3-.8-8.4-3.3-7.6-6.1.7-2.7 6.5-.9 9.5.4-.1-3.1.8-8.8 3.6-8.8Z"/><circle cx="16" cy="16" r="1.5"/>',
 loop:'<path d="M16 16c-4-8-10-9-12-4-2 4 1 9 5 8 2-.4 4.5-2 7-4Zm0 0c4 8 10 9 12 4 2-4-1-9-5-8-2 .4-4.5 2-7 4Z"/>',
 daisy:'<circle cx="16" cy="16" r="4"/><path d="M16 12C10 7 12 3 16 3s6 4 0 9Zm4 4c5-6 9-4 9 0s-4 6-9 0Zm-4 4c6 5 4 9 0 9s-6-4 0-9Zm-4-4c-5 6-9 4-9 0s4-6 9 0Z"/>',
 hue:'<path d="M7 5h7v7H7zM18 5h7v7h-7zM7 16h7v7H7zM18 16h7v7h-7z"/>',
 dream:'<path d="M18.7 4.5a11.3 11.3 0 1 0 8.8 15.2A10.4 10.4 0 0 1 18.7 4.5Z"/><path d="M24 6v5m-2.5-2.5h5m1.5 4v4m-2-2h4"/>',
 seed:'<path d="M12 18c0-3.7 4.1-6.5 7.4-6.4.3 3.8-2 7.9-5.2 7.9-1.3 0-2.2-.7-2.2-1.5ZM12 21.2l5-6.9"/>'
};
function art(id){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 svg.setAttribute('class','quiet-games-art');svg.innerHTML=ART[id];return svg;
}
export function shufflePairs(random=Math.random){
 const deck=[0,1,2,3,4,5,0,1,2,3,4,5];
 for(let i=deck.length-1;i>0;i--){
  const at=Math.floor(random()*(i+1));[deck[i],deck[at]]=[deck[at],deck[i]];
 }
 return deck;
}
const N=1,E=2,S=4,W=8;
export const rotatePath=mask=>((mask<<1)|(mask>>3))&15;
const steps=[[N,S,0,-1,'north'],[E,W,1,0,'east'],[S,N,0,1,'south'],[W,E,-1,0,'west']];
export const pathRoutes=[
 [0,1,5,6,2,3,7,11,10,14,15],
 [0,4,5,1,2,6,10,9,13,14,15],
 [0,1,5,4,8,9,10,6,7,11,15],
 [0,4,8,9,5,6,7,11,10,14,15]
];
const direction=(from,to)=>steps.find(([, ,x,y])=>to%4-from%4===x&&Math.floor(to/4)-Math.floor(from/4)===y)[0];
export function makeGardenPath(round=0){
 round=safeRound(round);
 const rng=gameRandom(round,0x24f1),route=pathRoutes[round]||gardenTrail(round);
 const shapes=[N|S,N|E,S|W,E|W];
 const solution=Array.from({length:16},(_,i)=>shapes[round<pathRoutes.length?(i+round)%4:Math.floor(rng()*4)]);
 for(let i=0;i<route.length;i++){
  const cell=route[i];
  solution[cell]=(i>0?direction(cell,route[i-1]):0)|(i+1<route.length?direction(cell,route[i+1]):0);
 }
 const start=solution.map((mask,i)=>i===0||i===15?mask:Array.from({length:round<pathRoutes.length?(i+round)%3:Math.floor(rng()*4)}).reduce(rotatePath,mask));
 if(reachablePath(start).has(15))start[route[1]]=rotatePath(start[route[1]]);
 return {start,solution};
}
export function reachablePath(board){
 const seen=new Set([0]),queue=[0];
 while(queue.length){
  const index=queue.pop(),x=index%4,y=Math.floor(index/4);
  for(const [here,there,dx,dy] of steps){
   if(!(board[index]&here)||x+dx<0||x+dx>3||y+dy<0||y+dy>3)continue;
   const next=index+dy*4+dx;
   if(!seen.has(next)&&(board[next]&there)){seen.add(next);queue.push(next)}
  }
 }
 return seen;
}

// Each board partitions sixteen tiles into genuine closed strands, no endpoints.
export const loopRoutes=[
 [[0,1,5,4],[2,3,7,6],[8,9,13,12],[10,11,15,14]],
 [[0,1,5,9,13,12,8,4],[2,3,7,11,15,14,10,6]],
 [[0,1,2,3,7,11,15,14,13,12,8,4],[5,6,10,9]],
 [[0,1,2,3,7,6,5,4],[8,9,10,11,15,14,13,12]]
];
function loopFitsAt(board,index){
 const x=index%4,y=Math.floor(index/4);
 if(!board[index])return false;
 return steps.every(([port,back,dx,dy])=>{
  const open=Boolean(board[index]&port);
  const inBounds=x+dx>=0&&x+dx<4&&y+dy>=0&&y+dy<4;
  return open===(inBounds&&Boolean(board[index+dy*4+dx]&back));
 });
}
export const allLoopsClosed=board=>board.length===16&&Array.from({length:16},(_,i)=>loopFitsAt(board,i)).every(Boolean);
export function makePetalLoops(round=0){
 round=safeRound(round);
 const authored=loopRoutes[round],rng=gameRandom(round,0x8ac6);
 const solution=authored?new Array(16).fill(0):loopCover(round);
 for(const cycle of authored||[]){
  cycle.forEach((cell,i)=>{solution[cell]=direction(cell,cycle.at(i-1))|direction(cell,cycle[(i+1)%cycle.length])});
 }
 const start=solution.map((mask,i)=>Array.from({length:authored?(i*7+round+1)%4:Math.floor(rng()*4)}).reduce(rotatePath,mask));
 if(allLoopsClosed(start))start[0]=rotatePath(start[0]);
 return {solution,start};
}
function ribbonCoordinates(mask){
 const [a,b]=steps.filter(([port])=>mask&port);
 const [from,to]=[a,b].map(([, ,dx,dy])=>(24+dx*24)+' '+(24+dy*24));
 return 'M'+from+'Q24 24 '+to;
}
function loopsView({node,add,button,onPlay,puzzle}){
 let round=puzzle?.round??readPuzzleRound('loops'),board=makePetalLoops(round).start,finished=false;
 const grid=uiBoard(node,'quiet-games-grid quiet-games-loops','Ribbon loop tiles');
 const status=liveLine(node,'Turn tiles to close the ribbons.');
 const tiles=board.map((mask,i)=>{
  const tile=button('',()=>{
   turn(i);
  },'quiet-games-cell');
  const svg=svgNode('svg',{viewBox:'0 0 48 48','aria-hidden':'true',focusable:'false'});
  const ribbon=svgNode('path',{class:'quiet-games-ribbon'});
  svg.append(ribbon);tile.append(svg);grid.append(tile);return {tile,svg,ribbon};
 });
 const controls=puzzleControls({node,add,button,status,grid,puzzle,restart:()=>start(round),advance:()=>start(nextRound(round))});
 function start(level){
  round=level;board=makePetalLoops(round).start;finished=false;
  status.textContent='Turn tiles to close the ribbons.';refresh();tiles[0].tile.focus();
 }
 function refresh(turned=-1){
  tiles.forEach(({tile,svg,ribbon},i)=>{
   const fits=loopFitsAt(board,i),ports=steps.filter(([port])=>board[i]&port).map(([, , , ,name])=>name);
   tile.dataset.fits=String(fits);
   tile.setAttribute('aria-label',position(i)+' · '+ports.join(' and ')+(fits?', fitted':''));
   const d=ribbonCoordinates(board[i]);if(ribbon.getAttribute('d')!==d)ribbon.setAttribute('d',d);
   if(i===turned&&svg.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.reduced!=='true'){
    for(const animation of svg.getAnimations())animation.cancel();
    svg.animate([{transform:'rotate(-90deg)'},{transform:'rotate(0deg)'}],{duration:170,easing:'ease-out'});
   }
  });
  if(!finished&&allLoopsClosed(board)){
   finished=true;if(puzzle)puzzle.finish();else rememberPuzzleWin('loops',round);status.textContent='Every ribbon comes full circle.';
  }
  controls.update(round,finished);
  tiles.forEach(({tile})=>tile.setAttribute('aria-disabled',String(finished)));
  grid.dataset.solved=String(finished);
 }
 function turn(i,replay=false){
  if(finished||i<0||i>=board.length||puzzle&&!puzzle.play(i))return;
  board[i]=rotatePath(board[i]);if(!replay)onPlay?.();refresh(replay?-1:i);
 }
 refresh();
 for(const i of puzzle?.replay||[])turn(i,true);
 return controls.root;
}

function puzzleControls({node,add,button,status,grid,puzzle,restart,advance}){
 const level=node('p',null,'quiet-games-level');
 const again=button('Restart',restart,'quiet quiet-games-restart');
 const next=button('Next level',()=>{if(!next.disabled)advance()},'quiet quiet-games-next');
 const footer=add(node('div',null,'quiet-games-meta quiet-games-level-controls'),!puzzle&&again,status,!puzzle&&next);
 const root=add(node('div',null,'quiet-games-play quiet-games-level-play'),level,grid,footer);
 return {root,update(round,won){
  root.dataset.level=String(round+1);root.dataset.completed=String(won);
  level.textContent=puzzle?'TODAY’S CHALLENGE':'Level '+(round+1);
  next.disabled=!won;
 }};
}
function uiBoard(node,cls,desc){
 const grid=node('div',null,cls);
 grid.setAttribute('role','group');grid.setAttribute('aria-label',desc);return grid;
}
function liveLine(node,text){
 const live=node('p',text,'quiet-games-status');live.setAttribute('role','status');return live;
}
function focusHead(head){
 head.tabIndex=-1;head.focus();
}
const position=i=>'Row '+(Math.floor(i/4)+1)+', column '+(i%4+1);
const COLORING=[
 ['Rose','#ed96b0'],['Lilac','#bba5de'],['Apricot','#f3b58c'],['Butter','#f5d78e'],
 ['Sage','#9fc296'],['Sky','#a4c9e2'],['Berry','#ae688b'],['Erase','#fff7ee']
];
const BLANK=COLORING.at(-1)[1], INK='#6a4459';
const PETAL='M160 132C136 119 119 95 124 67C128 43 143 33 160 36C178 33 193 43 197 67C202 95 185 119 160 132Z';
const REGIONS=[
 {label:'Right leaf',d:'M160 277C180 240 213 234 247 239C234 267 204 282 160 277Z'},
 {label:'Left leaf',d:'M160 252C139 221 107 220 77 227C88 253 122 258 160 252Z'},
 ...Array.from({length:8},(_,i)=>({label:'Petal '+(i+1)+' of 8',d:PETAL,angle:i*45})),
 {label:'Flower center',d:'M160 111A23 23 0 1 1 159.99 157A23 23 0 1 1 160 111Z'}
];
const STEM='M160 156C150 197 164 248 160 292M160 252c-22-6-39-15-57-19M160 277c25-4 40-16 60-28';

export const coloringPages=Object.freeze([
 {id:'quick-flower',title:'Quick Flower',category:'botanical',hint:'A simple bloom for a short color break',regions:REGIONS},
 ...detailedColoringPages.map((page,index)=>({...page,category:index===0?'botanical':'night'})),
 ...vectorColoringPages,
]);
const simplePage=coloringPages[0];
export {coloringCategories};
const isDetailed=page=>Boolean(page.ink||page.vector);

export function applyColoringEdits(edits,page=simplePage){
 const fills=new Array(page.regions.length).fill(BLANK);
 for(const [index,color] of edits)fills[index]=color;
 return fills;
}
const COLOR_HISTORY_KEY='loom-quiet-games-coloring-v1',COLOR_HISTORY_LIMIT=500;
const allowedColors=new Set(COLORING.map(([,fill])=>fill));
export function readColoringHistory(raw,page=simplePage){
 if(typeof raw!=='string'||raw.length>14000)return {history:[],compacted:false};
 try{
  const {edits,compacted}=JSON.parse(raw);
  if(!Array.isArray(edits)||edits.length>COLOR_HISTORY_LIMIT||!edits.every(edit=>Array.isArray(edit)&&edit.length===2&&
   Number.isInteger(edit[0])&&edit[0]>=0&&edit[0]<page.regions.length&&allowedColors.has(edit[1])))return {history:[],compacted:false};
  return {history:edits,compacted:compacted===true};
 }catch{return {history:[],compacted:false}}
}
export function compactColoringHistory(edits,page=simplePage){
 if(edits.length<=COLOR_HISTORY_LIMIT)return edits;
 const split=edits.length-COLOR_HISTORY_LIMIT+page.regions.length;
 const start=applyColoringEdits(edits.slice(0,split),page).flatMap((fill,i)=>fill===BLANK?[]:[[i,fill]]);
 return [...start,...edits.slice(split)];
}
export function readColoringPageState(raw,page=simplePage){
 const {history,compacted}=readColoringHistory(raw,page);
 const fills=applyColoringEdits(history,page);
 const count=fills.filter(fill=>fill!==BLANK).length;
 let updatedAt=0,completedAt=0,marked;
 const validStamp=stamp=>Number.isFinite(stamp)&&stamp>0&&stamp<=Date.now()+86400000;
 if(history.length)try{
  const saved=JSON.parse(raw);
  if(validStamp(saved.updatedAt))updatedAt=saved.updatedAt;
  if(validStamp(saved.completedAt))completedAt=saved.completedAt;
  if(typeof saved.finished==='boolean')marked=saved.finished;
 }catch{}
 const finished=count>0&&(marked??count===page.regions.length);
 return {history,compacted,fills,count,updatedAt,finished,completedAt:finished?(completedAt||updatedAt):0};
}

const coloringKey=page=>page===simplePage?COLOR_HISTORY_KEY:COLOR_HISTORY_KEY+':'+page.id;
function resumeColoring(page,storage){
 try{return readColoringPageState(storage.getItem(coloringKey(page)),page)}
 catch{return readColoringPageState(null,page)}
}
function preserveColoring(history,compacted,page,finished,completedAt,storage){
 try{
  if(history.length)storage.setItem(coloringKey(page),JSON.stringify({edits:history,compacted,updatedAt:Date.now(),finished,completedAt}));
  else storage.removeItem(coloringKey(page));
  return true;
 }catch{return false}
}
export function coloringReplayPace(length){
 return {step:Math.min(150,6000/Math.max(length,1)),opening:220,hold:620};
}
function svgNode(tag,attrs={}){
 const svg=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [key,value] of Object.entries(attrs))svg.setAttribute(key,value);
 return svg;
}
export function makeColoringArt(page=simplePage){
 const detailed=isDetailed(page);
 const svg=svgNode('svg',{viewBox:detailed?'0 0 320 320':'0 0 320 310',class:'quiet-games-coloring-art',role:'group','aria-label':page.title+' coloring page'});
 if(!detailed)svg.append(svgNode('path',{d:STEM,class:'quiet-games-color-stem','aria-hidden':'true'}));
 const regions=page.regions.map(({label,d,angle},index)=>{
  const attrs={d,fill:BLANK,'fill-rule':'evenodd',tabindex:detailed&&index?'-1':'0',role:'button','aria-label':label+', uncolored','data-region':index};
  if(angle)attrs.transform='rotate('+angle+' 160 134)';
  return svgNode('path',attrs);
 });
 svg.append(...regions);
 if(page.ink){
  svg.setAttribute('data-detailed','true');
  svg.append(svgNode('path',{d:page.ink,class:'quiet-games-color-ink',fill:INK,'fill-rule':'evenodd','aria-hidden':'true','pointer-events':'none'}));
 }else if(page.lines?.length){
  svg.append(svgNode('path',{d:page.lines.join(''),class:'quiet-games-color-detail','aria-hidden':'true','pointer-events':'none'}));
 }
 return {svg,regions};
}
function formatAvailable(){
 if(!globalThis.MediaRecorder || !globalThis.Path2D || !globalThis.HTMLCanvasElement?.prototype.captureStream)return '';
 if(globalThis.window?.LoomAndroid&&!globalThis.window.LoomAndroid.saveReplayVideo)return '';
 return ['video/webm;codecs=vp8','video/webm'].find(type=>MediaRecorder.isTypeSupported(type))||'';
}
function createDrawingRenderer(ctx,page){
 const paths=page.regions.map(({d})=>new Path2D(d));
 const ink=new Path2D(page.ink||(page.vector?page.lines.join(''):STEM));
 return function draw(colors){
  ctx.fillStyle=BLANK;ctx.fillRect(0,0,320,320);
  ctx.save();if(!isDetailed(page))ctx.translate(0,5);
  ctx.lineWidth=1.75;ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle=INK;
  if(!isDetailed(page))ctx.stroke(ink);
  page.regions.forEach(({angle},index)=>{
   if(page.ink&&colors[index]===BLANK)return;
   ctx.save();
   if(angle){ctx.translate(160,134);ctx.rotate(angle*Math.PI/180);ctx.translate(-160,-134)}
   ctx.fillStyle=colors[index];ctx.fill(paths[index],'evenodd');if(!page.ink)ctx.stroke(paths[index]);
   ctx.restore();
  });
  if(page.ink){ctx.fillStyle=INK;ctx.fill(ink,'evenodd')}
  else if(page.vector){ctx.lineWidth=1.15;ctx.stroke(ink)}
  ctx.restore();
 };
}
const cancellation=Symbol('replay cancelled');
function runReplay(history,draw,signal,page=simplePage){
 const {opening,step,hold}=coloringReplayPace(history.length);
 return new Promise((resolve,reject)=>{
  let request=0,painted=-1,started;
  const end=()=>{signal.removeEventListener('abort',abort);cancelAnimationFrame(request)};
  const abort=()=>{end();reject(cancellation)};
  function onFrame(now){
   started??=now;
   const time=now-started, visible=Math.min(history.length,Math.max(0,Math.floor((time-opening)/step)+1));
   if(visible!==painted){draw(applyColoringEdits(history.slice(0,visible),page));painted=visible}
   if(time>=(opening+step*history.length+hold)){draw(applyColoringEdits(history,page));end();resolve()}
   else request=requestAnimationFrame(onFrame);
  }
  if(signal.aborted){reject(cancellation);return}
  signal.addEventListener('abort',abort,{once:true});request=requestAnimationFrame(onFrame);
 });
}
async function encodeReplay(history,type,signal,page){
 const canvas=document.createElement('canvas');
 canvas.width=640;canvas.height=640;
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Canvas unavailable');
 ctx.scale(2,2);const draw=createDrawingRenderer(ctx,page);draw(applyColoringEdits([],page));
 const stream=canvas.captureStream(24);
 try{
  const recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:950000}),chunks=[];
  const recorded=new Promise((resolve,reject)=>{
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   recorder.onerror=()=>reject(Error('Recording unavailable'));
   recorder.onstop=()=>chunks.length?resolve(new Blob(chunks,{type:'video/webm'})):reject(Error('Empty recording'));
  });
  // Catch recorder errors even if a replay frame is still pending.
  const stopRecorder=()=>{if(recorder.state!=='inactive')recorder.stop()};
  recorder.start();
  try{
   const complete=runReplay(history,draw,signal,page).then(stopRecorder);
   const [blob]=await Promise.all([recorded,complete]);return blob;
  }finally{stopRecorder()}
 }finally{stream.getTracks().forEach(t=>t.stop())}
}
async function saveColoringVideo(blob,signal){
 const name='loom-coloring-replay.webm';
 if(signal.aborted)throw cancellation;
 if(globalThis.window?.LoomAndroid){
  if(blob.size>6*1024*1024)throw Error('Video is too large');
  const payload=await new Promise((resolve,reject)=>{
   const fr=new FileReader();
   fr.onload=()=>resolve(String(fr.result).split(',')[1]);fr.onerror=reject;fr.readAsDataURL(blob);
  });
  if(signal.aborted)throw cancellation;
  if(window.LoomAndroid.saveReplayVideo(payload,name,'video/webm')!=='ok')throw Error('Could not save');
 }else{
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
}
function coloringEditor({page,node,add,button,onPlay,onComplete,onNext,storage}){
 let {history,compacted,count,finished,completedAt}=resumeColoring(page,storage),regions=[];
 let color=COLORING[0],action=null,confirmClear=false,gesture=null;
 const palette=uiBoard(node,'quiet-games-palette','Coloring palette');
 const status=liveLine(node,finished?'Saved in your finished gallery. You can still edit it.':history.length?'Pick up where you left off.':'Pick a color, then tap the picture.');
 const historyNote=node('p','Earlier edits are condensed. The replay keeps your most recent strokes.','quiet-games-note quiet-games-color-help');
 const paper=node('div',null,'quiet-games-color-paper');
 const type=formatAvailable();
 const swatches=COLORING.map(item=>{
  const [name,fill]=item;
  const el=button(name,()=>{color=item;updateTools()},'quiet-games-swab');
  const dot=node('span',null,'quiet-games-color-dot');dot.style.setProperty('--color-fill',fill);
  dot.setAttribute('aria-hidden','true');el.prepend(dot);palette.append(el);
  el.setAttribute('aria-label',name==='Erase'?'Erase fill':name);return el;
 });
 const playback=button('Replay',()=>action?stop():play(false),'quiet');
 const download=button('Export',()=>play(true),'quiet');
 download.setAttribute('aria-label','Export replay video');
 paper.tabIndex=0;
 paper.setAttribute('role','group');
 paper.setAttribute('aria-label','Artwork. Pinch to zoom, or use plus, minus and zero.');
 const undo=button('Undo',()=>{
  if(!history.length)return;
  history.pop();confirmClear=false;const saved=storeEdits();paint();status.textContent=saved?'Last color undone.':'Last color undone here, but changes couldn’t be saved.';updateTools();
 },'quiet');
 const clear=button('Reset colors',()=>{
  if(!confirmClear){confirmClear=true;status.textContent='Tap Confirm reset to clear colors on this page only.';updateTools();return}
  history=[];compacted=false;confirmClear=false;const saved=storeEdits();paint();
  status.textContent=saved?'Colors cleared.':'Colors cleared here, but changes could not be saved.';updateTools();
 },'quiet');
 const finish=button('Finish',()=>{
  if(!count||action)return;
  const next=!finished,stamp=next?Date.now():0;
  const saved=preserveColoring(history,compacted,page,next,stamp,storage);
  if(saved){finished=next;completedAt=stamp;confirmClear=false;if(finished)onComplete?.()}
  status.textContent=saved?(next?'Finished. See it in your gallery.':'Moved back to Continue coloring.'):'Couldn’t update the gallery on this device.';
  updateTools();
 },'quiet quiet-games-color-finish');
 const nextDesign=onNext?button('Next design',()=>{if(finished&&!action)onNext()},'quiet quiet-games-color-next'):null;
 const fallback=type?null:node('p','You can watch replays here. Video export isn’t available on this device.','quiet-games-note quiet-games-color-help');
 function storeEdits(){
  const before=count,wasFinished=finished;
  count=applyColoringEdits(history,page).filter(fill=>fill!==BLANK).length;
  if(count===0){finished=false;completedAt=0}
  else if(!finished&&before<page.regions.length&&count===page.regions.length){
   finished=true;completedAt=Date.now();
  }
  const saved=preserveColoring(history,compacted,page,finished,completedAt,storage);
  if(saved&&finished&&!wasFinished)onComplete?.();
  return saved;
 }
 function paint(fills=applyColoringEdits(history,page)){
  regions.forEach((region,i)=>{
   const fill=fills[i],name=COLORING.find(item=>item[1]===fill)?.[0];
   if(region.getAttribute('fill')===fill)return;
   region.setAttribute('fill',fill);
   region.setAttribute('aria-label',page.regions[i].label+', '+(fill===BLANK?'uncolored':name));
  });
 }
 function updateTools(){
  swatches.forEach((el,i)=>{el.setAttribute('aria-pressed',String(COLORING[i]===color));el.disabled=!!action});
  regions.forEach(region=>region.setAttribute('aria-disabled',String(!!action)));
  playback.disabled=!history.length;playback.textContent=action?'Stop':'Replay';
  playback.setAttribute('aria-label',action?(action.export?'Cancel video':'Stop replay'):'Replay coloring');
  download.hidden=!type;download.disabled=!history.length||!!action;clear.disabled=!history.length||!!action;historyNote.hidden=!compacted;
  finish.textContent=finished?'Reopen':'Finish';finish.disabled=!count||!!action;
  finish.setAttribute('aria-label',finished?'Move to in progress':'Finish coloring');
  finish.dataset.finished=String(finished);
  if(nextDesign){nextDesign.hidden=!finished;nextDesign.disabled=Boolean(action);}
  clear.textContent=confirmClear?'Confirm reset':'Reset colors';
  undo.disabled=!history.length||!!action;undo.hidden=false;

 }
 function fill(i){
  if(action||regions[i].getAttribute('fill')===color[1])return;
  confirmClear=false;
  history.push([i,color[1]]);onPlay?.();
  if(history.length>COLOR_HISTORY_LIMIT){history=compactColoringHistory(history,page);compacted=true}
  const wasFinished=finished,saved=storeEdits();
  regions[i].setAttribute('fill',color[1]);
  const name=color[1]===BLANK?'uncolored':color[0];
  regions[i].setAttribute('aria-label',page.regions[i].label+', '+name);
  status.textContent=!saved?name+'. This page can’t be saved on this device.':!wasFinished&&finished?'All areas colored. Saved to your finished gallery.':name+'.';updateTools();
 }
 function mountArt(){
  const art=makeColoringArt(page);regions=art.regions;paper.replaceChildren(art.svg);
  paper.dataset.zoomed='false';paper.dataset.detailed=String(isDetailed(page));
  gesture=mountColorGestures(paper,art.svg,{aspect:isDetailed(page)?1:320/310,locked:()=>Boolean(action),onTap:fill});
  regions.forEach((region,i)=>{
   // Physical taps are handled on pointer-up, so a pinch can never add ink.
   // Keyboard and assistive technologies can still activate a region.
   region.addEventListener('click',event=>{if(!event.detail&&!event.pointerType)fill(i)});
   region.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();fill(i);return}
    if(!isDetailed(page)||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
    e.preventDefault();
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key]||0;
    const next=e.key==='Home'?0:e.key==='End'?regions.length-1:(i+delta+regions.length)%regions.length;
    region.setAttribute('tabindex','-1');regions[next].setAttribute('tabindex','0');regions[next].focus();
   });
  });
  paint();updateTools();
 }
 function stop(){action?.controller.abort()}
 async function play(exportVideo){
  if(action||!history.length)return;
  const controller=new AbortController(), list=history.slice(),signal=controller.signal;
  gesture?.cancel();action={controller,export:exportVideo};confirmClear=false;updateTools();
  status.textContent=exportVideo?'Making your replay video…':'Playing your coloring replay…';
  try{
   if(exportVideo){
    const video=await encodeReplay(list,type,signal,page);await saveColoringVideo(video,signal);
    status.textContent=globalThis.window?.LoomAndroid?'Choose where to save your video.':'Your replay video is ready to download.';
   }else{
    await runReplay(list,paint,signal,page);status.textContent='Replay complete.';
   }
  }catch(e){
   status.textContent=e===cancellation?'Replay stopped.':'Couldn’t save a video on this device. You can still watch your replay in Loom.';
  }finally{action=null;paint();updateTools()}
 }
 mountArt();
 const controls=add(node('div',null,'quiet-games-color-controls'),undo,clear,finish,nextDesign);
 const dock=add(node('div',null,'quiet-games-color-dock'),status,controls,palette,historyNote,fallback);
 const view=add(node('div',null,'quiet-games-play quiet-games-color'),paper,dock);
 if(page.level)view.dataset.endlessColorLevel=String(page.level);
 return {view,actions:[playback,download],stop:()=>{gesture?.destroy();stop()}};
}

const previewImages=new Map(),coloredPreviews=new Map();
const rememberPreview=(cache,key,value)=>{
 cache.delete(key);cache.set(key,value);
 if(cache.size>36)cache.delete(cache.keys().next().value);
};
export function coloringThumbnail(page,fills=null){
 const painted=fills?.some(fill=>fill!==BLANK);
 const signature=painted?fills.join(','):'';
 if(painted&&coloredPreviews.get(page.id)?.signature===signature)return coloredPreviews.get(page.id).src;
 if(!painted&&previewImages.has(page.id))return previewImages.get(page.id);
 const tint=painted?INK:(page.unlock?petalColoringCategory.ink:coloringCategories.find(category=>category.id===page.category)?.ink)||INK;
 const path=(d,a)=>'<path d="'+d+'" '+a+'/>';
 let strokes;
 if(page.ink){
  const colors=painted?page.regions.map(({d},i)=>fills[i]===BLANK?'':path(d,'fill="'+fills[i]+'" fill-rule="evenodd"')).join(''):'';
  strokes=colors+path(page.ink,'fill="'+tint+'" fill-rule="evenodd"');
 }else{
  const stem=isDetailed(page)?'':path(STEM,'fill="none" stroke="'+tint+'" stroke-width="2"');
  const parts=page.regions.map(({d,angle},i)=>{
   const fill=painted?(fills[i]===BLANK?'none':fills[i]):(i%7===3?tint:'none');
   return path(d,'fill="'+fill+'" fill-opacity="'+(painted?'1':'.18')+'" fill-rule="evenodd" stroke="'+tint+'" stroke-width="2"'+
    (angle?' transform="rotate('+angle+' 160 134)"':''));
  }).join('');
  const accents=page.lines?.length?path(page.lines.join(''),'fill="none" stroke="'+tint+'" stroke-width="1.6"'):'';
  strokes=stem+parts+accents;
 }
 const markup='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><rect width="320" height="320" fill="#fff8ef"/>'+strokes+'</svg>';
 const src='data:image/svg+xml,'+encodeURIComponent(markup);
 if(painted)rememberPreview(coloredPreviews,page.id,{signature,src});
 else rememberPreview(previewImages,page.id,src);
 return src;
}

function coloringLibrary(deps){
 const {node,add,button,onColorStage,storage}=deps;
 const root=node('div',null,'quiet-games-color-stage');
 const shelf=node('div',null,'quiet-games-color-library');
 const filters=uiBoard(node,'quiet-games-color-filters','Coloring library categories');
 const list=node('div',null,'quiet-games-color-shelves');
 const gallery=node('section',null,'quiet-games-color-gallery');
 const title=node('p','Pick a drawing. Your colors are saved as you go, on this device.','quiet-games-note');
 const galleryCount=node('span','0','quiet-games-color-gallery-count');
 galleryCount.setAttribute('aria-hidden','true');
 const galleryButton=add(button('',showGallery,'quiet-games-color-gallery-button'),
  add(node('span',null,'quiet-games-color-card-copy'),node('strong','Finished gallery'),node('span','The pages you’ve made your own.')),galleryCount);
 galleryButton.setAttribute('aria-label','Finished gallery');
 galleryButton.dataset.colorGallery='open';
 shelf.append(title,galleryButton,filters,list);
 let category='all',selected=null,selectedOrigin='category',editor=null,lastScroll=0,inGallery=false,libraryScroll=0;
 let galleryPage=0,sessionLevel=1;
 const galleryPageSize=12;
 const cardMap=new Map(),filterMap=new Map();
 const rewards=new Set(deps.petalRewards?.unlocked??[]);
 const availablePages=[...coloringPages,...petalRewardPages.filter(page=>rewards.has(page.unlock))];
 const categories=availablePages.some(page=>page.unlock)?[...coloringCategories,petalColoringCategory]:coloringCategories;
 const direct=availablePages.find(page=>page.unlock&&page.id===deps.openColoring);
 if((direct||deps.openColoring==='petal-rewards')&&categories.includes(petalColoringCategory))category='petal-rewards';
 const allCategories=[{id:'all',title:'All pages'},{id:'endless',title:'Endless garden'},...categories];
 for(const group of allCategories){
  const filter=button(group.filter||group.title,()=>{
   category=group.id;drawShelf();filter.focus({preventScroll:true});
  },'quiet quiet-games-color-filter');
  filterMap.set(group.id,filter);
  filter.dataset.colorCategory=group.id;
  filters.append(filter);
 }
 const getProgress=()=>new Map(availablePages.map(page=>[page.id,resumeColoring(page,storage)]));
 const endlessIndex=()=>{try{return loadEndlessColorIndex(storage,COLOR_HISTORY_KEY)}catch{return []}};
 function currentLevel(rows){
  let level=sessionLevel;
  try{level=Math.max(level,readEndlessColorLevel(storage));}catch{}
  for(const row of rows)level=Math.max(level,row.finished?nextEndlessColorLevel(row.level):row.level);
  return level;
 }
 function unlock(level){
  sessionLevel=Math.max(sessionLevel,level);
  try{markEndlessColorLevel(storage,sessionLevel);}catch{}
 }
 const thumbnail=(src,size)=>Object.assign(node('img'),{src,alt:'',loading:'lazy',decoding:'async',width:size,height:size});
 function showGallery(){
  const dialog=root.closest?.('dialog');
  if(!inGallery){if(dialog)libraryScroll=dialog.scrollTop;galleryPage=0;}
  inGallery=true;root.replaceChildren(gallery);drawGallery();onColorStage(null,null,'gallery');
 }
 function drawGallery(){
  const progress=getProgress(),cards=node('div',null,'quiet-games-color-cards');
  const completed=[
   ...availablePages.filter(page=>progress.get(page.id).finished).map(page=>({page,completedAt:progress.get(page.id).completedAt})),
   ...endlessIndex().filter(row=>row.finished),
  ].sort((a,b)=>b.completedAt-a.completedAt);
  const total=Math.max(1,Math.ceil(completed.length/galleryPageSize));
  galleryPage=Math.min(galleryPage,total-1);
  cardMap.clear();
  gallery.replaceChildren(node('p',completed.length?'Your finished pages stay here. Open one to make changes.':
   'Nothing here yet. Tap Finish on any page you have started, or fill all its areas.','quiet-games-note'));
  if(completed.length)gallery.append(cards);
  for(const record of completed.slice(galleryPage*galleryPageSize,(galleryPage+1)*galleryPageSize)){
   const page=record.page||endlessColoringPage(record.level);
   const {fills}=progress.get(page.id)||resumeColoring(page,storage);
   const choose=button('',()=>open(page,'gallery'),'quiet-games-color-card');
   choose.dataset.finishedColorPage=page.id;
   choose.setAttribute('aria-label','Open finished '+page.title);
   const preview=add(node('span',null,'quiet-games-color-preview'),thumbnail(coloringThumbnail(page,fills),160));
   cards.append(add(choose,preview,add(node('span',null,'quiet-games-color-card-copy'),node('strong',page.title),page.design&&node('span',page.design))));
   cardMap.set('gallery:'+page.id,choose);
  }
  if(total>1){
   const move=delta=>{
    galleryPage+=delta;drawGallery();gallery.querySelector?.('[data-finished-color-page]')?.focus();
   };
   const previous=button('Previous',()=>move(-1),'quiet'),next=button('More',()=>move(1),'quiet');
   previous.disabled=galleryPage<=0;next.disabled=galleryPage>=total-1;
   gallery.append(add(node('nav',null,'quiet-color-gallery-nav'),previous,node('span',(galleryPage+1)+' / '+total),next));
  }
 }
 function endlessCard(rows){
  const page=endlessColoringPage(currentLevel(rows)),saved=resumeColoring(page,storage);
  const start=button('',()=>open(page,'endless'),'quiet quiet-color-endless');
  start.dataset.endlessColorPage=page.id;
  start.setAttribute('aria-label',(saved.count?'Continue ':'Start ')+page.title+' in Endless garden');
  cardMap.set('endless',start);
  return add(start,thumbnail(coloringThumbnail(page,saved.fills),64),
   add(node('span',null,'quiet-games-color-card-copy'),node('span','ENDLESS GARDEN'),
    node('strong',(saved.count?'Continue ':'Start ')+page.title),
    node('span',page.design+' · '+(saved.count?saved.count+' colored':'A new drawing every round'))),
   node('span','›','quiet-color-endless-chevron'));
 }
 function drawShelf(){
  const progress=getProgress(),generated=endlessIndex();
  galleryCount.textContent=String([...progress.values()].filter(state=>state.finished).length+generated.filter(row=>row.finished).length);
  filterMap.forEach((el,id)=>el.setAttribute('aria-pressed',String(id===category)));
  list.replaceChildren();cardMap.clear();
  if(category==='all'||category==='endless')list.append(endlessCard(generated));
  if(category==='all'){
   const recent=[
    ...availablePages.filter(page=>{const {count,finished}=progress.get(page.id);return count>0&&!finished})
     .map(page=>({page,updatedAt:progress.get(page.id).updatedAt})),
    ...generated.filter(row=>!row.finished),
   ].sort((left,right)=>right.updatedAt-left.updatedAt).slice(0,4)
    .map(row=>row.page||endlessColoringPage(row.level));
   if(recent.length){
    const cards=node('div',null,'quiet-games-color-resumes'),heading=node('h4','Continue coloring');
    const section=add(node('section',null,'quiet-games-color-category quiet-games-color-continue'),
     add(node('header',null,'quiet-games-color-category-head'),heading),cards);
    for(const page of recent){
     const {count,fills}=progress.get(page.id)||resumeColoring(page,storage),resume=button('',()=>open(page,'resume'),'quiet-games-color-resume');
     const summary=count+' area'+(count===1?'':'s')+' colored';
     resume.dataset.resumeColorPage=page.id;
     resume.setAttribute('aria-label','Continue '+page.title+', '+summary);
     cards.append(add(resume,thumbnail(coloringThumbnail(page,fills),48),add(node('span',null,'quiet-games-color-card-copy'),node('strong',page.title),node('span',summary))));
     cardMap.set('resume:'+page.id,resume);
    }
    list.append(section);
   }
  }
  const active=category==='all'?categories:categories.filter(c=>c.id===category);
  for(const group of active){
   const cards=node('div',null,'quiet-games-color-cards'),pages=availablePages.filter(p=>p.category===group.id);
   if(!pages.length)continue;
   const section=add(node('section',null,'quiet-games-color-category'),
    add(node('header',null,'quiet-games-color-category-head'),node('h4',group.title),node('span',pages.length+' pages')),cards);
   section.dataset.colorCategory=group.id;
   for(const page of pages){
    const {count,finished}=progress.get(page.id);
    const choose=button('',()=>open(page),'quiet-games-color-card');
    choose.dataset.colorPage=page.id;
    choose.setAttribute('aria-label',page.title+(count?', '+count+(count===1?' area colored':' areas colored'):'')+(finished?', finished':''));
    const preview=add(node('span',null,'quiet-games-color-preview'),thumbnail(coloringThumbnail(page),160));
    if(count)preview.append(node('span',finished?'Finished':'In progress','quiet-games-color-badge'));
    cards.append(add(choose,preview,add(node('span',null,'quiet-games-color-card-copy'),node('strong',page.title),node('span',page.hint))));
    cardMap.set('category:'+page.id,choose);
   }
   list.append(section);
  }
 }
 function open(page,origin='category'){
  const dialog=root.closest?.('dialog');if(dialog&&!editor)lastScroll=dialog.scrollTop;
  editor?.stop();
  const next=page.level?nextEndlessColorLevel(page.level):0;
  selected=page;selectedOrigin=origin;
  editor=coloringEditor({...deps,page,
   onComplete:next?()=>unlock(next):null,
   onNext:next>page.level&&!inGallery?()=>{unlock(next);open(endlessColoringPage(next),'endless')}:null,
  });
  root.replaceChildren(editor.view);
  onColorStage(page,null,inGallery?'gallery':'library',editor.actions);
 }
 function back(){
  const dialog=root.closest?.('dialog');
  if(editor){
   editor.stop();editor=null;
   root.replaceChildren(inGallery?gallery:shelf);
   if(inGallery)drawGallery();else drawShelf();
   onColorStage(null,cardMap.get(selectedOrigin+':'+selected.id)||cardMap.get('category:'+selected.id)||(selected.level&&cardMap.get('endless')),inGallery?'gallery':'library');
   if(dialog)dialog.scrollTop=lastScroll;
   selected=null;return true;
  }
  if(!inGallery)return false;
  inGallery=false;root.replaceChildren(shelf);drawShelf();onColorStage(null,galleryButton);
  if(dialog)dialog.scrollTop=libraryScroll;
  return true;
 }
 drawShelf();
 root.append(shelf);
 onColorStage(null);
 if(direct)open(direct);
 return {view:root,back,stop(){editor?.stop()}};
}

function pathsView({node,add,button,onPlay,puzzle}){
 let round=puzzle?.round??readPuzzleRound('path'),board=makeGardenPath(round).start,won=false;
 const grid=uiBoard(node,'quiet-games-grid quiet-games-path','Path tiles');
 const status=liveLine(node,'Follow the trail from the first sprout.');
 const cells=board.map((_,i)=>{
  const terminal=i===0||i===15;
  const cell=terminal?node('div',null,'quiet-games-cell'):button('',()=>{
   turn(i);
  },'quiet-games-cell');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 48 48');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  svg.innerHTML='<path class="quiet-games-route"/>'+(terminal?'<path class="quiet-games-sprout" d="M24 32v-9m0 4c0-8 2-10 8-12 0 5-2 8-8 9m0 1c0-6-3-8-8-9 0 5 4 8 8 9"/>':'');
  cell.append(svg);grid.append(cell);return {cell,line:svg.firstChild,terminal};
 });
 const controls=puzzleControls({node,add,button,status,grid,puzzle,restart:()=>start(round),advance:()=>start(nextRound(round))});
 function start(level){
  round=level;board=makeGardenPath(round).start;won=false;
  status.textContent='Follow the trail from the first sprout.';
  render();cells.find(x=>!x.terminal)?.cell.focus();
 }
 function render(){
  const attached=reachablePath(board);
  cells.forEach(({cell,line,terminal},i)=>{
   const shape=board[i];
   cell.dataset.linked=String(attached.has(i));cell.dataset.end=String(terminal);
   const exits=steps.filter(([bit])=>shape&bit).map(([, , , ,name])=>name);
   const label=terminal?(i===0?'Start sprout': 'End sprout'):position(i)+' · '+exits.join(' and ');
   if(terminal)cell.setAttribute('role','img');
   cell.setAttribute('aria-label',label);
   if(!terminal)cell.setAttribute('aria-disabled',String(won||attached.has(15)));
   const arms=steps.filter(([bit])=>shape&bit).map(([, ,x,y])=>'M24 24L'+(24+x*25)+' '+(24+y*25)).join('');
   line.setAttribute('d',arms);
  });
  if(attached.has(15)&&!won){
   won=true;if(puzzle)puzzle.finish();else rememberPuzzleWin('path',round);status.textContent='The sprouts are connected.';grid.dataset.solved='true';
  }else if(!won)delete grid.dataset.solved;
  controls.update(round,won);
 }
 function turn(i,replay=false){
  if(won||i<=0||i>=board.length-1||puzzle&&!puzzle.play(i))return;
  board[i]=rotatePath(board[i]);if(!replay)onPlay?.();render();
 }
 render();
 for(const i of puzzle?.replay||[])turn(i,true);
 return controls.root;
}
function pairsView({node,add,button,onPlay,puzzle}){
 let round=puzzle?.round??readPuzzleRound('pairs'),deck=pairsForRound(round),up=[],matched=new Set(),cells=[];
 const grid=uiBoard(node,'quiet-games-grid quiet-games-pairs','Flower memory cards');
 const status=liveLine(node,'Turn over any two cards.');
 const controls=puzzleControls({node,add,button,status,grid,puzzle,restart:()=>start(round),advance:()=>start(nextRound(round))});
 function build(){
  grid.style.setProperty('--loom-pair-rows',String(Math.ceil(deck.length/4)));
  cells=deck.map((_,i)=>button('',()=>flip(i),'quiet-games-cell'));
  grid.replaceChildren(...cells);
 }
 function start(level){
  round=level;deck=pairsForRound(round);up=[];matched.clear();
  status.textContent='Turn over any two cards.';build();render();cells[0].focus();
 }
 function flip(i,replay=false){
  if(i<0||i>=deck.length||matched.has(i)||up.includes(i)||puzzle&&!puzzle.play(i))return;
  if(up.length===2)up=[];
  up.push(i);if(!replay)onPlay?.();
  if(up.length===1)status.textContent=BLOOMS[deck[i]][0]+'. Find its match.';
  if(up.length===2){
   const [a,b]=up;
   if(deck[a]===deck[b]){
    matched.add(a);matched.add(b);up=[];
    const won=matched.size===deck.length,total=deck.length/2;
    if(won){if(puzzle)puzzle.finish();else rememberPuzzleWin('pairs',round);}
    status.textContent=won?'Every pair found.':(matched.size/2)+' of '+total+' pairs found.';
   }else status.textContent='Not a match. Try another card.';
  }
  render();
 }
 function render(){
  cells.forEach((cell,i)=>{
   const match=matched.has(i),shown=match||up.includes(i),key=shown?String(deck[i]):'back';
   cell.dataset.shown=String(shown);cell.dataset.matched=String(match);
   cell.setAttribute('aria-disabled',String(match||up.includes(i)));
   cell.setAttribute('aria-label','Card '+(i+1)+': '+(shown?BLOOMS[deck[i]][0]+(match?', matched':''):'Face down'));
   if(cell.dataset.kind!==key){cell.dataset.kind=key;cell.replaceChildren(art(shown?BLOOMS[deck[i]][1]:'seed'))}
  });
  controls.update(round,matched.size===deck.length);
 }
 build();render();
 for(const i of puzzle?.replay||[])flip(i,true);
 return controls.root;
}

// Illustrated previews use the same petals, board geometry and swatches as play.
function gamePreview(id){
 const frame=svgNode('svg',{viewBox:'0 0 120 68','aria-hidden':'true',focusable:'false'});
 const swatches=COLORING.map(([,hex])=>hex);
 const petal=(kind,x,y,size,fill,stroke=INK)=>'<g transform="translate('+x+' '+y+') scale('+size/32+')" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+ART[kind]+'</g>';
 const circle=(x,y,r,color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>';
 const tile=(x,y,w,h,fill,r=3)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>';
 let picture='';
 if(id==='color'){
  const fills=[4,4,0,0,1,1,2,7,7,7,3].map(i=>swatches[i]);
  const img=svgNode('image',{x:29,y:4,width:62,height:62,href:coloringThumbnail(simplePage,fills),transform:'rotate(-8 60 34)'});
  frame.append(img);
  return frame;
 }
 if(id==='loops'){
  const board=makePetalLoops(0).solution;
  picture=board.map((mask,i)=>{
   const x=30+i%4*15,y=4+Math.floor(i/4)*15;
   return tile(x,y,14.6,14.6,'#fff8ef')+'<path transform="translate('+x+' '+y+') scale(.3125)" d="'+ribbonCoordinates(mask)+'" fill="none" stroke="#9d4771" stroke-width="7"/>';
  }).join('');
 }else if(id==='path'){
  const route='M24 47h28V21h23v26h20';
  picture='<g fill="none" stroke-linejoin="round"><path d="'+route+'" stroke="#fff8ef" stroke-width="14"/><path d="'+route+'" stroke="#698a53" stroke-width="3" stroke-dasharray="4 3"/></g>'+
   petal('fern',7,18,31,'#c1dca2','#405439')+petal('tulip',81,14,29,'#f097ab')+circle(24,47,4,'#62854d')+circle(95,47,4,'#62854d');
 }else if(id==='pairs'){
  for(const [x,angle] of [[25,-11],[61,10]])picture+='<g transform="rotate('+angle+' '+(x+17)+' 34)">'+tile(x,11,34,46,'#fff6e8',6)+petal('poppy',x+2,18,30,'#f39baf')+'</g>';
 }else if(id==='shade'){
  const colors=['#a598d2','#bc9dcb','#daa0c6','#e6adbe','#b3b5d5','#caaece','#e4b4be','#f1c3a6','#c7ccda','#e6c5cb','#f2c6b5','#fed891'];
  picture=colors.map((c,i)=>tile(21+i%4*20,5+Math.floor(i/4)*20,18,18,c)).join('');
 }else if(id==='pigment'){
  picture='<ellipse cx="60" cy="34" rx="40" ry="25" fill="#fff8ef" transform="rotate(-12 60 34)"/>'+
   [[35,31],[49,21],[66,18],[83,25],[84,40],[67,42]].map(([x,y],i)=>circle(x,y,6,swatches[i])).join('')+
   '<path d="M31 57L65 37" stroke="#674454" stroke-width="6" stroke-linecap="round"/>'+circle(67,36,6,swatches[0]);
 }else if(id==='balls'){
  [[0,2,0],[1,0],[2,1,1]].forEach((stack,i)=>{
   const x=36+i*24;
   picture+='<path d="M'+(x-9)+' 9v42a9 9 0 0 0 18 0V9M'+(x-11)+' 9h22" fill="#fff6f0" stroke="#795470" stroke-width="1.6" stroke-linecap="round"/>';
   stack.forEach((color,j)=>{picture+=circle(x,51-j*15,7,swatches[color])+circle(x-2,48-j*15,2,'#ffffffb0')});
  });
 }else if(id==='dream'){
  picture='<path d="M19 46Q36 17 60 32T103 20" fill="none" stroke="#e6cfac" stroke-width="2" stroke-dasharray="3 4"/>'+
   petal('star',3,29,32,'#f3a5c4','#ffe6be')+petal('dream',39,6,46,'#eac9ee','#fff2c3')+petal('star',88,6,29,'#f3a5c4','#ffe6be');
 }
 frame.innerHTML=picture;
 return frame;
}

export function mountQuietGames(deps){
 deps={...deps,storage:deps.storage??globalThis.localStorage};
 const {node,add,button,mountShadeGame,mountDreamGrove,dailyGame}=deps;
 const root=node('section',null,'loom-quiet-games'),menu=node('div',null,'quiet-games-menu');
 const intro=node('p',dailyGame?'One shared challenge per day. Play solo or compare with your linked partner.':'Free play · Practice scores stay private.','quiet-games-note');
 const registry={color:coloringLibrary,path:pathsView,pairs:pairsView,loops:loopsView,shade:mountShadeGame,dream:mountDreamGrove,balls:mountBallSort,pigment:mountPetalPigments};
 const games=[...GAMES,
  {id:'pigment',title:'Petal Pigments',copy:'Mix paint to match three colors.',tag:'COLOR MIXING',art:'pigment',tone:'rose'},
  {id:'shade',title:'Shade Garden',copy:'Sort the color tiles into a gentle gradient.',tag:'COLOR PUZZLE',art:'hue',tone:'gold'},
  {id:'dream',title:'Dream Grove',copy:'Link matching flowers to light the grove.',tag:'FLOWER PUZZLE',art:'dream',tone:'lav'},
  {id:'balls',title:'Ball Sort',copy:'Stack matching colors in glass tubes.',tag:'COLOR PUZZLE',art:'tube',tone:'rose'}
 ].filter(game=>typeof registry[game.id]==='function'&&(!dailyGame||game.id===dailyGame.id));
 const plays=new Map(),openers=new Map();
 const lastPlayed=()=>!dailyGame&&deps.savePigments===true&&getGameHistory({},{storage:deps.storage})[0]?.title;
 const recent=lastPlayed();
 if(recent)games.sort((a,b)=>Number(b.title===recent)-Number(a.title===recent));
 const labels=new Map();
 let active=null,menuScroll=0;
 const sheetParent=()=>root.closest?.('dialog');
 const challengeCard=!dailyGame&&deps.dailyOptions?mountDailyGameCard({node,add,button,storage:deps.storage,settings:{discreet:deps.savePigments===false},open:()=>{
  const challenge=dailyQuietGame(pigmentDay());
  open(games.find(game=>game.id===challenge.id),deps.dailyOptions(challenge));
 }}):null;
 if(challengeCard){
  const caption=node('p',deps.savePigments===false?'Practice only. Your result won’t be saved.':'Linked partners automatically share daily results.','quiet-games-note');
  challengeCard.append(caption);
  if(deps.reminders)challengeCard.append(add(node('details'),node('summary','Challenge notifications'),deps.reminders));
 }
 function showMenu(from){
  plays.get(from)?.stop?.();active=null;root.dataset.screen='menu';
  const previous=lastPlayed();
  for(const game of games){
   const info=labels.get(game.id);
   const label=game.title===previous?'Last played':game.tag;
   info.textContent=label;
   openers.get(game.id).setAttribute('aria-label',game.title+' · '+label+' · '+game.copy);
  }
  root.replaceChildren(...(challengeCard?[challengeCard]:[]),intro,menu);
  if(challengeCard&&from)refreshDailyGameCards(root);
  const dlg=sheetParent();if(dlg)dlg.scrollTop=menuScroll;
  if(from?.startsWith('daily:'))challengeCard?.querySelector('button')?.focus({preventScroll:true});
  else openers.get(from)?.focus({preventScroll:true});
 }
 function back(){
  if(!active)return false;
  if(plays.get(active)?.back?.())return true;
  showMenu(active);return true;
 }

 function open(game,options=deps){
  const key=options===deps?game.id:'daily:'+options.dailyGame.day;
  const challenge=options.dailyGame;
  if(!plays.has(key)){
   const backButton=backArrow(button,back,dailyGame?'Back to Daily Games':'Back to all games','quiet-games-back');
   const head=node('h3',game.id==='color'?'Coloring library':game.title);
   const tip={color:null,balls:'Tap two tubes, or drag a stack to an empty or matching tube.',path:'Tap a tile to turn it. Join the start sprout to the end sprout.',pairs:'Turn two cards at a time to find the matching flowers.',loops:'Tap a ribbon to rotate it. Match every edge to a neighbor so there are no loose ends.'}[game.id];
   const view=node('div',null,'quiet-games-view');view.dataset.game=game.id;
   const headerActions=game.id==='color'?node('div',null,'quiet-games-color-header-actions'):null;
   const gameDeps={...deps,...options,onPlay:()=>deps.onGamePlayed?.(game.id),onColorStage(page,focus=null,from='library',actions=[]){
    if(headerActions){headerActions.replaceChildren(...actions);headerActions.hidden=!actions.length;}
    view.dataset.colorStage=page?'page':from;
    head.textContent=page?page.title:from==='gallery'?'Finished gallery':'Coloring library';
    const target=page&&from==='gallery'?'Back to finished gallery':page||from==='gallery'?'Back to coloring library':'Back to all games';
    backButton.setAttribute('aria-label',target);backButton.title=target;
    const dlg=sheetParent();if(dlg)dlg.scrollTop=0;
    if(focus)focus.focus({preventScroll:true});else if(page||from==='gallery')focusHead(head);
   }};
   const mount=registry[game.id];
   const activity=challenge&&game.id!=='pigment'?mountDailyPuzzle({node,add,storage:deps.storage,challenge,pair:options.pigmentPair,persistent:deps.savePigments,onDailyComplete:options.onDailyComplete},puzzle=>mount({...gameDeps,puzzle})):mount(gameDeps);
   add(view,add(node('header',null,'quiet-game-bar'),backButton,add(node('div',null,'quiet-games-heading'),head,tip&&node('p',tip,'quiet-games-note')),headerActions),activity.root||activity.view||activity);
   plays.set(key,{view,head,start:activity.start,stop:activity.stop,back:activity.back});
  }
  const {view,head,start}=plays.get(key);
  const dlg=sheetParent();if(!active&&dlg)menuScroll=dlg.scrollTop;
  active=key;root.dataset.screen='play';root.replaceChildren(view);if(dlg)dlg.scrollTop=0;start?.();focusHead(head);
 }
 if(!dailyGame)menu.className+=' game-library';
 for(const game of games){
  const el=button('',()=>open(game),'quiet-games-choice');
  el.dataset.tone=game.tone;el.dataset.preview=game.id;openers.set(game.id,el);
  const label=node('span',game.tag,'quiet-games-eyebrow');
  labels.set(game.id,label);
  const meta=add(node('span',null,'quiet-games-choice-info'),label,node('strong',game.title),node('span',game.copy,'quiet-games-note'));
  const arrow=node('span','›','quiet-games-arrow');arrow.setAttribute('aria-hidden','true');
  add(el,add(node('span',null,'quiet-games-medallion'),dailyGame?art(game.art):gamePreview(game.id)),meta,arrow);menu.append(el);
 }
 showMenu();
 if(deps.openColoring)open(games.find(g=>g.id==='color'));
 return {root,back,stop(){deps.reminders?.dispose?.();for(const play of plays.values())play.stop?.()}};
}
