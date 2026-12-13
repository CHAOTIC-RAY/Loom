import {blendColor,emptyMix,maxDrops,pigments,pigmentDay,pigmentPalette,pigmentResult,pigmentSaveKey,readPigmentDraft} from './loom-petal-pigments-model.js';
import {mountPigmentTin} from './loom-pigment-tin.js';
import {startPartnerForegroundSync} from './loom-partner-sync.js';

const sum=xs=>xs.reduce((a,b)=>a+b,0);
export function mountPetalPigments({node,add,button,primary,storage,onPlay,pigmentPair:pair,savePigments=true}){
 const root=node('section',null,'petal-pigments quiet-games-play');
 const header=node('div',null,'pigment-menu'),target=node('div',null,'pigment-target'),shop=node('div',null,'pigment-shop');
 const tin=mountPigmentTin(node),palette=node('div',null,'pigment-buttons'),actions=node('div',null,'pigment-actions');
 const results=node('div',null,'pigment-results'),notice=node('p',null,'pigment-notice'),comparison=node('div',null,'pigment-comparison');
 notice.setAttribute('role','status');comparison.setAttribute('aria-live','polite');
 const draftStorage=pair?.role==='partner'&&storage?{getItem:key=>storage.getItem(key+':'+pair.scope),setItem:(key,value)=>storage.setItem(key+':'+pair.scope,value)}:storage;
 let day=pigmentDay(),daily=readPigmentDraft(savePigments?draftStorage:null,day),trial={done:[],draft:emptyMix()},practice=0,mode='daily';
 let undo=[],sync=null,active=false,epoch=0,recorded=false,transmitting=null,renderedComparison='',sharedMine=null;
 const dailyTab=button('Daily',()=>switchMode('daily'),'quiet');
 const practiceTab=button('Practice',()=>switchMode('practice'),'quiet');
 header.append(add(node('div',null,'pigment-tabs'),dailyTab,practiceTab),node('span','NO TIMER','pigment-kicker'));
 const mix=button('Mix',animateMix,'quiet pigment-mix'),lock=primary('Score color',score),reset=button('Clear',()=>{setDraft(emptyMix());undo=[];draw();},'quiet'),undoBtn=button('Undo',()=>{
  const old=undo.pop();if(old){setDraft(old);draw();}
 },'quiet');
 const next=button('Next practice palette',()=>{practice++;trial={done:[],draft:emptyMix()};undo=[];draw();practiceTab.focus({preventScroll:true});},'quiet');
 const paintButtons=pigments.map((p,i)=>{
  const bead=node('span',null,'pigment-bead');bead.style.setProperty('--paint',p.hex);bead.setAttribute('aria-hidden','true');
  const n=node('span','0','pigment-count');n.setAttribute('aria-hidden','true');
  const tile=button('',()=>addDrop(i),'pigment-color');tile.append(bead,node('span',p.name),n);palette.append(tile);return {tile,n};
 });
 actions.append(add(node('div',null,'pigment-minor'),undoBtn,reset),mix,lock);
 shop.append(tin.root,palette,actions);
 root.append(header,target,shop,results,next,notice,comparison);
 const current=()=>mode==='daily'?daily:trial;
 const canSave=()=>mode==='daily'&&savePigments;
 function save(){if(canSave())try{draftStorage.setItem(pigmentSaveKey,JSON.stringify(daily));}catch{}}
 function setDraft(draft){current().draft=draft;save();}
 function addDrop(i){
  const r=current(),a=r.draft;
  if(sum(a)>=maxDrops||r.done.length===3)return;
  undo.push([...a]);const b=[...a];b[i]++;setDraft(b);draw(i);
 }
 function animateMix(){tin.mix();}
 function score(){
  const r=current();
  if(r.done.length>=3||!sum(r.draft))return;
  if(mode==='daily'&&pigmentDay()!==day){start();return;}
  r.done.push([...r.draft]);r.draft=emptyMix();undo=[];
  if(mode==='daily'&&r.done.length===3&&pair)r.autoScope=pair.scope;
  if(!recorded){recorded=true;onPlay?.();}
  save();draw();
  (r.done.length===3?results.querySelector('h4'):target.firstElementChild)?.focus({preventScroll:true});
  if(mode==='daily'&&r.done.length===3&&pair){
   const sendingDay=day,mixes=r.done.map(a=>[...a]);
   if(pair.stillLinked()){
    const send=pair.submit(sendingDay,mixes);
    transmitting=send;
    send.catch(()=>{}).finally(()=>{if(transmitting===send)transmitting=null;});
   }
  }
  wakePair();
 }
 function switchMode(value){if(mode!==value){mode=value;undo=[];draw();wakePair();}}
 function swatches(result,title){
  const tiles=result.tiles.map(tile=>{
   const cell=node('div',null,'pigment-result-tile');cell.setAttribute('aria-label',tile.name+' · Target '+tile.goal+' · Mix '+tile.mine+' · '+tile.score+' out of 100');
   function half(text,hex){const n=node('span',text,'pigment-result-swatch');n.style.backgroundColor=hex;return n;}
   cell.append(add(node('div',null,'pigment-split'),half('Target',tile.goal),half('Mix',tile.mine)),node('strong',String(tile.score)),node('small',tile.name));return cell;
  });
  return add(node('section',null,'pigment-scorecard'),
   add(node('div',null,'pigment-result-title'),Object.assign(node('h4',title),{tabIndex:-1}),add(node('div',null,'pigment-total'),node('strong',String(result.total)),node('span',' / 300'))),
   add(node('div',null,'pigment-result-grid'),...tiles));
 }
 function draw(poured=-1){
  const draft=current(),idx=draft.done.length,done=idx===3,b=mode==='practice'?practice:null,blend=blendColor(draft.draft);
  dailyTab.setAttribute('aria-pressed',String(mode==='daily'));
  practiceTab.setAttribute('aria-pressed',String(mode==='practice'));
  shop.hidden=done;results.hidden=!done;next.hidden=!done||mode!=='practice';
  comparison.hidden=mode!=='daily'||!done;target.hidden=done;
  if(done){tin.stop();results.replaceChildren(swatches(mode==='daily'&&sharedMine||pigmentResult(day,draft.done,b),'Your score'));}
  else{
   const goal=pigmentPalette(day,b)[idx];
   const title=add(node('div',null,'pigment-target-label'),
    node('span','TARGET COLOR','pigment-kicker'),
    node('strong',goal.name));
   title.tabIndex=-1;
   target.style.background=goal.hex;
   const l=goal.linear[0]*.2126+goal.linear[1]*.7152+goal.linear[2]*.0722;
   target.dataset.light=String(l>=.179);
   target.replaceChildren(title,node('span',(idx+1)+' OF 3','pigment-kicker'));
   const recipe=draft.draft;
   tin.render(recipe,poured);
   paintButtons.forEach(({tile,n},i)=>{
    n.textContent=String(recipe[i]);tile.disabled=sum(recipe)>=maxDrops;
    tile.setAttribute('aria-label',`Add ${pigments[i].name.toLowerCase()} paint, ${recipe[i]} drops`);
   });
   lock.disabled=mix.disabled=reset.disabled=!blend;
   undoBtn.disabled=!undo.length;
  }
  const intro=mode==='practice'?'Practice is private. Try as many palettes as you like.':
    pair?'Your daily score shares automatically with your linked partner. You’ll see each other’s results after you both finish.':
    'A new palette each day. Link a partner to compare future scores.';
  if(notice.textContent!==intro)notice.textContent=intro;
 }
 function showComparison(text,other=null,mine=null){
  const mark=JSON.stringify([text,other,mine?.total]);if(renderedComparison===mark)return;
  renderedComparison=mark;sharedMine=mine;if(mine&&mode==='daily')results.replaceChildren(swatches(mine,'Your score'));
  comparison.replaceChildren(text&&node('p',text,'pigment-pair-status')||node('span'),...(other?[swatches(other,'Partner score')]:[]));
 }
 async function checkPair(){
  const turn=epoch,fresh=()=>turn===epoch&&active&&mode==='daily';
  try{
   if(!pair.stillLinked()){if(fresh())showComparison('This partner link has changed.');sync?.stop();sync=null;return;}
   let state=transmitting?await transmitting:await pair.read();
   if(!fresh())return;
   if(state.day!==day){showComparison('A new daily palette is ready. Reopen the game to play.');sync?.stop();sync=null;return;}
   if(!state.submitted&&daily.autoScope===pair.scope){state=await pair.submit(day,daily.done);if(!fresh())return;}
   if(state.day===day&&state.ready){showComparison(state.mine?'Both scores are in.':'Partner score is ready.',state.theirs,state.mine);sync?.stop();sync=null;}
   else if(state.submitted)showComparison('Score synced. Waiting for your partner to finish.');
   else showComparison('Scores from before this link stay on this device.');
  }catch(error){
   if(fresh())showComparison(error.code==='expired'?'Your partner link is no longer active.':error.code==='day-changed'?'A new palette is ready. Reopen the game to play.':'Could not sync yet. Loom will retry while this screen is open.');
   if(error.code==='expired'||error.code==='day-changed'){sync?.stop();sync=null;return;}
   throw error;
  }
 }
 function wakePair(){
  if(!active||mode!=='daily'||daily.done.length!==3||!pair){sync?.stop();sync=null;return;}
  if(!sync)sync=startPartnerForegroundSync(checkPair,{canRun:()=>root.isConnected});
 }
 function start(){
  active=true;
  const today=pigmentDay();if(today!==day){day=today;sharedMine=null;renderedComparison='';comparison.replaceChildren();daily=readPigmentDraft(savePigments?draftStorage:null,day);trial={done:[],draft:emptyMix()};undo=[];practice=0;}
  draw();wakePair();
 }
 function stop(){active=false;epoch++;sync?.stop();sync=null;tin.stop();}
 draw();
 return {root,start,stop};
}
