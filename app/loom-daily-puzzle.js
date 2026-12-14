import {maxDailyMoves,dailyGamesKey,validDailyScore} from './loom-daily-games-model.js';
import {pigmentDay} from './loom-petal-pigments-model.js';
import {startPartnerForegroundSync} from './loom-partner-sync.js';

export function mountDailyPuzzle({node,add,storage,challenge,pair,persistent=true,onDailyComplete},mount){
 const {day,id,unit,round}=challenge;
 const key=pair?.role==='partner'?dailyGamesKey+':'+pair.scope:dailyGamesKey;
 const root=node('section',null,'daily-puzzle'),scores=node('div',null,'daily-puzzle-result');
 scores.setAttribute('aria-live','polite');
 const cached=()=>{
  try{
   const s=JSON.parse(storage?.getItem(key)||'null');
   if(persistent&&s?.day===day&&s.id===id&&Array.isArray(s.moves)&&s.moves.length<=maxDailyMoves&&s.moves.every(i=>Number.isInteger(i)&&i>=0&&i<20)){
    return {moves:s.moves.slice(),scope:typeof s.scope==='string'?s.scope:null};
   }
  }catch{}
  return {moves:[],scope:null};
 };
 const saved=cached(),replay=saved.moves.slice();
 let moves=[],score=null,sync=null,active=false,epoch=0,transmitting=null,restoring=true,signature='';
 function save(){if(persistent)try{storage.setItem(key,JSON.stringify({day,id,moves,scope:saved.scope}));}catch{}}
 function render(message='',remote=null){
  const next=JSON.stringify([message,score,remote]);if(next===signature)return;signature=next;
  const tile=(title,n)=>add(node('div',null,'daily-puzzle-score'),node('span',title),node('strong',String(n)),node('small',unit));
  const rubric=score===null?node('p',moves.length+' '+(moves.length===1?unit.slice(0,-1):unit)+' · Fewer is better. No time limit.','muted'):null;
  scores.replaceChildren(...[rubric,score!==null&&tile('Your score',remote?.mine??score),remote&&tile('Partner score',remote.theirs),message&&node('p',message,'daily-puzzle-message')].filter(Boolean));
 }
 function play(i){
  if(score!==null||moves.length>=maxDailyMoves)return false;
  if(!restoring&&pigmentDay()!==day){render('A new daily game is ready. Close and reopen Daily Games.');return false;}
  moves.push(i);if(!restoring){save();render();}return true;
 }
 function finish(){
  if(!validDailyScore(challenge,moves.length)||score!==null)return;
  score=moves.length;
  if(persistent)onDailyComplete?.(score);
  if(restoring){render();return;}
  if(pair?.stillLinked())saved.scope=pair.scope;
  save();render(pair?'Syncing your score…':'Daily game complete.');
  if(saved.scope)sendNow();
  wake();
 }
 function sendNow(){
  const pending=pair.submit(day,{game:id,score});transmitting=pending;
  pending.catch(()=>{}).finally(()=>{if(transmitting===pending)transmitting=null;});
 }
 async function check(){
  const token=epoch;
  try{
   if(!pair.stillLinked()){render('This partner link has changed.');sync?.stop();sync=null;return;}
   let state=transmitting?await transmitting:await pair.read();
   if(token!==epoch)return;
   if(state.day!==day){render('A new daily game is ready.');sync?.stop();sync=null;return;}
   if(!state.submitted&&saved.scope===pair.scope){state=await pair.submit(day,{game:id,score});if(token!==epoch)return;}
   if(state.ready){
    const a=state.mine?.total,b=state.theirs?.total;
    if(state.mine?.game!==id||state.theirs?.game!==id||!validDailyScore(challenge,a)||!validDailyScore(challenge,b))throw Error('The compared puzzles differ.');
    render(a===b?'Tie game.':a<b?'You solved it in fewer '+unit+'.':'Your partner solved it in fewer '+unit+'.',{mine:a,theirs:b});
    sync?.stop();sync=null;
   }else render(state.submitted?'Score synced. Waiting for your partner.':'Games finished before linking stay on this device.');
  }catch(e){
   if(token!==epoch)return;
   render(e.code==='expired'?'Your partner link is no longer active.':e.code==='day-changed'?'A new daily game is ready.':'Could not sync yet. Loom will retry while this screen is open.');
   if(e.code==='expired'||e.code==='day-changed'){sync?.stop();sync=null;return;}
   throw e;
  }
 }
 function wake(){if(active&&pair&&score!==null&&!sync)sync=startPartnerForegroundSync(check,{canRun:()=>root.isConnected});}
 const board=mount({round,play,finish,replay});
 restoring=false;
 root.append(board,scores);
 render(score!==null?(pair?'Checking shared scores…':'Daily game complete.'):pair?'Daily scores sync automatically once you finish.':'Play solo or link a partner to compare future scores.');
 return {root,start(){active=true;wake();},stop(){active=false;epoch++;sync?.stop();sync=null;}};
}
