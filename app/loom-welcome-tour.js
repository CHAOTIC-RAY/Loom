import { floralIcon } from './floral-icons.js';
import { cycleMascotLook, mountMascot, resolveMascotAppearance } from './mascot.js';
import { normalizeMemory } from './model.js';

const stops = [
 {
  title:'Welcome to Loom', label:'TODAY', asset:'today-wave', color:'rose',
  body:'Tap Loom to log your day. Check in to grow your Petal Streak.',
  examples:[['mood','Check-ins'],['dates','Period dates'],['pill','Pill tracking']],
 },
 {
  title:'See what changes over time', label:'INSIGHTS', asset:'insights-calendar', color:'sage',
  body:'See your cycle and check-ins in one calendar.',
  examples:[['dates','Calendar'],['patterns','Patterns']],detail:'cycle',
 },
 {
  title:'Find support at your pace', label:'GUIDES & JOURNAL', asset:'guides-book', color:'lav',
  body:'Find a guide, ask Loom, or write in your private journal.',
  examples:[['guides','Browse guides'],['journal','Private journal'],['today','Ask Loom']],
 },
 {
  title:'Make space for yourself',label:'TOOLS & PRIVACY',asset:'check-in-bubble',color:'rose',
  body:'Breathe, mix sleep sounds, or play a quiet game.',
  examples:[['today','Meditation'],['night','Sleep timer'],['games','Quiet games']],detail:'privacy',
 },
 { title:'One Loom, many blooms', label:'MEET YOUR COMPANION', color:'rose', blooms:true },
];

// Example values only: the tour never reads or changes a person's records.
const bloomExamples = [
 {mood:'Happy'}, {mood:'Steady'}, {mood:'Tender'}, {energy:'Low'},
].map(entry=>resolveMascotAppearance({entries:{example:entry}},'example'));
const accents = [
 ['period','Period'],
 ['follicular','Before ovulation'],
 ['ovulation','Around ovulation'],
 ['luteal','After ovulation'],
];

export function launchWelcomeTour({main,node,add,button,primary,onFinish,onExit,firstName='',startAtName=false,finishLabel=onExit?'Done':'Continue to setup'}) {
 let step=startAtName?stops.length:0, nameBack=startAtName?null:0, finishing=false, bloomIndex=0, accent='';
 let disposeBloom=null;
 let nameDraft=normalizeMemory({name:firstName}).name;
 const shell=node('section',null,'loom-welcome-tour');
 shell.setAttribute('aria-labelledby','loom-welcome-title');
 main.append(shell);
 function exit(){
  if(!finishing)onExit?.();
 }
 shell.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&onExit&&!finishing){event.preventDefault();exit();}
 });
 function toName(){
  if(finishing)return;
  nameBack=step;
  step=stops.length;render();
 }
 function setBusy(busy){
  finishing=busy;
  shell.setAttribute('aria-busy',String(busy));
  for(const control of shell.querySelectorAll('button,input'))control.disabled=busy;
 }
 async function finish(input,warning){
  if(finishing)return;
  nameDraft=input.value;
  const name=normalizeMemory({name:nameDraft}).name;
  if(!name){
   warning.textContent='Enter your first name to continue.';
   input.setAttribute('aria-invalid','true');input.focus();return;
  }
  warning.textContent='';setBusy(true);
  try{
   if(await onFinish({firstName:name})!==false)return;
  }catch{/* Keep the entered name available for another try. */}
  if(shell.isConnected){
   setBusy(false);
   warning.textContent='Could not save your name. Please try again.';
   input.focus();
  }
 }
 function back() {
  if(finishing)return;
  if(step===stops.length){
   if(nameBack===null&&onExit){exit();return;}
   step=nameBack??0;render();return;
  }
  if(step===0){if(onExit)exit();else toName();return;}
  step--;render();
 }
 function nameScene(title){
  const hint=Object.assign(node('p','I’ll use your first name to greet you. You can change it anytime in Settings.','loom-welcome-body'),{id:'loom-welcome-name-hint'});
  const warning=Object.assign(node('p','','error'),{id:'loom-welcome-name-error'});warning.setAttribute('role','alert');
  const input=Object.assign(node('input'),{id:'loom-welcome-first-name',name:'first-name',type:'text',autocomplete:'given-name',
   placeholder:'First name',maxLength:28,required:true,dir:'auto',value:nameDraft});
  input.setAttribute('autocapitalize','words');
  input.setAttribute('enterkeyhint','done');
  input.setAttribute('aria-labelledby',title.id);
  input.setAttribute('aria-describedby',hint.id+' '+warning.id);
  input.addEventListener('input',()=>{nameDraft=input.value;warning.textContent='';input.removeAttribute('aria-invalid');});
  input.addEventListener('keydown',event=>{
   if(event.key==='Enter'&&!event.isComposing){event.preventDefault();void finish(input,warning);}
  });
  const art=add(node('div',null,'loom-welcome-visual'),Object.assign(node('img'),{src:'./assets/setup-actions/today-wave.webp',alt:'',width:220,height:220}));
  art.setAttribute('aria-hidden','true');
  const words=add(node('div',null,'loom-welcome-copy'),title,hint);
  const slide=add(node('div',null,'loom-welcome-slide loom-welcome-name-slide'),art,words);
  const field=add(node('div',null,'loom-welcome-name-field'),input,warning);
  const actions=add(node('div',null,'loom-welcome-actions loom-setup-nav'),nameBack!==null&&button('Back',back,'quiet loom-setup-back'),
   onExit&&button('Exit walkthrough',exit,'quiet loom-welcome-skip loom-setup-skip'),
   primary(finishLabel,()=>void finish(input,warning)));
  const controls=add(node('footer',null,'loom-setup-dock loom-welcome-dock'),field,actions);
  return {slide,controls};
 }
 function bloomScene(title,stop){
  const examples=[
   ['Steady','A soft smile and an easy sway.'],
   ['Happy','Bright eyes and a little bounce.'],
   ['Tender','A gentler, quieter expression.'],
   ['Low energy','Sleepy eyes and slower movement.'],
  ];
  let expressionIndex=0,paused=false,timer=0,look=bloomExamples[bloomIndex],disposeMascot=()=>{};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const img=Object.assign(node('img'),{alt:'',width:220,height:220});
  const canvas=Object.assign(node('canvas'),{width:320,height:320,hidden:true});
  const art=add(node('div',null,'loom-welcome-visual loom-welcome-bloom-art'),canvas,img);
  art.setAttribute('aria-hidden','true');
  const picker=node('div',null,'loom-welcome-bloom-picker');
  picker.setAttribute('role','group');picker.setAttribute('aria-label','Choose a flower');
  for(const [index,flower] of bloomExamples.entries()){
   picker.append(add(button('',()=>{bloomIndex=index;accent='';expressionIndex=0;refresh();schedule()},'loom-welcome-bloom-choice'),
    Object.assign(node('img'),{src:flower.src,alt:'',width:44,height:44}),node('span',flower.form)));
  }
  const ring=node('span',null,'loom-welcome-orbit-ring');ring.setAttribute('aria-hidden','true');
  const orbit=add(node('div',null,'loom-welcome-orbit'),ring,art,picker);
  const label=node('strong'),description=node('span');
  const narrator=add(node('p',null,'loom-welcome-bloom-description'),label,description);
  const moodAction=button('Next mood',()=>{advance();schedule()},'quiet loom-welcome-mood-next');
  const pauseAction=button('Pause moods',()=>{paused=!paused;renderPlayback();schedule()},'quiet loom-welcome-mood-pause');
  const actions=add(node('div',null,'loom-welcome-mood-actions'),moodAction,pauseAction);
  const phasePicker=node('div',null,'loom-welcome-phase-picker');
  phasePicker.setAttribute('role','group');phasePicker.setAttribute('aria-label','Example cycle appearances');
  for(const [key,name] of accents)phasePicker.append(button(name,()=>{
   accent=accent===key?'':key;expressionIndex=0;refresh();schedule()
  },'loom-welcome-phase-choice'));
  function renderPlayback(){
   pauseAction.hidden=reduced.matches||document.documentElement.dataset.reduced==='true';
   pauseAction.textContent=paused?'Play moods':'Pause moods';
  }
  function schedule(){
   clearTimeout(timer);
   if(!paused&&!pauseAction.hidden&&!document.hidden&&art.isConnected){
    timer=setTimeout(()=>{advance();schedule()},3200);
   }
  }
  function advance(){expressionIndex=(expressionIndex+1)%examples.length;refresh();}
  function refresh(){
   const cycleLook=cycleMascotLook(accent);
   look=cycleLook||bloomExamples[bloomIndex];
   const [mood,note]=examples[expressionIndex];
   art.dataset.form=look.form;art.dataset.mood=mood;
   if(accent)art.dataset.phase=accent;else delete art.dataset.phase;
   if(img.src!==look.src)img.src=look.src;
   label.textContent=look.form+' · '+mood;
   description.textContent=note;
   [...picker.children].forEach(el=>el.setAttribute('aria-pressed',String(el.textContent===look.form)));
   [...phasePicker.children].forEach((el,index)=>el.setAttribute('aria-pressed',String(accents[index][0]===accent)));
   art.dispatchEvent(new Event('loom:mascot-update'));
  }
  refresh();
  const words=add(node('div',null,'loom-welcome-copy'),node('p',stop.label,'eyebrow'),title,
   node('p','Tap a flower to see its moods.','loom-welcome-body'),narrator,actions,
   add(node('div',null,'loom-welcome-cycle-sample'),node('p','Cycle looks','eyebrow'),phasePicker,
    node('p','Cycle looks follow your dates, not your mood.','muted')));
  const slide=add(node('div',null,'loom-welcome-slide loom-welcome-bloom-slide'),orbit,words);
  const syncMotion=()=>{renderPlayback();art.dispatchEvent(new Event('loom:mascot-update'));schedule()};
  const detach=new MutationObserver(()=>{if(!shell.isConnected)disposeBloom?.()});
  disposeBloom=()=>{
   clearTimeout(timer);disposeMascot();detach.disconnect();
   reduced.removeEventListener('change',syncMotion);document.removeEventListener('visibilitychange',syncMotion);
   disposeBloom=null;
  };
  queueMicrotask(()=>{
   if(!art.isConnected)return;
   disposeMascot=mountMascot(art,()=>examples[expressionIndex][0],()=>paused||document.documentElement.dataset.reduced==='true',
    {compact:true,stillExpression:true,getSkin:()=>look.skin});
   detach.observe(main,{childList:true});
   reduced.addEventListener('change',syncMotion);document.addEventListener('visibilitychange',syncMotion);
   syncMotion();
  });
  return slide;
 }
 function explain(key){
  const details=node('details',null,'loom-welcome-detail');
  if(key==='cycle'){
   const body=add(node('div',null,'loom-welcome-detail-body'),
    add(node('p'),node('strong','Period days: '),node('span','Pink blocks mark logged period days. Your first period day is cycle day 1.')),
    add(node('p'),node('strong','Ovulation: '),node('span','Using your last 3 completed cycles, Loom estimates your next period and marks a circle about 14 days before it.')),
    node('p','No circle without enough consistent history. This is an estimate, not birth control.','muted'));
   return add(details,node('summary','How Loom estimates ovulation'),body);
  }
  if(key==='privacy'){
   const body=add(node('div',null,'loom-welcome-detail-body'),
    add(node('p'),node('strong','Partner sharing: '),node('span','Share cycle details and energy if you choose. Mood and journal entries stay private.')),
    add(node('p'),node('strong','Backups: '),node('span','Sign in with Google to make an encrypted backup.')),
    add(node('p'),node('strong','Your controls: '),node('span','Manage themes, reminders, Discreet Home, and AI follow-ups.')));
   return add(details,node('summary','Sharing, backups, and Settings'),body);
  }
  return null;
 }
 function render() {
  disposeBloom?.();
  const isName=step===stops.length;
  const stop=isName?{title:'What should Loom call you?',color:'rose'}:stops[step];
  shell.dataset.palette=stop.color;shell.dataset.welcomeStep=isName?'name':'tour';
  const dots=node('div',null,'loom-welcome-dots');
  dots.setAttribute('aria-hidden','true');
  for(let n=0;n<=stops.length;n++){
   const dot=node('i');
   dot.dataset.current=String(n===step);
   dots.append(dot);
  }
  const label=add(node('div',null,'loom-welcome-progress'),node('span',isName?'Final step':'Quick tour · '+(step+1)+' of '+(stops.length+1),'eyebrow'),dots);
  const skip=onExit?button('Exit walkthrough',exit,'quiet loom-welcome-skip loom-setup-skip'):!isName&&button('Skip tour',toName,'quiet loom-welcome-skip loom-setup-skip');
  const head=add(node('header',null,'loom-welcome-top'),label);
  const title=node('h1',stop.title);
  title.id='loom-welcome-title';title.tabIndex=-1;
  let slide;
  if(isName){
   const next=nameScene(title);
   shell.replaceChildren(head,next.slide,next.controls);
   window.scrollTo(0,0);title.focus({preventScroll:true});return;
  }
  if(stop.blooms)slide=bloomScene(title,stop);
  else {
   const art=add(node('div',null,'loom-welcome-visual'),Object.assign(node('img'),{src:'./assets/setup-actions/'+stop.asset+'.webp',alt:'',width:220,height:220}));
   art.setAttribute('aria-hidden','true');
   const examples=node('ul',null,'loom-welcome-examples');
   for(const [icon,text] of stop.examples)examples.append(add(node('li'),floralIcon(icon),node('span',text)));
   const words=add(node('div',null,'loom-welcome-copy'),node('p',stop.label,'eyebrow'),title,node('p',stop.body,'loom-welcome-body'),examples,stop.detail?explain(stop.detail):null);
   slide=add(node('div',null,'loom-welcome-slide'),art,words);
  }
  const actions=add(node('div',null,'loom-welcome-actions loom-setup-nav'),step>0&&button('Back',back,'quiet loom-setup-back'),skip,
   primary('Next',()=>{
    if(step===stops.length-1){toName();return;}
    step++;render();
   }));
  shell.replaceChildren(head,slide,add(node('footer',null,'loom-setup-dock loom-welcome-dock'),actions));
  window.scrollTo(0,0);
  title.focus({preventScroll:true});
 }
 render();
 return back;
}
