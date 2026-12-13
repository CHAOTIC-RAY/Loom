// On-device convenience only. Never added to the journal, exports, requests, or sharing.
import {dateKey, pretty, shift, validDate} from './model.js';

export const playHistoryKey='loom-games-played-v1';
const titles=Object.freeze({
 color:'Flower Coloring',loops:'Petal Loops',path:'Garden Path',pairs:'Petal Pairs',
 shade:'Shade Garden',dream:'Dream Grove',balls:'Ball Sort',pigment:'Petal Pigments'
});
const allowed=settings=>Boolean(settings&&!settings.discreet&&!settings.demo);
const same=(a,b)=>a.game===b.game&&a.day===b.day;
function normalize(raw,today){
 if(!Array.isArray(raw))return [];
 const rows=[],earliest=shift(today,-29);
 for(const item of raw.slice(0,32)){
  if(!item||typeof item.game!=='string'||!Object.hasOwn(titles,item.game)||!validDate(item.day)||item.day<earliest||item.day>today)continue;
  const row={game:item.game,day:item.day};
  if(!rows.some(prior=>same(prior,row)))rows.push(row);
 }
 return rows;
}
function read(storage,today){
 try{return normalize(JSON.parse((storage??globalThis.localStorage).getItem(playHistoryKey)||'[]'),today)}catch{return []}
}
export function recordGamePlayed(game,settings,{storage,today=dateKey()}={}){
 if(!allowed(settings)||!Object.hasOwn(titles,game)||!validDate(today))return false;
 const rows=read(storage,today),row={game,day:today};
 if(same(rows[0]||{},row))return true;
 try{(storage??globalThis.localStorage).setItem(playHistoryKey,JSON.stringify([row,...rows.filter(prior=>!same(prior,row))].slice(0,24)));return true}catch{return false}
}
export function getGameHistory(settings,{storage,today=dateKey()}={}){
 if(!allowed(settings)||!validDate(today))return [];
 return read(storage,today).slice(0,5).map(({game,day})=>({title:titles[game],day}));
}
export function clearGameHistory(storage){
 try{(storage??globalThis.localStorage).removeItem(playHistoryKey);return true}catch{return false}
}
export function renderGameHistory({data,node,add},today=dateKey()){
 const rows=getGameHistory(data.settings,{today});
 if(!rows.length)return null;
 const heading=Object.assign(node('h2','Games played'),{id:'loom-insights-games-title'});
 const list=node('ul',null,'loom-game-history-list');
 for(const {title,day} of rows)list.append(add(node('li'),node('strong',title),Object.assign(node('time',pretty(day)),{dateTime:day})));
 const card=add(node('section',null,'panel loom-game-history'),heading,list);
 card.setAttribute('aria-labelledby',heading.id);
 return card;
}
