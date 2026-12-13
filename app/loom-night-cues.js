// Input positions are actual per-layer loop playback positions in milliseconds.
const kinds=Object.freeze({pad:'chord',bells:'beat',keys:'beat',strings:'chord',guitar:'beat',thunder:'thunder'});
const val=(values,key)=>values instanceof Map?values.get(key):values?.[key];

export function createNightCueTracker(score){
 const previous=new Map();
 let priorTime=null;
 return function cues({positions,levels,playing},now){
  if(!playing||!Number.isFinite(now)){
   previous.clear();priorTime=null;return [];
  }
  const contiguous=priorTime!==null&&now>=priorTime&&now-priorTime<500;
  const cues=[];
  for(const [id,spec] of Object.entries(score)){
   if(!Object.hasOwn(kinds,id))continue;
   const pos=val(positions,id),volume=val(levels,id),duration=spec.seconds*1000;
   if(!Number.isFinite(pos)||pos<0||pos>=duration||!Number.isFinite(volume)||volume<=0){previous.delete(id);continue;}
   const last=previous.get(id);
   previous.set(id,pos);
   const wrap=last!==undefined&&last>duration-650&&pos<650;
   const step=last===undefined?Infinity:pos-last+(wrap?duration:0);
   if(!contiguous||step<0||step>650)continue;
   for(const seconds of spec.cues){
    const at=seconds*1000;
    const crossed=wrap?(at>last||at<=pos):(at>last&&at<=pos);
    if(!crossed)continue;
    const delay=pos-at+(wrap&&at>last?duration:0);
    if(delay<=360)cues.push({kind:kinds[id],at:now-delay,strength:Math.min(1,volume/100)});
   }
  }
  priorTime=now;
  return cues.sort((a,b)=>a.at-b.at||Number(a.kind==='thunder')-Number(b.kind==='thunder'));
 };
}
