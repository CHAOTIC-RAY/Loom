import {backArrow,floralIcon} from './floral-icons.js';
import {dateKey,pretty} from './model.js';
import {datePlanningRequest,datePlanChoices,planPrompts,planningSteps,resolvePlanDetail,plannedDate} from './loom-date-planning.js';
import {searchLoomGuides} from './loom-guide-search.js';

import {emberReflection} from './loom-ember-checkin.js';
import {clinicalReflectionReply,urgentReflectionReply,usableAiQuestion} from './loom-chat.js';
import {followupDisclosure,followupsCoolingDown,topicFollowup,topicFollowupsEnabled,topicFollowupsSupported} from './loom-casual-client.js';

export function mountAskEmber({node,add,button,avatar,onAction,readContext,saveDatePlan,preview,connectAi,allowAi=()=>false}){
 const dialog=node('dialog',null,'loom-chat partner-ember-chat');
 dialog.setAttribute('aria-labelledby','partner-ember-title');
 const thread=node('div',null,'loom-chat-reflection-thread');
 thread.setAttribute('role','log');
 const title=Object.assign(node('h1','Ask Ember'),{id:'partner-ember-title'});
 const controls=node('div',null,'partner-ember-controls');
 const close=backArrow(button,()=>dialog.close(),'Close Ask Ember','loom-chat-back');
 const expand=button('',()=>{
  const full=dialog.toggleAttribute('data-expanded');
  expand.setAttribute('aria-pressed',String(full));
  expand.setAttribute('aria-label',full?'Restore Ember chat window':'Expand Ember chat');
 },'quiet partner-ember-expand');
 expand.append(floralIcon('expand')); expand.setAttribute('aria-label','Expand Ember chat');
 const portrait=Object.assign(node('img'),{src:avatar,alt:'',width:106,height:106});
 const actions=node('div',null,'partner-ember-actions loom-chat-choices');
 const input=Object.assign(node('input'),{placeholder:'Message Ember',maxLength:500,autocomplete:'off'});
 input.setAttribute('aria-label','Message Ember');
 const send=node('button','Send','primary');send.type='submit';
 const note=node('p',null,'partner-ember-note muted');
 const aiOn=()=>!preview&&allowAi()&&topicFollowupsEnabled();
 const describe=()=>aiOn()?'Your messages stay on this device. AI can suggest a question using a broad topic only.':
  'Only shared updates are visible. This chat stays on this device.';
 note.textContent=describe();
 const form=add(node('form'),actions,add(node('div',null,'loom-chat-composer'),input,send),note);
 const header=add(node('header',null,'loom-chat-top'),add(node('div',null,'loom-chat-top-inner'),close,title,controls));
 controls.append(expand);
 dialog.append(header,add(node('div',null,'partner-ember-thread'),portrait,thread),form);
 const bubble=(text,kind)=>add(node('div',null,'loom-chat-turn '+kind),node('p',text,'loom-chat-bubble'));
 const append=(text,kind='is-loom',source='local')=>{
  const line=bubble(text,kind);if(kind==='is-loom')line.dataset.replySource=source;thread.append(line);
  while(thread.childElementCount>30)thread.firstChild.remove();
  requestAnimationFrame(()=>{if(dialog.open)thread.lastChild?.scrollIntoView({block:'nearest'})});
 };
 const go=(label,id,detail)=>button(label,()=>{if(onAction(id,detail)!==false)dialog.close()},'quiet loom-chat-choice');
 actions.append(go('Log my mood','mood'),go('Log my energy','energy'),go('See shared insights','Insights'),go('Browse guides','Guides'),go('Open my private journal','Journal'));
 if(!preview)actions.append(go('Log a date night','log'));
 let opener=null;
 let lastSeed='';
 const open=(element,seed)=>{if(dialog.open)return;opener=element?.focus?element:document.activeElement;dialog.showModal();
  note.textContent=describe();
  if(typeof seed==='string'&&seed&&seed!==lastSeed){append(seed);lastSeed=seed;}
  close.focus();
 };
 dialog.addEventListener('close',()=>{cancelAi();if(opener?.isConnected&&!opener.hidden)opener.focus({preventScroll:true})});
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog||dialog.hasAttribute('data-expanded'))return;
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
 });
 append('Hey, I’m Ember. Ask what your partner shared, find a guide, or tell me what you’d like help with.');
 let draft=null,step=null,picker=null,editing=false,savingDate=false;
 const cancelDate=()=>{
  draft=null;picker?.remove();picker=null;append('No date was saved.');
 };
 function planReply(value,echo=true){
  if(!draft||savingDate)return;
  if(/^(?:cancel|never mind|nevermind|stop)[.!?]?$/iu.test(value)){cancelDate();return}
  if(!step){append('Use Save shared plan or choose a detail to change.');return;}
  let finalValue;
  try{finalValue=['place','time'].includes(step)&&/^(?:decide later|skip|not sure yet)[.!?]?$/iu.test(value)?'':resolvePlanDetail(step,value,dateKey());}
  catch(problem){append(problem.message);drawPlan(false);return}
  if(echo)append(value,'is-you');draft[step]=finalValue;
  const next=planningSteps.indexOf(step)+1;step=editing?null:planningSteps[next]||null;
  if(step==='day'&&draft.day)step='time';
  editing=false;drawPlan();
 }
 function drawPlan(prompt=true){
  picker?.remove();
  const cancel=button('Cancel plan',cancelDate);
  if(step){
   if(prompt)append(planPrompts[step]);
   picker=add(node('div',null,'loom-chat-choices'),...datePlanChoices(step,draft.title).map(x=>button(x,()=>planReply(x))),cancel);
  }else{
   append('Does this look right? This plan will be shared with your linked partner when you save.');
   picker=node('div',null,'loom-date-plan-review');
   const values={title:draft.title,place:draft.place||'Decide later',day:pretty(draft.day,{weekday:'short',month:'short',day:'numeric'}),time:draft.time||'Decide later'};
   const labels={title:'Date idea',place:'Place',day:'Date',time:'Time'};
   for(const key of planningSteps)picker.append(add(node('div',null,'loom-date-plan-detail'),
    add(node('span'),node('small',labels[key],'eyebrow'),node('strong',values[key])),
    button('Edit '+labels[key].toLowerCase(),()=>{step=key;editing=true;drawPlan()})));
   const status=node('p',null,'error');status.setAttribute('role','alert');
   const save=button('Save shared plan',async()=>{
    if(savingDate)return;savingDate=true;
    const controls=[...picker.querySelectorAll('button'),send,close];for(const control of controls)control.disabled=true;
    try{await saveDatePlan(plannedDate(draft));draft=null;picker?.remove();picker=null;append('Date saved. You can find it in Tools, under Partner dates.');}
    catch(problem){status.textContent=problem.message||'Could not save this date.';}
    finally{savingDate=false;for(const control of controls)control.disabled=false}
   },'primary');
   picker.append(add(node('div',null,'loom-chat-choices'),cancel,save),status);
  }
  thread.append(picker);
 }
 let pendingAi=null,lastCue=null,reflectionSafety=false;
 const recent=[];
 function cancelAi(){if(pendingAi){pendingAi.request.abort();pendingAi.wait.remove();pendingAi=null}}
 function remember(reply){recent.push(reply);if(recent.length>12)recent.shift()}
 async function conversationalReply({turn,topic,request}){
  if(turn.cue)lastCue=turn.cue;
  const show=(reply,source='local')=>{
   append(reply,'is-loom',source);remember(reply);
   if(request?.mood){const review=go('Review mood','mood',request.mood);review.dataset.emberReview='';thread.append(review);}
  };
  if(turn.action==='urgent'){reflectionSafety=true;show(urgentReflectionReply);return}
  if(turn.action==='clinical'){show(clinicalReflectionReply);return}
  if(turn.action==='journal'){show('You can write it in your private journal.');thread.append(go('Open my private journal','Journal'));return}
  if(turn.action==='enough'){show('We can leave it there. I’m here if you want to come back.');return}
  if(request?.explicit){
   show('I can log '+request.mood.toLowerCase()+' as your mood. Review how it will be shared before saving.');return;
  }
  const local=turn.reply||'Would you rather talk about what happened or think about what might help next?';
  if(!topic||reflectionSafety||!aiOn()||followupsCoolingDown()||globalThis.navigator?.onLine===false){
   show(local);
   if(topic&&!reflectionSafety&&!preview&&allowAi()&&connectAi&&topicFollowupsSupported()&&!topicFollowupsEnabled()&&globalThis.navigator?.onLine!==false){
    const enable=add(node('details'),node('summary','AI follow-ups'),node('p',followupDisclosure,'muted'),
     button('Turn on AI follow-ups',()=>{const anchor=opener;dialog.close();connectAi(()=>{if(!dialog.isConnected)return;open(anchor);})},'quiet'));
    enable.dataset.emberReview='';thread.append(enable);
   }
   return;
  }
  const controller=new AbortController();
  const wait=bubble('Ember is thinking…','is-loom');
  wait.setAttribute('role','status');
  thread.append(wait);
  requestAnimationFrame(()=>{if(wait.isConnected)wait.scrollIntoView({block:'nearest'})});
  const pending={request:controller,wait};pendingAi=pending;
  let result;
  try{result=await topicFollowup(topic,controller.signal)}catch{}
  if(pendingAi!==pending||controller.signal.aborted||!dialog.open||!dialog.isConnected)return;
  pendingAi=null;
  wait.remove();
  const fromAi=aiOn()&&usableAiQuestion(result,recent);
  show(fromAi?result.reply.trim():local,fromAi?'ai':'local');
  if(!fromAi&&aiOn())note.textContent='AI couldn’t add a question just now. This reply was made on this device.';
 }
 form.addEventListener('submit',event=>{
  event.preventDefault();const text=input.value.trim();if(!text||savingDate)return;
  cancelAi();for(const old of thread.querySelectorAll('[data-ember-review]'))old.remove();note.textContent=describe();
  input.value='';append(text,'is-you');
  const reflection=emberReflection(text,recent,lastCue);
  if(reflection.turn.action==='urgent'){void conversationalReply(reflection);return;}
  if(draft){planReply(text,false);return;}
  const request=saveDatePlan&&datePlanningRequest(text,dateKey());
  if(request){
   draft=request;if(draft.day<dateKey())draft.day='';
   step=!draft.title?'title':!draft.place?'place':!draft.day?'day':'time';editing=false;drawPlan();return;
  }
  const {mine,theirs,period,cycleDay,tip}=readContext(),q=text.toLowerCase();
  if(/\b(?:their|partner|she|he)\b/u.test(q)&&/\b(?:journal|mood|memory|notes)\b/u.test(q))append("I can’t see your partner’s mood, journal, or private notes.");
  else if(reflection.request||reflection.turn.action==='clinical'||reflection.turn.action==='journal')void conversationalReply(reflection);
  else if(/\b(?:log|record|save|check in)\b/u.test(q)&&/\b(?:mood|feelings)\b/u.test(q)){
   append('You can log a mood privately. It changes how Ember looks today and isn’t shared.');
   thread.append(go('Log my mood','mood'));
  }else if(/\b(?:energy|tired|exhausted)\b/u.test(q)){
   if(/\b(?:log|record|save|tired|exhausted)\b/u.test(q)&&!/\b(?:their|partner|she|he)\b/u.test(q)){
    append('You can choose an energy level and review it before sharing.');
    thread.append(go('Log my energy','energy'));
   }else append('Your energy: '+(mine||'not logged')+'. Your partner’s energy: '+(theirs||'not shared')+'.');
  }else if(/\b(?:support|help|what can i do)\b/u.test(q)&&!/\b(?:find|guide)\b/u.test(q))append(tip);
  else if(/\b(?:period|cycle)\b/u.test(q)&&/\b(?:today|partner|cycle day)\b/u.test(q))
   append(period?'Your partner logged a period for today.'+ (cycleDay?' It’s cycle day '+cycleDay+'.':''):cycleDay?'Your partner shared cycle day '+cycleDay+'.':'Your partner hasn’t shared a cycle update for today.');
  else if(/\b(?:log|record)\b/u.test(q)&&/\bdate(?: night)?\b/u.test(q)&&!preview){
   append('You can add that to your shared dates.');
   thread.append(go('Log a date night','log'));
  }else {
   const matches=searchLoomGuides(text).slice(0,3);
   if(matches.length){
    append('Here are a few guides you can open.');
    thread.append(add(node('div',null,'loom-chat-choices'),...matches.map(item=>go(item.title,'guide',item.id))));
   }else void conversationalReply(reflection);
  }
 });
 function clearShared(){
  if(dialog.open)dialog.close();
  cancelAi();lastCue=null;reflectionSafety=false;recent.length=0;draft=null;picker?.remove();picker=null;lastSeed='';input.value='';thread.replaceChildren();
  append('I’m here to help with your own energy, guides, and private journal.');
 }
 return {dialog,open,clearShared};
}
