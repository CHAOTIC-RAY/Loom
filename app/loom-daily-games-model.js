import {validDate} from './model.js';
import {gameRandom} from './loom-puzzle-levels.js';

const catalog=[
 {id:'pigment',title:'Petal Pigments',unit:'points',higher:true},
 {id:'loops',title:'Petal Loops',unit:'turns',higher:false},
 {id:'path',title:'Garden Path',unit:'turns',higher:false},
 {id:'pairs',title:'Petal Pairs',unit:'flips',higher:false}
].map(Object.freeze);
export const dailyGamesKey='loom-daily-games-v1';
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
export function clearDailyGames(storage=globalThis.localStorage){
 try{storage.removeItem(dailyGamesKey);return true}catch{return false;}
}
