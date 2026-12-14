import {shift,validDate} from './model.js';
import {gameRandom} from './loom-puzzle-levels.js';

const catalog=[
 {id:'pigment',title:'Petal Pigments',unit:'points',higher:true},
 {id:'loops',title:'Petal Loops',unit:'turns',higher:false},
 {id:'path',title:'Garden Path',unit:'turns',higher:false},
 {id:'pairs',title:'Petal Pairs',unit:'flips',higher:false}
].map(Object.freeze);
export const dailyGamesKey='loom-daily-games-v1';
export const dailyGamesHistoryKey='loom-daily-game-results-v1';
export const maxDailyMoves=8192;
const mod=(n,d)=>((n%d)+d)%d;
export function dailyQuietGame(day){
 if(!validDate(day))return null;
 const n=Math.floor(Date.parse(day)/86400000),cycle=Math.floor(n/catalog.length);
 // Keep each block different without repeating a game at the block boundary.
 const offset=Math.floor(gameRandom(mod(cycle,2**24),0x3401)()*catalog.length);
 const stride=offset%2===0?1:3;
 const ordered=[0,1,2,3].map(i=>catalog[mod(i*stride+offset,catalog.length)]);
 // Put the previous block's last title somewhere other than the next first.
 const prior=Math.floor(gameRandom(mod(cycle-1,2**24),0x3401)()*catalog.length);
 const last=mod(3*(prior%2===0?1:3)+prior,catalog.length);
 if(ordered[0]===catalog[last])[ordered[0],ordered[1]]=[ordered[1],ordered[0]];
 const game=ordered[mod(n,catalog.length)];
 return {...game,day,round:game.id==='pairs'?2+mod(n,3):8+mod(n*29,4096)};
}
export function validDailyScore(challenge,score){
 return !!challenge&&Number.isInteger(score)&&(challenge.higher?score>=0&&score<=300:score>=1&&score<=maxDailyMoves);
}
// Only this role's completed score and date, on this device. No partner
// scores, raw moves, paint mixes, journal/backup, or network traffic.
function readDailyResults(storage){
 try{
  const raw=storage.getItem(dailyGamesHistoryKey);
  if(!raw||raw.length>8192)return [];
  const rows=JSON.parse(raw),out=[];
  if(!Array.isArray(rows))return out;
  for(const item of rows.slice(0,32)){
   const challenge=dailyQuietGame(item?.day);
   if(challenge&&item.id===challenge.id&&validDailyScore(challenge,item.score)&&!out.some(x=>x.day===item.day))
    out.push({day:item.day,id:item.id,score:item.score});
  }
  return out.sort((a,b)=>b.day.localeCompare(a.day));
 }catch{return []}
}
export function recordDailyGameResult(challenge,score,{storage=globalThis.localStorage}={}){
 const canonical=dailyQuietGame(challenge?.day);
 if(!canonical||challenge.id!==canonical.id||!validDailyScore(canonical,score))return false;
 const rows=readDailyResults(storage);
 if(rows.some(row=>row.day===canonical.day))return false;
 try{
  rows.push({day:canonical.day,id:canonical.id,score});
  storage.setItem(dailyGamesHistoryKey,JSON.stringify(rows.sort((a,b)=>b.day.localeCompare(a.day)).slice(0,28)));
  return true;
 }catch{return false}
}
export function getDailyGameInsights(day,{storage=globalThis.localStorage,settings={}}={}){
 if(!validDate(day)||settings.demo||settings.discreet)return {today:null,completed:0,recent:[]};
 const rows=readDailyResults(storage).filter(row=>row.day<=day&&row.day>=shift(day,-6))
  .map(row=>({...dailyQuietGame(row.day),score:row.score}));
 return {today:rows.find(row=>row.day===day)??null,completed:rows.length,recent:rows.slice(0,3)};
}
export function clearDailyGames(storage=globalThis.localStorage){
 try{storage.removeItem(dailyGamesKey);storage.removeItem(dailyGamesHistoryKey);return true}catch{return false}
}
