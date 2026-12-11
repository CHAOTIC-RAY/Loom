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
   ['Steady','A soft smile and an easy sway.'],['Happy','Bright eyes and a little bounce.'],
   ['Tender','A gentler, quieter expression.'],['Low energy','Sleepy eyes and slower movement.'],
  ];
  let expressionIndex=0,paused=false,timer=0,disposeMascot=()=>{};
  let look=bloomExamples[bloomIndex],position=bloomIndex,frame=0,drag=null,turn=0,spinning=false;
  let captionOffset=0,captionAlpha=1;
  const wrap=n=>((n%bloomExamples.length)+bloomExamples.length)%bloomExamples.length;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const still=()=>reduced.matches||document.documentElement.dataset.reduced==='true';
  const img=Object.assign(node('img'),{alt:'',width:220,height:220});
  const canvas=Object.assign(node('canvas'),{width:320,height:320,hidden:true});
  const art=add(node('div',null,'loom-welcome-visual loom-welcome-bloom-art'),canvas,img);
  art.setAttribute('aria-hidden','true');

  const ring=node('span',null,'loom-welcome-orbit-ring');ring.setAttribute('aria-hidden','true');
  const dolls=bloomExamples.map(flower=>Object.assign(node('img',null,'loom-orbit-portrait'),{
   src:flower.src,alt:'',width:170,height:170,draggable:false,
  }));
  const view=add(node('div',null,'loom-welcome-orbit-view'),ring,...dolls,art);
  view.setAttribute('aria-hidden','true');
  const prev=button('‹',()=>spin(-1),'quiet loom-orbit-arrow loom-orbit-prev');
  const next=button('›',()=>spin(1),'quiet loom-orbit-arrow loom-orbit-next');
  prev.setAttribute('aria-label','Previous flower');next.setAttribute('aria-label','Next flower');
  const orbit=add(node('div',null,'loom-welcome-orbit'),view,prev,next);
  orbit.setAttribute('role','group');orbit.setAttribute('aria-label','Flower carousel');
  const dots=bloomExamples.map(()=>node('i'));
  const count=add(node('p',null,'loom-orbit-count'),...dots);count.setAttribute('aria-hidden','true');
  const label=node('strong'),description=node('span'),phaseCaption=node('p',null,'loom-orbit-phase');
  const caption=add(node('div',null,'loom-orbit-caption'),phaseCaption,add(node('p',null,'loom-welcome-bloom-description'),label,description));
  const selection=node('span',null,'loom-orbit-sr');selection.setAttribute('aria-live','polite');
  const moodAction=button('Next mood',()=>{advance();schedule()},'quiet loom-welcome-mood-next');
  const pauseAction=button('Pause moods',()=>{paused=!paused;renderPlayback();schedule()},'quiet loom-welcome-mood-pause');
  const actions=add(node('div',null,'loom-welcome-mood-actions'),moodAction,pauseAction);
  const phasePicker=node('div',null,'loom-welcome-phase-picker');
  phasePicker.setAttribute('role','group');phasePicker.setAttribute('aria-label','Example cycle appearances');
  for(const [key,name] of accents)phasePicker.append(button(name,()=>{
   const selected=accent===key?'':key;
   const phase=bloomExamples.findIndex(flower=>flower.form===cycleMascotLook(selected)?.form);
   const jump=phase<0?0:((phase-wrap(turn)+6)%4)-2;
   spin(jump,selected);
  },'loom-welcome-phase-choice'));

  function renderPlayback(){
   pauseAction.hidden=still();
   pauseAction.textContent=paused?'Play moods':'Pause moods';
  }
  function schedule(){
   clearTimeout(timer);
   if(!paused&&!pauseAction.hidden&&!document.hidden&&art.isConnected&&!spinning&&!drag){
    timer=setTimeout(()=>{advance();schedule()},3200);
   }
  }
  function updateCaption(offset=0,alpha=1){
   captionOffset=offset;captionAlpha=alpha;
   caption.style.transform='translateX('+offset+'px)';
   caption.style.opacity=String(alpha);
  }
  function paint(value,rotating=false){
   position=value;
   const width=view.clientWidth||280;
   dolls.forEach((doll,i)=>{
    const a=(i-value)*Math.PI/2,front=Math.cos(a),side=Math.sin(a);
    const x=side*width*.34,y=-36*(1-front)-side*6;
    const size=.25+.75*Math.pow((front+1)/2,.92);
    doll.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+size+') rotate('+(side*6)+'deg)';
    doll.style.zIndex=String(10+Math.round(front*5));
    doll.style.opacity=!rotating&&i===bloomIndex?'0':String(Math.pow((front+1)/2,.58));
   });
   orbit.dataset.turning=String(rotating);
  }
  function advance(){expressionIndex=(expressionIndex+1)%examples.length;refresh();}
  function refresh(){
   look=bloomExamples[bloomIndex];
   const [mood,note]=examples[expressionIndex];
   art.dataset.form=look.form;art.dataset.mood=mood;
   if(accent)art.dataset.phase=accent;else delete art.dataset.phase;
   if(img.src!==look.src)img.src=look.src;
   label.textContent=look.form+' · '+mood;
   description.textContent=note;
   const phaseKey=accents.find(([key])=>cycleMascotLook(key)?.form===look.form)?.[0];
   phaseCaption.textContent={period:'During your period',follicular:'Before estimated ovulation',
    ovulation:'Around estimated ovulation',luteal:'After estimated ovulation'}[phaseKey]||'';
   if(selection.textContent!==look.form+' selected')selection.textContent=look.form+' selected';
   dots.forEach((dot,i)=>{dot.dataset.active=String(i===bloomIndex)});
   [...phasePicker.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(accents[i][0]===accent)));
   art.dispatchEvent(new Event('loom:mascot-update'));
  }
  function settle(target,phase,direction){
   cancelAnimationFrame(frame);clearTimeout(timer);
   const from=position,change=wrap(target)!==bloomIndex;
   const fromOffset=captionOffset,fromAlpha=captionAlpha;
   spinning=true;
   const finish=()=>{
    turn=wrap(target);bloomIndex=turn;accent=phase;spinning=false;
    if(change)expressionIndex=0;
    refresh();paint(turn);updateCaption();schedule();
   };
   if(still()||Math.abs(from-target)<.002){finish();return;}
   paint(from,true);
   const started=performance.now();
   let swapped=false;
   const dial=now=>{
    const t=Math.min(1,(now-started)/330),eased=1-Math.pow(1-t,3);
    paint(from+(target-from)*eased,true);
    if(change&&t>=.5&&!swapped){
     swapped=true;bloomIndex=wrap(target);accent=phase;expressionIndex=0;refresh();
    }
    if(change&&t<.5){
     const progress=t*2;
     updateCaption(fromOffset+(-direction*46-fromOffset)*progress,fromAlpha*(1-progress));
    }else if(change)updateCaption(direction*46*(1-(t-.5)*2),(t-.5)*2);
    else updateCaption(fromOffset*(1-eased),fromAlpha+(1-fromAlpha)*eased);
    if(t<1)frame=requestAnimationFrame(dial);else finish();
   };
   frame=requestAnimationFrame(dial);
  }
  function spin(delta,phase=''){
   if(drag||spinning)return;
   settle(turn+delta,phase,Math.sign(delta));
  }
  orbit.addEventListener('keydown',event=>{
   if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
    event.preventDefault();spin(event.key==='ArrowLeft'?-1:1);
   }
  });
  view.addEventListener('pointerdown',event=>{
   if(spinning||drag||!event.isPrimary||event.button!==0)return;
   drag={id:event.pointerId,x:event.clientX,y:event.clientY,dx:0,active:false};clearTimeout(timer);
  });
  window.addEventListener('pointermove',move,{passive:true});
  window.addEventListener('pointerup',end);
  window.addEventListener('pointercancel',end);
  function move(event){
   if(!drag||event.pointerId!==drag.id)return;
   const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
   if(!drag.active&&Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){
    drag=null;schedule();return;
   }
   if(Math.abs(dx)>7)drag.active=true;
   if(!drag.active)return;
   drag.dx=dx;
   if(!still()){
    const fraction=Math.max(-1,Math.min(1,dx/Math.max(130,view.clientWidth*.65)));
    paint(turn-fraction,true);updateCaption(fraction*68,1-Math.abs(fraction)*.78);
   }
  }
  function end(event){
   if(!drag||event.pointerId!==drag.id)return;
   const step=event.type==='pointerup'&&drag.active&&Math.abs(drag.dx)>Math.max(32,view.clientWidth*.14)?-Math.sign(drag.dx):0;
   drag=null;settle(turn+step,step?'':accent,step);
  }
  refresh();
  const intro=add(node('div',null,'loom-welcome-copy loom-welcome-bloom-intro'),node('p',stop.label,'eyebrow'),title);
  const words=add(node('div',null,'loom-welcome-copy'),caption,selection,actions,
   add(node('div',null,'loom-welcome-cycle-sample'),phasePicker,
    node('p','Swipe to turn. Cycle looks follow your dates, not your mood.','muted')));
  const slide=add(node('div',null,'loom-welcome-slide loom-welcome-bloom-slide'),intro,
   add(node('div',null,'loom-orbit-panel'),orbit,count),words);

  const syncMotion=()=>{renderPlayback();art.dispatchEvent(new Event('loom:mascot-update'));schedule()};
  const detach=new MutationObserver(()=>{if(!shell.isConnected)disposeBloom?.()});
  const resize=new ResizeObserver(()=>paint(position,spinning||!!drag?.active));
  disposeBloom=()=>{
   clearTimeout(timer);cancelAnimationFrame(frame);disposeMascot();detach.disconnect();resize.disconnect();
   window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);
   reduced.removeEventListener('change',syncMotion);document.removeEventListener('visibilitychange',syncMotion);
   disposeBloom=null;
  };
  queueMicrotask(()=>{
   if(!art.isConnected)return;
   paint(bloomIndex);turn=bloomIndex;
   disposeMascot=mountMascot(art,()=>examples[expressionIndex][0],()=>paused||still(),
    {compact:true,stillExpression:true,getSkin:()=>look.skin});
   detach.observe(main,{childList:true});resize.observe(view);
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
