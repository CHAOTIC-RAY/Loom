import { floralIcon } from './floral-icons.js';
import { resolveMascotAppearance } from './mascot.js';
import { normalizeMemory } from './model.js';

const stops = [
 {
  title:'Welcome to Loom', label:'TODAY', asset:'peony', color:'rose',
  body:'Tap the flower on Today to check in. Log moods, energy, symptoms, or period dates. You can also track your pill schedule and build a Petal Streak by checking in.',
  examples:[['mood','Mood'],['symptoms','Symptoms'],['dates','Period dates']],
 },
 {
  title:'See what changes over time', label:'INSIGHTS', asset:'tulip', color:'sage',
  body:'Insights brings your calendar and check-ins together, so it’s easier to spot patterns in what you’ve logged.',
  examples:[['dates','Calendar'],['patterns','Patterns']],detail:'cycle',
 },
 {
  title:'Find support at your pace', label:'GUIDES & JOURNAL', asset:'cosmos', color:'lav',
  body:'Read and save guides, ask Loom where to start, or write a private journal entry on your own or with prompts.',
  examples:[['guides','Browse guides'],['journal','Private journal'],['today','Ask Loom']],
 },
 {
  title:'Make space for yourself',label:'TOOLS & PRIVACY',asset:'poppy',color:'rose',
  body:'Try petal breathing, mix sleep sounds, or unwind with a quiet game.',
  examples:[['today','Meditation'],['night','Sleep timer'],['games','Quiet games']],detail:'privacy',
 },
 { title:'One Loom, many blooms', label:'MEET YOUR COMPANION', color:'rose', blooms:true },
];

// Example values only: the tour never reads or changes a person's records.
const bloomExamples = [
 ['Happy', {mood:'Happy'}, 'The pink peony is also my everyday look.'],
 ['Steady', {mood:'Steady'}, 'Pick Steady in Mood and I’ll be a tulip.'],
 ['Tender', {mood:'Tender'}, 'Pick Tender in Mood and I’ll be a poppy.'],
 ['Low energy', {energy:'Low'}, 'Log Low in Energy or Low energy in Mood to see my sleepy cosmos.'],
].map(([label,entry,description])=>({label,description,...resolveMascotAppearance({entries:{example:entry}},'example')}));
const accents = [
 ['period','Period'],
 ['follicular','Before ovulation'],
 ['ovulation','Around ovulation'],
 ['luteal','After ovulation'],
];

export function launchWelcomeTour({main,node,add,button,primary,onFinish,onExit,firstName='',startAtName=false,finishLabel=onExit?'Done':'Continue to setup'}) {
 let step=startAtName?stops.length:0, nameBack=startAtName?null:0, finishing=false, bloomIndex=0, accent='';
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
  const art=add(node('div',null,'loom-welcome-visual'),Object.assign(node('img'),{src:'./assets/peony.webp',alt:'',width:220,height:220}));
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
  const img=Object.assign(node('img'),{alt:'',width:220,height:220});
  const art=add(node('div',null,'loom-welcome-visual loom-welcome-bloom-art'),img);
  art.setAttribute('aria-hidden','true');
  const label=node('strong');
  const description=node('span');
  const announcer=add(node('p',null,'loom-welcome-bloom-description'),label,description);
  announcer.setAttribute('aria-live','polite');announcer.setAttribute('aria-atomic','true');
  const picker=node('div',null,'loom-welcome-bloom-picker');
  picker.setAttribute('role','group');picker.setAttribute('aria-label','Example appearances');
  for(const [index,look] of bloomExamples.entries()){
   picker.append(add(button('',()=>{bloomIndex=index;refresh()},'loom-welcome-bloom-choice'),
    Object.assign(node('img'),{src:look.src,alt:'',width:36,height:36}),node('span',look.form)));
  }
  const phasePicker=node('div',null,'loom-welcome-phase-picker');
  phasePicker.setAttribute('role','group');phasePicker.setAttribute('aria-label','Example cycle accents');
  for(const [key,name] of accents)phasePicker.append(button(name,()=>{accent=accent===key?'':key;refresh()},'loom-welcome-phase-choice'));
  function refresh(){
   const look=bloomExamples[bloomIndex];
   art.dataset.form=look.form;
   if(accent)art.dataset.phase=accent;else delete art.dataset.phase;
   if(img.src!==look.src){
    img.src=look.src;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.reduced!=='true'){
     img.getAnimations?.().forEach(animation=>animation.cancel());
     img.animate?.([{opacity:.68,transform:'translateY(3px) scale(.97)'},{opacity:1,transform:'none'}],
      {duration:300,easing:'ease-out'});
    }
   }
   if(label.textContent!==look.label){label.textContent=look.label;description.textContent=look.description;}
   [...picker.children].forEach((el,index)=>el.setAttribute('aria-pressed',String(index===bloomIndex)));
   [...phasePicker.children].forEach((el,index)=>el.setAttribute('aria-pressed',String(accents[index][0]===accent)));
  }
  refresh();
  const words=add(node('div',null,'loom-welcome-copy'),node('p',stop.label,'eyebrow'),title,
   node('p','Try an appearance to see what changes when you check in.','loom-welcome-body'),picker,announcer,
   add(node('div',null,'loom-welcome-cycle-sample'),node('p','Cycle accents','eyebrow'),phasePicker,
    node('p','The glow can change with cycle tracking. It doesn’t tell Loom how you feel or confirm ovulation.','muted')));
  return add(node('div',null,'loom-welcome-slide loom-welcome-bloom-slide'),art,words);
 }
 function explain(key){
  const details=node('details',null,'loom-welcome-detail');
  if(key==='cycle'){
   const body=add(node('div',null,'loom-welcome-detail-body'),
    add(node('p'),node('strong','Period days: '),node('span','Pink blocks show the dates you log. The first day of your period is cycle day 1.')),
    add(node('p'),node('strong','Ovulation: '),node('span','Loom uses the middle length of your last 3 completed cycles to estimate your next period. It places a circle about 14 days before that.')),
    node('p','Without enough consistent history, Loom leaves the estimate blank. A circle does not confirm ovulation. Do not use it for birth control.','muted'));
   return add(details,node('summary','How Loom estimates ovulation'),body);
  }
  if(key==='privacy'){
   const body=add(node('div',null,'loom-welcome-detail-body'),
    add(node('p'),node('strong','Partner sharing: '),node('span','Choose whether to share cycle information and energy. Mood and journal entries are not shared with your partner.')),
    add(node('p'),node('strong','Backups: '),node('span','Google sign-in is optional. You can make an encrypted backup from Settings.')),
    add(node('p'),node('strong','Your controls: '),node('span','Change your theme, reminders, Discreet Home, and AI follow-up preferences in Settings.')));
   return add(details,node('summary','Sharing, backups, and Settings'),body);
  }
  return null;
 }
 function render() {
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
   const art=add(node('div',null,'loom-welcome-visual'),Object.assign(node('img'),{src:'./assets/'+stop.asset+'.webp',alt:'',width:220,height:220}));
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
