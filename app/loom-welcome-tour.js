import { floralIcon } from './floral-icons.js';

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
  body:'Read source-linked guides or write a private journal entry. Next, a few questions help Loom show what matters to you. You can skip setup, too.',
  examples:[['guides','Browse guides'],['journal','Private journal']],
 },
];

export function launchWelcomeTour({main,node,add,button,primary,onFinish}) {
 let step=0, finishing=false;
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
  const art=add(node('div',null,'loom-welcome-visual'),Object.assign(node('img'),{src:'./assets/'+stop.asset+'.webp',alt:'',width:220,height:220}));
  art.setAttribute('aria-hidden','true');
  const examples=node('ul',null,'loom-welcome-examples');
  for(const [icon,label] of stop.examples)examples.append(add(node('li'),floralIcon(icon),node('span',label)));
  const title=node('h1',stop.title);
  title.id='loom-welcome-title';title.tabIndex=-1;
  const words=add(node('div',null,'loom-welcome-copy'),node('p',stop.label,'eyebrow'),title,node('p',stop.body,'loom-welcome-body'),examples);
  const slide=add(node('div',null,'loom-welcome-slide'),art,words);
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
