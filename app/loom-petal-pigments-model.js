import {validDate} from './model.js';

const paper=[.96,.92,.85];
const srgbLinear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
export const pigments=Object.freeze([
 ['Rose','#cf293b'],['Butter','#f4cf32'],['Lagoon','#1678bd'],['Chalk','#faf6ed'],['Ink','#28252a']
].map(([name,hex])=>Object.freeze({name,hex,abs:Object.freeze([1,3,5].map((i,c)=>-Math.log(srgbLinear(parseInt(hex.slice(i,i+2),16)/255)/paper[c])/2.24))})));
export const emptyMix=()=>Array(5).fill(0);
export const maxDrops=36;
export function validBlend(value){
 return Array.isArray(value)&&value.length===pigments.length&&Array.from(value).every(x=>Number.isInteger(x)&&x>=0&&x<=maxDrops)&&value.reduce((sum,n)=>sum+n,0)<=maxDrops;
}
const recipes=Object.freeze([
 ['Sweet pea',[5,0,3,8,0]],['Fern glass',[0,8,6,4,0]],['Candied peach',[4,5,0,8,0]],
 ['Rain silk',[0,0,7,9,1]],['Black cherry',[8,0,2,3,3]],['Pale marigold',[1,8,0,10,0]],
 ['Blue hour',[0,1,9,3,2]],['Apricot tea',[5,8,0,6,1]],['Moss velvet',[0,9,6,1,2]],
 ['Shell pink',[3,1,0,15,0]],['Sea mist',[0,5,5,10,0]],['Dried lavender',[5,0,7,5,1]],
 ['Cinnamon rose',[7,4,1,5,1]],['Silvery sage',[1,6,5,10,1]],['Orchid ink',[7,0,7,2,2]],
 ['Citrus cream',[0,6,0,14,0]],['Tidal glass',[0,3,9,7,1]],['Plum tea',[7,1,5,5,2]]
].map(([name,drops])=>Object.freeze({name,drops:Object.freeze(drops)})));
const cap=x=>Math.max(0,Math.min(1,x));
const sum=a=>a.reduce((x,y)=>x+y,0);
const toSrgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export function blendColor(drops){
 if(!validBlend(drops)||!sum(drops))return null;
 const volume=sum(drops);
 // Approximate paint absorption. White lightens the mix by reducing pigment density.
 const linear=[0,1,2].map(c=>{
  const density=drops.reduce((s,n,i)=>s+n*pigments[i].abs[c],0)/volume;
  return paper[c]*Math.exp(-2.24*density);
 });
 const hex='#'+linear.map(v=>Math.round(cap(toSrgb(v))*255).toString(16).padStart(2,'0')).join('');
 return {linear,hex};
}
function lab({linear:[r,g,b]}){
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
 const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
 const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];
}
export function scoreBlend(target,blend){
 const yours=blendColor(blend),goal=blendColor(target);
 if(!yours||!goal)return 0;
 const a=lab(goal),b=lab(yours),diff=Math.hypot(...a.map((x,i)=>x-b[i]));
 // 100 is reserved for near-identical mixes; OKLab keeps tonal and hue differences meaningful.
 return Math.max(0,Math.min(100,diff<.001?100:Math.min(99,Math.round(100*Math.exp(-5.3*diff)))));
}
export const pigmentDay=(date=new Date())=>date.toISOString().slice(0,10);
const mod=(n,d)=>((n%d)+d)%d;
export function pigmentPalette(day,practice=null){
 if(!validDate(day))return null;
 const ordinal=Date.parse(day)/86400000;
 const first=mod(ordinal*7+(practice===null?0:1+practice*5),recipes.length);
 return [0,6,12].map((stride,i)=>{
  const row=recipes[mod(first+stride+i*(practice===null?0:1),recipes.length)];
  return {...row,...blendColor(row.drops)};
 });
}
export function pigmentResult(day,blends,practice=null){
 if(!Array.isArray(blends)||blends.length!==3||!Array.from(blends).every(x=>validBlend(x)&&sum(x)>0))return null;
 const goals=pigmentPalette(day,practice);
 if(!goals)return null;
 const tiles=goals.map((g,i)=>({name:g.name,goal:g.hex,mine:blendColor(blends[i]).hex,score:scoreBlend(g.drops,blends[i])}));
 return {tiles,total:tiles.reduce((s,c)=>s+c.score,0)};
}
export const pigmentSaveKey='loom-petal-pigments-v1';
export const clearPigmentGame=(storage=globalThis.localStorage)=>{try{storage.removeItem(pigmentSaveKey);return true}catch{return false}};
export function readPigmentDraft(storage, day){
 try{
  const r=JSON.parse(storage?.getItem(pigmentSaveKey)||'null');
  if(r?.day===day&&Array.isArray(r.done)&&r.done.length<=3&&Array.from(r.done).every(x=>validBlend(x)&&sum(x)>0)&&validBlend(r.draft))return r;
 }catch{}
 return {day,done:[],draft:emptyMix()};
}
