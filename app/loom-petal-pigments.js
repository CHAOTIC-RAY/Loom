import {blendColor,emptyMix,maxDrops,pigments,pigmentDay,pigmentPalette,pigmentResult,pigmentSaveKey,readPigmentDraft} from './loom-petal-pigments-model.js';
import {startPartnerForegroundSync} from './loom-partner-sync.js';

const sum=xs=>xs.reduce((a,b)=>a+b,0);
let nextArtId=0;
export function mountPetalPigments({node,add,button,primary,storage,onPlay,pigmentPair:pair,savePigments=true}){
 const root=node('section',null,'petal-pigments quiet-games-play');
 const header=node('div',null,'pigment-menu'),target=node('div',null,'pigment-target'),shop=node('div',null,'pigment-shop');
 const paint=node('div',null,'pigment-dish'),palette=node('div',null,'pigment-buttons'),actions=node('div',null,'pigment-actions');
 const results=node('div',null,'pigment-results'),notice=node('p',null,'pigment-notice'),comparison=node('div',null,'pigment-comparison');
 notice.setAttribute('role','status');comparison.setAttribute('aria-live','polite');
 const draftStorage=pair?.role==='partner'&&storage?{getItem:key=>storage.getItem(key+':'+pair.scope),setItem:(key,value)=>storage.setItem(key+':'+pair.scope,value)}:storage;
 let day=pigmentDay(),daily=readPigmentDraft(savePigments?draftStorage:null,day),trial={done:[],draft:emptyMix()},practice=0,mode='daily';
 let undo=[],sync=null,active=false,epoch=0,fx=null,fxTimer,recorded=false,transmitting=null,renderedComparison='',sharedMine=null;
 const dailyTab=button('Daily',()=>switchMode('daily'),'quiet');
 const practiceTab=button('Practice',()=>switchMode('practice'),'quiet');
 header.append(add(node('div',null,'pigment-tabs'),dailyTab,practiceTab),node('span','NO TIMER','pigment-kicker'));
 const id='pigment-'+(++nextArtId);
 paint.innerHTML=`<svg viewBox="0 0 320 182" aria-hidden="true" focusable="false">
  <defs>
   <linearGradient id="${id}-rim" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#fffaf3"/><stop offset=".54" stop-color="#efdfd5"/><stop offset="1" stop-color="#c4a799"/></linearGradient>
   <linearGradient id="${id}-well" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#bba095"/><stop offset=".47" stop-color="#dfc5bd"/><stop offset="1" stop-color="#f9e9dd"/></linearGradient>
   <radialGradient id="${id}-shine" cx=".4" cy=".24" r=".72"><stop stop-color="#fffaf5" stop-opacity=".63"/><stop offset="1" stop-color="#fffaf5" stop-opacity="0"/></radialGradient>
   <clipPath id="${id}-clip"><ellipse cx="160" cy="115" rx="99" ry="36"/></clipPath>
  </defs>
  <ellipse cx="160" cy="157" rx="121" ry="16" fill="#552c43" opacity=".13"/>
  <path d="M37 99c4 33 17 51 40 56 49 18 119 18 169 0 23-8 34-25 37-56Z" fill="url(#${id}-rim)" stroke="#a98579" stroke-opacity=".5"/>
  <ellipse cx="160" cy="100" rx="123" ry="53" fill="url(#${id}-rim)" stroke="#fffaf3" stroke-width="2"/>
  <ellipse cx="160" cy="101" rx="113" ry="44" fill="url(#${id}-well)" stroke="#a78379" stroke-opacity=".58"/>
  <g clip-path="url(#${id}-clip)"><ellipse class="pigment-pool" cx="160" cy="115" rx="99" ry="36"/>
   <g class="pigment-swirl"></g><ellipse class="pigment-shine" cx="154" cy="110" rx="96" ry="31" fill="url(#${id}-shine)"/>
  </g>
  <path d="M66 134c37 17 112 23 172 1" fill="none" stroke="#fffaf3" stroke-opacity=".68" stroke-width="2.3" stroke-linecap="round"/>
  <g class="pigment-drop"></g></svg>`;
 const svg=paint.firstChild,pool=svg.querySelector('.pigment-pool'),swirl=svg.querySelector('.pigment-swirl'),drop=svg.querySelector('.pigment-drop');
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
 shop.append(paint,palette,actions);
 root.append(header,target,shop,results,next,notice,comparison);
 const current=()=>mode==='daily'?daily:trial;
 const canSave=()=>mode==='daily'&&savePigments;
 function save(){if(canSave())try{draftStorage.setItem(pigmentSaveKey,JSON.stringify(daily));}catch{}}
 function setDraft(draft){current().draft=draft;save();}
 function addDrop(i){
  const r=current(),a=r.draft;
  delete swirl.dataset.mixed;
  if(sum(a)>=maxDrops||r.done.length===3)return;
  undo.push([...a]);const b=[...a];b[i]++;setDraft(b);draw();pour(i);
 }
 function motion(){return !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.reduced!=='true';}
 function pour(i){
  if(!motion())return;
  const bead=document.createElementNS('http://www.w3.org/2000/svg','circle');
  bead.setAttribute('cx',String(123+i*18));bead.setAttribute('cy','30');bead.setAttribute('r','4.8');bead.setAttribute('fill',pigments[i].hex);
  drop.replaceChildren(bead);
  bead.animate([{transform:'translateY(0)',opacity:0},{opacity:1,offset:.18},{transform:'translateY(73px)',opacity:.95},{transform:'translateY(79px) scaleY(.4)',opacity:0}],{duration:390,easing:'cubic-bezier(.5,.07,.74,.5)'}).onfinish=()=>bead.remove();
 }
 function animateMix(){
  const b=current().draft;if(!sum(b)||!motion())return;
  fx?.cancel();clearTimeout(fxTimer);
  swirl.dataset.visible='true';
  fx=swirl.animate([{transform:'rotate(0deg) scale(.92)',opacity:.7},{transform:'rotate(185deg) scale(1)',opacity:.55,offset:.57},{transform:'rotate(328deg) scale(1.08)',opacity:0}],{duration:930,easing:'cubic-bezier(.27,.56,.36,1)'});
  fxTimer=setTimeout(()=>{delete swirl.dataset.visible;swirl.dataset.mixed='true';},930);
 }
 function score(){
  const r=current();
  if(r.done.length>=3||!sum(r.draft))return;
  if(mode==='daily'&&pigmentDay()!==day){start();return;}
  r.done.push([...r.draft]);r.draft=emptyMix();undo=[];
  if(mode==='daily'&&r.done.length===3&&pair)r.autoScope=pair.scope;
  if(!recorded){recorded=true;onPlay?.();}
  delete swirl.dataset.mixed;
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
 function draw(){
  const draft=current(),idx=draft.done.length,done=idx===3,b=mode==='practice'?practice:null,blend=blendColor(draft.draft);
  dailyTab.setAttribute('aria-pressed',String(mode==='daily'));
  practiceTab.setAttribute('aria-pressed',String(mode==='practice'));
  shop.hidden=done;results.hidden=!done;next.hidden=!done||mode!=='practice';
  comparison.hidden=mode!=='daily'||!done;target.hidden=done;
  if(done)results.replaceChildren(swatches(mode==='daily'&&sharedMine||pigmentResult(day,draft.done,b),'Your score'));
  else{
   const goal=pigmentPalette(day,b)[idx];
   const title=add(node('div',null,'pigment-target-label'),node('strong',goal.name),node('span','COLOR '+(idx+1)+' OF 3','pigment-kicker'));
   title.tabIndex=-1;
   const chips=node('div',null,'pigment-duo');
   for(const [label,hex] of [['Target',goal.hex],['Your mix',blend?.hex]]){
    const piece=node('div',null,'pigment-preview');
    const swatch=node('span',null,'pigment-preview-color');
    if(hex)swatch.style.background=hex;
    piece.append(swatch,node('small',label));chips.append(piece);
   }
   target.replaceChildren(title,chips);
   pool.setAttribute('fill',blend?.hex||'#f4e3d9');
   svg.dataset.loaded=String(Boolean(blend));
   const recipe=draft.draft;
   swirl.replaceChildren(...recipe.flatMap((count,i)=>{
    if(!count)return [];
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',`M${95+9*i} ${122-i*2} C ${96+7*i} ${79+i*7} ${222-4*i} ${99-i*3} ${213-5*i} ${127+i*2} S ${142+5*i} ${145-3*i} ${142+3*i} ${116-i*2}`);
    path.setAttribute('fill','none');path.setAttribute('stroke',pigments[i].hex);path.setAttribute('stroke-linecap','round');
    path.setAttribute('stroke-width',String(4+count/sum(recipe)*22));return [path];
   }));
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
 function stop(){active=false;epoch++;sync?.stop();sync=null;fx?.cancel();clearTimeout(fxTimer);delete swirl.dataset.visible;drop.replaceChildren();}
 draw();
 return {root,start,stop};
}
