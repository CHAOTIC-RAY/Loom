export const petalRewardsKey='loom-petal-rewards-v1';
export const petalRewards=Object.freeze([
 Object.freeze({id:'silk-bow', kind:'cosmetic',days:3,title:'Silk bow', copy:'A rose-pink bow for your Loom mascot.'}),
 Object.freeze({id:'moonlit-bloom',kind:'coloring',days:7,title:'Moonlit Bloom',copy:'A moon and a flower to make your own.'}),
 Object.freeze({id:'stardust',kind:'cosmetic',days:14,title:'Stardust',copy:'A little constellation around your mascot.'}),
 Object.freeze({id:'secret-garden',kind:'coloring',days:21,title:'Secret Garden',copy:'Two coloring pages: the garden gate and a hidden fountain.'})
]);
const cosmetics=petalRewards.filter(item=>item.kind==='cosmetic').map(item=>item.id);
const rewardIds=petalRewards.map(item=>item.id);
const fallback=()=>({unlocked:[],equipped:null});
function snapshot(value){
 if(!value||typeof value!=='object')return fallback();
 const names=new Set(Array.isArray(value.unlocked)?value.unlocked.slice(0,100):[]);
 const unlocked=rewardIds.filter(id=>names.has(id));
 const equipped=unlocked.includes(value.equipped)&&cosmetics.includes(value.equipped)?value.equipped:null;
 return {unlocked,equipped};
}
export function earnPetalRewards(value,best){
 const state=snapshot(value);
 if(!Number.isSafeInteger(best)||best<0)return state;
 const earned=new Set([...state.unlocked,...petalRewards.filter(item=>best>=item.days).map(item=>item.id)]);
 return {...state,unlocked:rewardIds.filter(id=>earned.has(id))};
}
export function equipPetalReward(value,id){
 const state=snapshot(value);
 if(id!==null&&(!state.unlocked.includes(id)||!cosmetics.includes(id)))throw Error('This cosmetic is still locked.');
 return {...state,equipped:id};
}
export function readPetalRewards(best,{storage}={}){
 try{
  storage??=globalThis.localStorage;
  const raw=storage.getItem(petalRewardsKey), value=raw?JSON.parse(raw):fallback();
  const next=earnPetalRewards(value,best);
  if(Number.isSafeInteger(best)&&JSON.stringify(next)!==JSON.stringify(snapshot(value))){
   try{storage.setItem(petalRewardsKey,JSON.stringify(next))}catch{}
  }
  return next;
 }catch{return earnPetalRewards(null,best)}
}
export function savePetalCosmetic(id,{storage=globalThis.localStorage}={}){
 const state=equipPetalReward(readPetalRewards(undefined,{storage}),id);
 storage.setItem(petalRewardsKey,JSON.stringify(state));
 return state;
}
export function clearPetalRewards(storage){
 try{(storage??globalThis.localStorage).removeItem(petalRewardsKey);return true}catch{return false}
}
