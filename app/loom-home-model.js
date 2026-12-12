import {petalsSummary} from './loom-petals.js';

export const W=600,H=340;
const make=(name,days,color,scene)=>Object.freeze({name,days,color,scene});
export const homeThings=Object.freeze({
 sofa:make('Cloud sofa',0,'#c07691','house'),rug:make('Woven rug',0,'#ba7c8e','house'),
 basket:make('Pet basket',0,'#bc8a5e','house'),fern:make('Potted fern',0,'#779064','house'),
 table:make('Tea table',3,'#bb8065','house'),lamp:make('Honey lamp',3,'#e1b76d','house'),
 bookshelf:make('Bookcase',7,'#a56d61','house'),chair:make('Velvet chair',7,'#986081','house'),
 fireplace:make('Tile hearth',14,'#d7806b','house'),aquarium:make('Aquarium',14,'#599397','house'),
 piano:make('Rose piano',21,'#aa5a73','house'),mobile:make('Moon mobile',21,'#9f87b3','house'),
 path:make('Stepping stones',0,'#e9c8a9','garden'),pots:make('Flower pots',0,'#bc7763','garden'),
 tree:make('Apple tree',0,'#78965c','garden'),herbs:make('Herb patch',0,'#74a26f','garden'),
 bench:make('Garden bench',3,'#a97a57','garden'),lantern:make('Path lantern',3,'#c09a63','garden'),
 pond:make('Lily pond',7,'#61a6ac','garden'),trellis:make('Rose trellis',7,'#a7667f','garden'),
 fountain:make('Stone fountain',14,'#6d9fa6','garden'),swing:make('Garden swing',14,'#bc986c','garden'),
 greenhouse:make('Greenhouse',21,'#87ada4','garden'),moonflowers:make('Moonflowers',21,'#a487ba','garden')
});
const finish=(label,days,color,pattern='plain')=>Object.freeze({label,days,color,pattern});
export const finishes=Object.freeze({
 floor:Object.freeze({honey:finish('Honey boards',0,'#e7b591','wood'),blush:finish('Blush tiles',0,'#e4b2ac','tile'),oat:finish('Oat herringbone',3,'#dfc29d','herringbone'),sage:finish('Sage tiles',7,'#a4b9a0','tile'),lilac:finish('Lilac terrazzo',14,'#b4a0c9','speckle'),cherry:finish('Dark cherry',21,'#b57e78','wood')}),
 wall:Object.freeze({linen:finish('Warm linen',0,'#f5dec9'),petal:finish('Petal pink',0,'#ecc4cc'),blue:finish('Soft blue',3,'#bed7dc','stripe'),sage:finish('Sage stripes',7,'#c1cfa9','stripe'),dusk:finish('Dusk lavender',14,'#ccb9dd','dot'),cherry:finish('Cherry blossom',21,'#dfacb4','dot')}),
 trim:Object.freeze({rose:finish('Rosewood',0,'#bc8078'),oak:finish('Oak',0,'#be946e'),ruby:finish('Ruby',3,'#a45165'),sage:finish('Sage',7,'#7a976c'),dusk:finish('Dusk',14,'#827291')}),
 ground:Object.freeze({clover:finish('Clover lawn',0,'#b9cb90','grass'),oat:finish('Oat gravel',0,'#d6bb96','gravel'),moss:finish('Moss garden',3,'#9dbb82','grass'),sand:finish('Rose sand',7,'#e6baa9','gravel'),lilac:finish('Lilac meadow',14,'#b9a8ca','grass')})
});
export const finishLabels={floor:'Floor',wall:'Walls',trim:'Roof & trim',ground:'Ground'};
const sceneFinishes={house:['floor','wall','trim'],garden:['ground','trim']};
export const homeFinishes=scene=>sceneFinishes[scene]||sceneFinishes.house;
export const homeZones=Object.freeze({
 house:Object.freeze({minX:78,maxX:522,minY:153,maxY:296}),
 garden:Object.freeze({minX:55,maxX:545,minY:129,maxY:297})
});
export const MAX_PROPS=18;
export const homeKey=role=>'loom-home-v1:'+(['owner','partner'].includes(role)?role:'owner');
const welcome={floor:'honey',wall:'linen',trim:'rose',ground:'clover'};
const originals={house:[['rug',280,259],['sofa',203,206],['fern',488,174],['basket',430,275]],garden:[['tree',121,168],['path',311,281],['herbs',450,188],['pots',485,256]]};
const daysInt=n=>Number.isSafeInteger(n)?Math.max(0,Math.min(n,36500)):0;
export function snapPoint(scene,x,y){
 const z=homeZones[scene];if(!z||!Number.isFinite(x)||!Number.isFinite(y))return null;
 const limit=(n,a,b)=>Math.min(b,Math.max(a,n));
 return {x:limit(Math.round(x/6)*6,z.minX,z.maxX),y:limit(Math.round(y/5)*5,z.minY,z.maxY)};
}
function sceneProps(raw,scene,best){
 const list=Array.isArray(raw)?raw:originals[scene].map(([kind,x,y],i)=>({id:scene+'-'+i,kind,x,y}));
 const used=new Set();
 return list.slice(0,MAX_PROPS).flatMap(p=>{
  const allowed=Object.hasOwn(homeThings,p?.kind)&&homeThings[p.kind].scene===scene&&homeThings[p.kind].days<=best;
  const point=allowed&&snapPoint(scene,p.x,p.y);
  if(!point||typeof p.id!=='string'||!/^[a-z0-9-]{1,50}$/.test(p.id)||used.has(p.id))return [];
  used.add(p.id);return [{id:p.id,kind:p.kind,...point,...(p.wet===true&&isPlant(p.kind)?{wet:true}:{})}];
 });
}
export function readHome(raw){
 const best=daysInt(raw?.best);
 const look={...welcome},paint={};
 for(const [area,options] of Object.entries(finishes)){
  const key=raw?.look?.[area];
  if(Object.hasOwn(options,key)&&options[key].days<=best)look[area]=key;
  if(best>=7&&/^#[0-9a-f]{6}$/i.test(raw?.paint?.[area]||''))paint[area]=raw.paint[area].toLowerCase();
 }
 const residents=Array.isArray(raw?.residents)?[...new Set(raw.residents.filter(id=>typeof id==='string'&&/^[a-z-]{1,20}$/.test(id)))].slice(0,8):null;
 return {v:1,best,look,paint,house:sceneProps(raw?.house,'house',best),garden:sceneProps(raw?.garden,'garden',best),residents,
  widgetScene:raw?.widgetScene==='garden'?'garden':'house'};
}
export const setHomeEarned=(state,days,today)=>readHome({...state,best:Math.max(state.best,petalsSummary(days,today).best)});
export function updateFinish(s,area,key){
 if(!Object.hasOwn(finishes,area)||!Object.hasOwn(finishes[area],key)||s.best<finishes[area][key].days)return s;
 const paint={...s.paint};delete paint[area];return {...s,paint,look:{...s.look,[area]:key}};
}
export function updateTint(s,area,value){
 if(s.best<7||!Object.hasOwn(finishes,area)||!/^#[0-9a-f]{6}$/i.test(value))return s;
 return {...s,paint:{...s.paint,[area]:value.toLowerCase()}};
}
export function homeFinish(s,area){
 const f=finishes[area][s.look[area]];return {...f,color:s.paint[area]||f.color};
}
export function addHomeThing(s,scene,kind,x,y,id=globalThis.crypto.randomUUID()){
 if(!Object.hasOwn(homeThings,kind)||scene!==homeThings[kind].scene||homeThings[kind].days>s.best||s[scene].length>=MAX_PROPS)return s;
 const p=snapPoint(scene,x,y);
 if(!p||typeof id!=='string'||!/^[a-z0-9-]{1,50}$/.test(id)||s[scene].some(v=>v.id===id))return s;
 return {...s,[scene]:[...s[scene],{id,kind,...p}]};
}
export function moveHomeThing(s,scene,id,x,y){
 const pt=snapPoint(scene,x,y),p=s[scene]?.find(item=>item.id===id);
 if(!pt||!p||p.x===pt.x&&p.y===pt.y)return s;
 return {...s,[scene]:s[scene].map(item=>item.id===id?{...item,...pt}:item)};
}
export const isPlant=kind=>['pots','herbs','tree','trellis','moonflowers','greenhouse','fern'].includes(kind);
export function waterHomeThing(s,scene,id){
 if(!s[scene]?.some(p=>p.id===id&&isPlant(p.kind)))return s;
 return {...s,[scene]:s[scene].map(p=>p.id===id?{...p,wet:!p.wet}:p)};
}
export function removeHomeThing(s,scene,id){
 if(!s[scene]?.some(p=>p.id===id))return s;
 return {...s,[scene]:s[scene].filter(p=>p.id!==id)};
}
