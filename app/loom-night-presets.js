// Private to this browser/device. A preset is a full snapshot of layers and
// sliders, not a command to start playback or change the current sleep timer.
const maxPresets=20, maxName=36;
export function normalizeNightMix(mix,tracks){
 if(!Array.isArray(mix?.selected)||!mix.levels||typeof mix.levels!=='object')return null;
 const defaults=new Map(tracks.map(({id,level})=>[id,level]));
 const selected=[...new Set(mix.selected.filter(id=>defaults.has(id)))];
 if(!selected.length)return null;
 const levels=Object.fromEntries(tracks.map(({id,level})=>{
  const value=mix.levels instanceof Map?mix.levels.get(id):Object.hasOwn(mix.levels,id)?mix.levels[id]:undefined;
  return [id,Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):level];
 }));
 return {selected,levels};
}

export function randomNightMix(tracks,previous,random=Math.random,isReady=()=>true){
 const pick=pool=>pool[Math.floor(random()*pool.length)];
 const backdrop=tracks.filter(t=>['rain','outside'].includes(t.tone)&&t.id!=='thunder');
 const music=tracks.filter(t=>t.tone==='music'), steady=tracks.filter(t=>t.tone==='steady');
 const choose=pool=>{
  const fresh=pool.filter(t=>!previous?.has(t.id));
  return pick(fresh.filter(t=>isReady(t.id)))||pick(fresh)||pick(pool);
 };
 const bed=choose(backdrop),tune=choose(music);
 const layers=[bed,tune,random()<.35?pick(steady.filter(t=>isReady(t.id))):null].filter(Boolean);
 const levels=Object.fromEntries(tracks.map(t=>[t.id,t.level]));
 for(const t of layers)levels[t.id]=t.level+Math.round((random()-.5)*12)-(t.tone==='steady'?26:0);
 return normalizeNightMix({selected:layers.map(t=>t.id),levels},tracks);
}

export function createNightPresets(tracks,storage,role='owner'){
 const key=role==='partner'?'loom-night-presets-v1:partner':'loom-night-presets-v1';
 if(storage===undefined){try{storage=globalThis.localStorage;}catch{}}
 let presets=[];
 try{
  const items=JSON.parse(storage?.getItem(key)||'[]');
  if(Array.isArray(items)){
   const used=new Set();
   for(const item of items){
    const name=typeof item?.name==='string'?item.name.trim().slice(0,maxName):'';
    const mix=normalizeNightMix(item,tracks);
    if(!name||!mix||used.has(name.toLowerCase()))continue;
    used.add(name.toLowerCase());presets.push({name,...mix,favorite:item.favorite===true});
    if(presets.length===maxPresets)break;
   }
  }
 }catch{}
 function write(next){
  try{if(!storage)return false;storage.setItem(key,JSON.stringify(next));}catch{return false;}
  presets=next;return true;
 }
 return {
  list:()=>presets.map(p=>({name:p.name,selected:[...p.selected],levels:{...p.levels},favorite:p.favorite===true}))
   .sort((a,b)=>Number(b.favorite)-Number(a.favorite)),
  favorite(name,value){
   if(!presets.some(p=>p.name===name))return false;
   return write(presets.map(p=>p.name===name?{...p,favorite:Boolean(value)}:p));
  },
  save(name,state,{replace=false}={}){
   name=name.trim().slice(0,maxName);
   const mix=normalizeNightMix({...state,selected:[...state.selected]},tracks);
   if(!name||!mix||!mix.selected.some(id=>mix.levels[id]>0))return 'Name an audible mix to save it.';
   const index=presets.findIndex(p=>p.name.toLowerCase()===name.toLowerCase());
   if(replace){
    if(index===-1)return 'That saved mix is no longer available.';
    const next=presets.slice();
    next[index]={...presets[index],...mix};
    return write(next)?'':'Couldn’t update on this device.';
   }
   if(index!==-1)return 'That name is already used. Try another.';
   if(presets.length>=maxPresets)return 'You can save up to 20 mixes. Delete one first.';
   return write([...presets,{name,...mix}])?'':'Couldn’t save on this device.';
  },
  remove:name=>write(presets.filter(p=>p.name!==name))
 };
}
