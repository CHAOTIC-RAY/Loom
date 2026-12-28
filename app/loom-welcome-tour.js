import { floralIcon } from './floral-icons.js';
import { mountMascot, resolveMascotAppearance, velvetBudSource } from './mascot.js';
import { normalizeMemory } from './model.js';
import {batterySettingsTitle,batterySettingsAction,batterySettingsBody,batterySettingsPath} from './loom-android-battery.js';

const coreStops = [
 {
  title:'Welcome to Loom', label:'TODAY', asset:'today-wave', color:'rose',
  body:'Let’s take a quick tour of Loom before you get started. You can skip any optional setup along the way.',
  examples:[['mood','Check-ins'],['dates','Period dates'],['pill','Pill tracking']],
 },
 {
  title:'Get to know your cycle', label:'INSIGHTS', asset:'insights-calendar', color:'sage',
  body:'See your period dates and past check-ins in one place.',
  examples:[['dates','Calendar'],['patterns','Patterns']],detail:'cycle',
 },
 {
  title:'Read, ask, or reflect', label:'GUIDES & JOURNAL', asset:'guides-book', color:'lav',
  body:'Explore a question with Pia or make space for your thoughts.',
  examples:[['guides','Health guides'],['journal','Private journal'],['today','Ask Pia']],
 },
 {
  title:'Take a little break',label:'TOOLS',asset:'check-in-bubble',color:'rose',
  body:'Try a breathing exercise, mix sounds for sleep, or unwind with a quiet game.',
  examples:[['today','Meditation'],['night','Sleep sounds'],['games','Quiet games']],detail:'privacy',
 },
 { title:'One Loom, many blooms', label:'MEET THE BLOOMS', color:'rose', blooms:true },
];

// Example values only: the tour never reads or changes a person's records.
const bloomExamples = [
 {mood:'Happy'}, {mood:'Steady'}, {mood:'Tender'}, {energy:'Low'},
].map(entry=>resolveMascotAppearance({entries:{example:entry}},'example'));
const cycleLabels={Poppy:"Menstruation",Tulip:"Follicular phase",Peony:"Estimated ovulation",Cosmos:"Luteal phase"};

export function launchWelcomeTour({main,node,add,button,primary,onFinish,onExit,onPartnerSetup,onReturningUser,onBackupSetup,onAiSetup,onNotificationsSetup,onBatterySetup,onOptionalSkip,firstName='',startAtName=false,finishLabel=onExit?'Done':'Continue to setup'}) {
 const setupStops=[
  {id:'backup',title:'Keep an encrypted backup',asset:'memory-notebook',color:'rose',action:'Set up Google backup',run:onBackupSetup,
   body:'Use Google to sign in, then create an encrypted backup or restore one you already made.',note:'Signing in does not upload anything. Loom encrypts your backup on this device before upload.'},
  {id:'ai',title:'Try AI follow-ups',asset:'follow-ups-bubbles',color:'lav',action:'Set up AI follow-ups',run:onAiSetup,
   body:'Loom works without AI. To add AI follow-ups, use an approved Google account or connect your own Gemini or OpenRouter key.',note:'Only a broad topic is sent for follow-ups. Your name, email, journal, messages and health logs are not sent.'},
  {id:'notifications',title:'Allow reminders',asset:'check-in-bubble',color:'sage',action:'Set up notifications',run:onNotificationsSetup,
   body:'Allow notifications now if you want to set discreet reminders later.',note:'This does not create a reminder or show journal details on your lock screen.'},
  {id:'battery',title:batterySettingsTitle,asset:'check-in-bubble',color:'lav',action:batterySettingsAction,run:onBatterySetup,
   body:batterySettingsBody,note:batterySettingsPath,nextLabel:'Continue'}
 ].filter(item=>typeof item.run==='function');
 const pairStop={title:'Use Loom together',color:'rose',partnerChoice:true};
 const stops=[coreStops[0],...(onPartnerSetup?[pairStop]:[]),...coreStops.slice(1,-1),...setupStops,coreStops.at(-1)];
 const optionalDone=new Set();
 let step=startAtName?stops.length:0, nameBack=startAtName?null:0, finishing=false, bloomIndex=0;
 let disposeBloom=null,nextBloom=null,prevBloom=null,disposePartner=null;
 let partnerPane=null;
 const seenBlooms=new Set();
 let nameDraft=normalizeMemory({name:firstName}).name;
 const shell=node('section',null,'loom-welcome-tour');
 shell.setAttribute('aria-labelledby','loom-welcome-title');
 main.append(shell);
 function exit(){
  if(!finishing){disposePartner?.();onExit?.()}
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
  if(nameDraft.trim()&&!name){
   warning.textContent='Try another name or leave this blank.';
   input.setAttribute('aria-invalid','true');input.focus();return;
  }
  warning.textContent='';setBusy(true);
  try{
   if(await onFinish({firstName:name})!==false)return;
  }catch{/* Keep the entered name available for another try. */}
  if(shell.isConnected){
   setBusy(false);
   warning.textContent='Your name was not saved. Try again.';
   input.focus();
  }
 }
 function back() {
  if(finishing)return;
  if(step===stops.length){
   if(nameBack===null&&onExit){exit();return;}
   step=nameBack??0;render();return;
  }
  if(step===0){if(onExit)exit();return;}
  if(stops[step]?.partnerChoice&&partnerPane){partnerPane=null;render();return;}
  if(stops[step]?.blooms&&prevBloom?.())return;
  step--;render();
 }
 function nameScene(title){
  const hint=Object.assign(node('p','Leave this blank or add a name for your greeting. You can change it in Settings.','loom-welcome-body'),{id:'loom-welcome-name-hint'});
  const warning=Object.assign(node('p','','error'),{id:'loom-welcome-name-error'});warning.setAttribute('role','alert');
  const input=Object.assign(node('input'),{id:'loom-welcome-first-name',name:'first-name',type:'text',autocomplete:'given-name',
   placeholder:'First name (optional)',maxLength:28,dir:'auto',value:nameDraft});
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
   primary(onPartnerSetup?.joining?.()?'Open Partner mode':finishLabel,()=>void finish(input,warning)));
  const controls=add(node('footer',null,'loom-setup-dock loom-welcome-dock'),field,actions);
  return {slide,controls};
 }

 function bloomScene(title,stop){
  const examples=[
   ['Steady','A small smile and a slow sway.'],['Happy','Bright eyes and a little bounce.'],
   ['Tender','A quieter look.'],['Low energy','Sleepy eyes and a slower sway.'],
  ];
  let expressionIndex=0,disposeMascot=()=>{};
  let look=bloomExamples[bloomIndex],position=bloomIndex,frame=0,drag=null,turn=bloomIndex,spinning=false;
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
  const orbit=add(node('div',null,'loom-welcome-orbit'),view);
  orbit.tabIndex=0;
  orbit.setAttribute('role','group');orbit.setAttribute('aria-label','Flower carousel. Swipe, use the arrow keys, or choose Next.');
  const dots=bloomExamples.map(()=>node('i'));
  const count=add(node('p',null,'loom-orbit-count'),...dots);count.setAttribute('aria-hidden','true');
  const label=node('strong'),description=node('span'),phaseCaption=node('p',null,'loom-orbit-phase');
  const caption=add(node('div',null,'loom-orbit-caption'),phaseCaption,add(node('p',null,'loom-welcome-bloom-description'),label,description));
  const selection=node('span',null,'loom-orbit-sr');selection.setAttribute('aria-live','polite');
  const moodChoices=node('div',null,'loom-orbit-moods');
  moodChoices.setAttribute('role','group');moodChoices.setAttribute('aria-label','Preview reactions to mood and energy');
  const moodButtons=examples.slice(1).map(([mood],offset)=>button(mood,()=>{
   if(drag||spinning)return;
   const id=offset+1;expressionIndex=expressionIndex===id?0:id;refresh();
  },'quiet loom-orbit-mood'));
  moodChoices.append(...moodButtons);
  seenBlooms.add(bloomIndex);
  nextBloom=()=>{
   if(drag||spinning)return true;
   for(let distance=1;distance<bloomExamples.length;distance++){
    if(!seenBlooms.has(wrap(turn+distance))){spin(distance);return true;}
   }
   return false;
  };
  prevBloom=()=>{
   if(drag||spinning)return true;
   if(turn===0)return false;
   spin(-1);return true;
  };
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
  function refresh(){
   look=bloomExamples[bloomIndex];
   const [mood,note]=examples[expressionIndex];
   art.dataset.form=look.form;art.dataset.mood=mood;
   if(img.src!==look.src)img.src=look.src;
   label.textContent=look.form+' · '+mood;
   description.textContent=note;
   phaseCaption.textContent=cycleLabels[look.form]||'';
   const selectedLabel=look.form+' selected. '+phaseCaption.textContent;
   if(selection.textContent!==selectedLabel)selection.textContent=selectedLabel;
   dots.forEach((dot,i)=>{dot.dataset.active=String(i===bloomIndex)});
   moodButtons.forEach((control,i)=>control.setAttribute('aria-pressed',String(i+1===expressionIndex)));
   art.dispatchEvent(new Event('loom:mascot-update'));
  }
  function settle(target,direction){
   cancelAnimationFrame(frame);
   const from=position,change=wrap(target)!==bloomIndex;
   const fromOffset=captionOffset,fromAlpha=captionAlpha;
   spinning=true;
   const finish=()=>{
    turn=wrap(target);bloomIndex=turn;spinning=false;seenBlooms.add(turn);
    if(change)expressionIndex=0;
    refresh();paint(turn);updateCaption();
   };
   if(still()||Math.abs(from-target)<.002){finish();return;}
   paint(from,true);
   const started=performance.now();
   let swapped=false;
   const dial=now=>{
    const t=Math.min(1,(now-started)/330),eased=1-Math.pow(1-t,3);
    paint(from+(target-from)*eased,true);
    if(change&&t>=.5&&!swapped){
     swapped=true;bloomIndex=wrap(target);expressionIndex=0;refresh();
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
  function spin(delta){
   if(drag||spinning)return;
   settle(turn+delta,Math.sign(delta));
  }
  orbit.addEventListener('keydown',event=>{
   if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
    event.preventDefault();spin(event.key==='ArrowLeft'?-1:1);
   }
  });
  view.addEventListener('pointerdown',event=>{
   if(spinning||drag||!event.isPrimary||event.button!==0)return;
   drag={id:event.pointerId,x:event.clientX,y:event.clientY,dx:0,active:false};
  });
  window.addEventListener('pointermove',move,{passive:true});
  window.addEventListener('pointerup',end);
  window.addEventListener('pointercancel',end);
  function move(event){
   if(!drag||event.pointerId!==drag.id)return;
   const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
   if(!drag.active&&Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){
    drag=null;return;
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
   drag=null;settle(turn+step,step);
  }
  refresh();
  const intro=add(node('div',null,'loom-welcome-copy loom-welcome-bloom-intro'),node('p',stop.label,'eyebrow'),title);
  const words=add(node('div',null,'loom-welcome-copy'),caption,selection,moodChoices,
   node('p','Swipe or tap Next to meet the blooms.','muted loom-orbit-hint'));
  const slide=add(node('div',null,'loom-welcome-slide loom-welcome-bloom-slide'),intro,
   add(node('div',null,'loom-orbit-panel'),orbit,count),words);

  const syncMotion=()=>art.dispatchEvent(new Event('loom:mascot-update'));
  const detach=new MutationObserver(()=>{if(!shell.isConnected)disposeBloom?.()});
  const resize=new ResizeObserver(()=>paint(position,spinning||!!drag?.active));
  disposeBloom=()=>{
   cancelAnimationFrame(frame);disposeMascot();detach.disconnect();resize.disconnect();
   window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);
   reduced.removeEventListener('change',syncMotion);document.removeEventListener('visibilitychange',syncMotion);
   disposeBloom=null;nextBloom=null;prevBloom=null;
  };
  queueMicrotask(()=>{
   if(!art.isConnected)return;
   paint(bloomIndex);turn=bloomIndex;
   disposeMascot=mountMascot(art,()=>examples[expressionIndex][0],still,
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
    add(node('p'),node('strong','Menstruation: '),node('span','Pink marks show your logged period days. The first day of your period is cycle day 1.')),
    add(node('p'),node('strong','Estimated ovulation: '),node('span','Dotted outlines show expected period days. A filled circle marks estimated ovulation. The first estimate uses a 28-day cycle, then adjusts with your logs.')),
    node('p','Do not use the estimate for birth control.','muted'));
   return add(details,node('summary','How Loom estimates ovulation'),body);
  }
  if(key==='privacy'){
   const body=add(node('div',null,'loom-welcome-detail-body'),
    add(node('p'),node('strong','Partner sharing: '),node('span','A linked partner can see the shared calendar and date plans. Sharing energy is optional. Only pages you explicitly share from the daily notepad go to your partner.')),
    add(node('p'),node('strong','Backups: '),node('span','Google handles sign-in. Loom encrypts your backup on this device before uploading it.')),
    add(node('p'),node('strong','AI follow-ups: '),node('span','If you opt in, Loom sends a broad topic. It does not send your name, email, messages, journal or health logs.')),
    add(node('p'),node('strong','Settings: '),node('span','Change the look of Loom or use Discreet Home to hide personal details on Today.')));
   return add(details,node('summary','Sharing, backups, and privacy'),body);
  }
  return null;
 }
 function partnerScene(title){
  const lead=add(node('div',null,'loom-welcome-copy loom-welcome-partner-lead'),node('p','PARTNER MODE','eyebrow'),title);
  if(partnerPane==='share'){
   title.textContent='Share your partner code';
   const view=onPartnerSetup.share();
   disposePartner=view.stop;
   return add(node('div',null,'loom-welcome-slide loom-welcome-partner-slide'),lead,view.root);
  }
  if(partnerPane==='join'){
   title.textContent='Continue as a partner';
   lead.append(node('p','Enter your partner’s code. After the tour you’ll meet Ember in Partner mode, without setting up cycle tracking.','loom-welcome-body'));
   return add(node('div',null,'loom-welcome-slide loom-welcome-partner-slide'),lead,onPartnerSetup.join(()=>{partnerPane=null;step++;render()}));
  }
  lead.append(node('p','Share a calendar, date plans and newly logged current moods. Your journal and past moods stay private.','loom-welcome-body'));
  const choices=node('div',null,'loom-welcome-partner-choices');
  for(const [id,brand,action,body,src] of [
   ['share','Pia','Share my code','Track your cycle and invite your partner.', './assets/peony.webp'],
   ['join','Ember','Continue as a partner','Enter their code to see the shared calendar.',velvetBudSource]
  ]){
   const choose=button('',()=>{partnerPane=id;render()},'loom-welcome-partner-option');
   choose.dataset.partnerPath=id;
   const art=Object.assign(node('img'),{src,alt:'',width:132,height:132,draggable:false});
   const text=add(node('span',null,'loom-welcome-partner-option-copy'),node('span',brand,'eyebrow'),node('strong',action),node('span',body,'muted'));
   choose.append(art,text,floralIcon('next'));choices.append(choose);
  }
  const details=add(node('details',null,'loom-welcome-detail'),node('summary','What’s shared?'),
   node('p','A linked partner can see cycle dates, estimated ovulation, sex logs and date plans. Logged energy is shared only if you turn it on. New listed moods logged today automatically share while linked. Past moods, custom mood text, journal entries and other private records are not shared.','muted'));
  const returning=onReturningUser&&add(node('div',null,'loom-welcome-returning'),
   node('p','Already use Loom?','muted'),
   button('Continue with Google',onReturningUser,'quiet loom-welcome-returning-button'));
  return add(node('div',null,'loom-welcome-slide loom-welcome-partner-slide'),lead,choices,returning,details);
 }
 function render() {
  disposePartner?.();disposePartner=null;
  disposeBloom?.();
  const isName=step===stops.length;
  const stop=isName?{title:'What should Loom call you?',color:'rose'}:stops[step];
  shell.dataset.palette=stop.color;shell.dataset.welcomeStep=isName?'name':stop.partnerChoice?'partner':'tour';
  const rail=Object.assign(node('progress'),{max:stops.length+1,value:step+1});
  rail.setAttribute('aria-label','Walkthrough progress');
  const label=add(node('div',null,'loom-profile-progress'),
   add(node('p',null,'loom-profile-progress-label'),node('span',isName?'Final step':'Step '+(step+1)+' of '+(stops.length+1)),stop.id&&node('span','Optional')),rail);
  const closeLabel='Exit walkthrough';
  const close=onExit&&button('',exit,'quiet loom-setup-close');
  if(close){close.setAttribute('aria-label',closeLabel);add(close,floralIcon('close'),node('span',closeLabel,'loom-setup-sr'));}
  const head=add(node('header',null,'loom-welcome-top loom-setup-header'),add(node('div',null,'loom-setup-header-content'),node('p','Quick tour','loom-setup-header-title'),label),close);
  const title=node('h1',stop.title);
  title.id='loom-welcome-title';title.tabIndex=-1;
  let slide;
  if(isName){
   const next=nameScene(title);
   shell.replaceChildren(head,next.slide,next.controls);
   window.scrollTo(0,0);title.focus({preventScroll:true});return;
  }
  if(stop.partnerChoice){
   const slide=partnerScene(title);
   const next=partnerPane==='join'?null:primary('Continue for myself',()=>{onPartnerSetup.clear?.();partnerPane=null;step++;render()});
   const actions=add(node('div',null,'loom-welcome-actions loom-setup-nav'),button('Back',back,'quiet loom-setup-back'),next);
   shell.replaceChildren(head,slide,add(node('footer',null,'loom-setup-dock loom-welcome-dock'),actions));
   window.scrollTo(0,0);title.focus({preventScroll:true});return;
  }
  let optionalAction,optionalStatus;
  if(stop.id){
   const art=add(node('div',null,'loom-welcome-visual'),Object.assign(node('img'),{src:'./assets/setup-actions/'+stop.asset+'.webp',alt:'',width:220,height:220}));
   art.setAttribute('aria-hidden','true');
   optionalStatus=node('p',optionalDone.has(stop.id)?'Set up complete.':'','muted loom-optional-status');
   optionalStatus.setAttribute('role','status');
   const complete=(message='Set up complete.')=>{
    optionalDone.add(stop.id);
    if(stops[step]!==stop||!optionalAction.isConnected)return;
    optionalAction.disabled=true;optionalStatus.textContent=message;nextControl.textContent='Next';nextControl.classList.remove('quiet');nextControl.classList.add('primary');delete nextControl.dataset.optionalSkip;
   };
   optionalAction=primary(stop.action,()=>stop.run(complete));optionalAction.classList.add('loom-optional-action');
   optionalAction.disabled=optionalDone.has(stop.id);
   const words=add(node('div',null,'loom-welcome-copy'),node('p','OPTIONAL SETUP','eyebrow'),title,node('p',stop.body,'loom-welcome-body'),
    node('p',stop.note,'muted loom-optional-note'),optionalAction,optionalStatus);
   slide=add(node('div',null,'loom-welcome-slide loom-welcome-optional'),art,words);slide.dataset.optional=stop.id;
  }else if(stop.blooms)slide=bloomScene(title,stop);
  else {
   const art=add(node('div',null,'loom-welcome-visual'),Object.assign(node('img'),{src:'./assets/setup-actions/'+stop.asset+'.webp',alt:'',width:220,height:220}));
   art.setAttribute('aria-hidden','true');
   const examples=node('ul',null,'loom-welcome-examples');
   for(const [icon,text] of stop.examples)examples.append(add(node('li'),floralIcon(icon),node('span',text)));
   const words=add(node('div',null,'loom-welcome-copy'),node('p',stop.label,'eyebrow'),title,node('p',stop.body,'loom-welcome-body'),stop.detail==='privacy'?null:examples,stop.detail?explain(stop.detail):null);
   slide=add(node('div',null,'loom-welcome-slide'),art,words);
   if(stop.detail)slide.dataset.tourDetail=stop.detail;
  }
  const nextControl=primary(stop.id&&!optionalDone.has(stop.id)?(stop.nextLabel||'Skip for now'):'Next',()=>{
   if(stop.id&&!optionalDone.has(stop.id))onOptionalSkip?.(stop.id);
   if(stops[step]?.blooms&&nextBloom?.())return;
   if(step===stops.length-1){toName();return;}
   step++;render();
  });
  if(stop.id&&!optionalDone.has(stop.id)){nextControl.dataset.optionalSkip='true';nextControl.classList.remove('primary');nextControl.classList.add('quiet');}
  const actions=add(node('div',null,'loom-welcome-actions loom-setup-nav'),step>0?button('Back',back,'quiet loom-setup-back'):button('Skip tour',toName,'quiet loom-setup-back'),nextControl);
  shell.replaceChildren(head,slide,add(node('footer',null,'loom-setup-dock loom-welcome-dock'),actions));
  window.scrollTo(0,0);
  title.focus({preventScroll:true});
 }
 render();
 return back;
}
