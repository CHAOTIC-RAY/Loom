import { guide as bundledGuide } from './guides.js';
import { guideDepth } from './loom-guide-depth.js';

const KEY = 'loom-reading-progress-v1';
const MAX = 24;
const fromBrowser=()=>{try{return globalThis.localStorage}catch{return undefined}};
const goodTime=n=>Number.isSafeInteger(n)&&n>0&&n<=8.64e15;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

export function readingEstimate(g,entry){
 const sections=guideDepth(g.id)?.sections||[];
 if(entry?.finished)return 'Finished';
 if(entry)return 'Section '+(entry.section+1)+' of '+(g.body.length+sections.length);
 const copy=[g.short,...g.body,...sections.flatMap(s=>[s.title,...(s.paragraphs||[]),...(s.bullets||[])])];
 return Math.max(1,Math.ceil(copy.join(' ').trim().split(/\s+/u).length/200))+' min read';
}

function privateRow(value) {
 const guide=typeof value?.id==='string'&&bundledGuide(value.id);
 if(!guide||!goodTime(value.updatedAt))return null;
 const chapter=Number.isSafeInteger(value.section)?clamp(value.section,0,Math.max(0,guide.body.length+(guideDepth(guide.id)?.sections?.length||0)-1)):0;
 return {id:guide.id,section:chapter,offset:Number.isSafeInteger(value.offset)?clamp(value.offset,0,1000):0,
  updatedAt:value.updatedAt,finished:value.finished===true};
}

export function getReadingHistory(storage=fromBrowser()){
 try{
  const raw=storage?.getItem(KEY);
  if(!raw||raw.length>16000)return [];
  const copy=JSON.parse(raw);
  if(copy?.version!==1||!Array.isArray(copy.entries)||copy.entries.length>MAX)return [];
  return [...new Map(copy.entries.map(privateRow).filter(Boolean).map(row=>[row.id,row])).values()]
   .sort((a,b)=>b.updatedAt-a.updatedAt||a.id.localeCompare(b.id));
 }catch{return []}
}

function update(id,change={}, {storage=fromBrowser(),now=Date.now()}={}){
 if(!storage||!bundledGuide(id)||!goodTime(now))return null;
 const entries=getReadingHistory(storage), prior=entries.find(row=>row.id===id);
 const row=privateRow({id,section:change.section??prior?.section??0,offset:change.offset??prior?.offset??0,
  updatedAt:now,finished:change.finished===true||prior?.finished===true});
 const next=[row,...entries.filter(item=>item.id!==id)].slice(0,MAX);
 try{storage.setItem(KEY,JSON.stringify({version:1,entries:next}));return row}catch{return null}
}

export const rememberGuideReading=(id,point,options)=>update(id,point,options);
export const finishGuideReading=(id,options)=>update(id,{finished:true},options);
export function clearGuideReading(storage=fromBrowser()){
 try{storage?.removeItem(KEY);return true}catch{return false}
}

export function attachGuideReading({id,sheet,header,paragraphs,finish,resume=null,onFinish=()=>{},storage=fromBrowser()}){
 if(!bundledGuide(id)||paragraphs.length===0||(!finish&&!resume))return;
 const scrollHost=sheet||globalThis;
 const mounted=()=>paragraphs[0].isConnected&&(!sheet||sheet.open);
 const scrollOffset=()=>sheet?sheet.scrollTop:globalThis.scrollY;
 const goTo=y=>{if(sheet)sheet.scrollTop=y;else globalThis.scrollTo(0,y);};
 const readingLine=()=>sheet?sheet.getBoundingClientRect().top+Math.min(72,sheet.clientHeight*.15):(header?.getBoundingClientRect().bottom||0)+12;
 const started=finish?rememberGuideReading(id,{}, {storage}):null, events=new AbortController(), {signal}=events;
 let pending=null, frame=0, timer=0, restoreFrame=0, restoring=Boolean(resume&&!resume.finished);
 const drawFinished=()=>{
  finish.disabled=true;
  finish.textContent='Finished';
 };
 if(started?.finished)drawFinished();
 function flush(){
  if(timer)clearTimeout(timer);
  timer=0;
  if(pending){rememberGuideReading(id,pending,{storage});pending=null}
 }
 function capture(){
  if(restoring||!mounted())return;
  const line=readingLine();
  if(scrollOffset()<12){pending={section:0,offset:0};return}
  let section=0, rect=paragraphs[0].getBoundingClientRect();
  for(const [i,p] of paragraphs.entries()){
   const candidate=p.getBoundingClientRect();
   if(candidate.top>line)break;
   section=i;rect=candidate;
  }
  pending={section,offset:Math.round(clamp((line-rect.top)/Math.max(rect.height,1),0,1)*1000)};
 }
 function onScroll(){
  if(restoring||frame)return;
  frame=requestAnimationFrame(()=>{
   frame=0;capture();
   clearTimeout(timer);timer=setTimeout(flush,350);
  });
 }
 function end(){
  if(frame){cancelAnimationFrame(frame);frame=0;capture()}
  if(restoreFrame)cancelAnimationFrame(restoreFrame);
  flush();events.abort();
 }
 if(finish)scrollHost.addEventListener('scroll',onScroll,{passive:true,signal});
 sheet?.addEventListener('close',end,{once:true,signal});
 sheet?.addEventListener('loom:switch-sheet',end,{once:true,signal});
 globalThis.addEventListener('pagehide',end,{once:true,signal});
 finish?.addEventListener('click',()=>{
  flush();
  const row=finishGuideReading(id,{storage});
  if(row)drawFinished();
  onFinish(Boolean(row));
 },{signal});
 if(restoring){
  // Restore the reading line rather than a screen pixel so a resized layout
  // or updated text rendering still lands in the saved paragraph.
  restoreFrame=requestAnimationFrame(()=>{
   if(!mounted()){restoring=false;return}
   if(!resume.section&&!resume.offset)goTo(0);
   else{
    const target=paragraphs[clamp(resume.section,0,paragraphs.length-1)].getBoundingClientRect();
    goTo(scrollOffset()+target.top-readingLine()+target.height*resume.offset/1000);
   }
   restoreFrame=requestAnimationFrame(()=>{restoring=false;restoreFrame=0});
  });
 }
 return end;
}
