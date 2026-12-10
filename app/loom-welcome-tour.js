import { floralIcon } from './floral-icons.js';
import { resolveMascotAppearance } from './mascot.js';

const stops = [
 {
  title:'Welcome to Loom', label:'TODAY', asset:'peony', color:'rose',
  body:'Tap the flower on Today to check in. Log a feeling, a symptom, or period dates. A little at a time is enough.',
  examples:[['mood','Mood'],['symptoms','Symptoms'],['dates','Period dates']],
 },
 {
  title:'See what changes over time', label:'INSIGHTS', asset:'tulip', color:'sage',
  body:'Insights brings your calendar and check-ins together, so it’s easier to spot patterns in what you’ve logged.',
  examples:[['dates','Calendar'],['patterns','Patterns']],
 },
 {
  title:'Find support at your pace', label:'GUIDES & JOURNAL', asset:'cosmos', color:'lav',
  body:'Read source-linked guides or write a private journal entry. You can take it one small step at a time.',
  examples:[['guides','Browse guides'],['journal','Private journal']],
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

export function launchWelcomeTour({main,node,add,button,primary,onFinish}) {
 let step=0, finishing=false, bloomIndex=0, accent='';
 const shell=node('section',null,'loom-welcome-tour');
 shell.setAttribute('aria-labelledby','loom-welcome-title');
 main.append(shell);
 function finish() {
  if(finishing)return;
  finishing=true;
  shell.setAttribute('aria-busy','true');
  for(const control of shell.querySelectorAll('button'))control.disabled=true;
  void onFinish();
 }
 function back() {
  if(finishing)return;
  if(step===0){finish();return;}
  step--;render();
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
 function render() {
  const stop=stops[step];
  shell.dataset.palette=stop.color;
  const dots=node('div',null,'loom-welcome-dots');
  dots.setAttribute('aria-hidden','true');
  for(let n=0;n<stops.length;n++){
   const dot=node('i');
   dot.dataset.current=String(n===step);
   dots.append(dot);
  }
  const label=add(node('div',null,'loom-welcome-progress'),node('span','Quick tour · '+(step+1)+' of '+stops.length,'eyebrow'),dots);
  const skip=button('Skip tour',finish,'quiet loom-welcome-skip');
  const head=add(node('header',null,'loom-welcome-top'),label,skip);
  const title=node('h1',stop.title);
  title.id='loom-welcome-title';title.tabIndex=-1;
  let slide;
  if(stop.blooms)slide=bloomScene(title,stop);
  else {
   const art=add(node('div',null,'loom-welcome-visual'),Object.assign(node('img'),{src:'./assets/'+stop.asset+'.webp',alt:'',width:220,height:220}));
   art.setAttribute('aria-hidden','true');
   const examples=node('ul',null,'loom-welcome-examples');
   for(const [icon,text] of stop.examples)examples.append(add(node('li'),floralIcon(icon),node('span',text)));
   const words=add(node('div',null,'loom-welcome-copy'),node('p',stop.label,'eyebrow'),title,node('p',stop.body,'loom-welcome-body'),examples);
   slide=add(node('div',null,'loom-welcome-slide'),art,words);
  }
  const controls=add(node('footer',null,'loom-welcome-actions'),step>0&&button('Back',back,'quiet'),
   primary(step===stops.length-1?'Start setup':'Next',()=>{
    if(step===stops.length-1){finish();return;}
    step++;render();
   }));
  shell.replaceChildren(head,slide,controls);
  window.scrollTo(0,0);
  title.focus({preventScroll:true});
 }
 render();
 return back;
}
