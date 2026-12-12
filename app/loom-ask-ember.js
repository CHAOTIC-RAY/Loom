import {backArrow,floralIcon} from './floral-icons.js';
import {searchLoomGuides} from './loom-guide-search.js';

// This partner conversation runs on the device. Only explicitly shared data
// reaches it; input is never written to logs or sent to a provider.
export function mountAskEmber({node,add,button,avatar,onAction,readContext,preview}){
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
 const form=add(node('form'),actions,add(node('div',null,'loom-chat-composer'),input,send),
  node('p','Only shared updates are visible. This chat stays on this device.','partner-ember-note muted'));
 const header=add(node('header',null,'loom-chat-top'),add(node('div',null,'loom-chat-top-inner'),close,title,controls));
 controls.append(expand);
 dialog.append(header,add(node('div',null,'partner-ember-thread'),portrait,thread),form);
 const turn=(text,kind)=>add(node('div',null,'loom-chat-turn '+kind),node('p',text,'loom-chat-bubble'));
 const append=(text,kind='is-loom')=>{
  thread.append(turn(text,kind));
  while(thread.childElementCount>30)thread.firstChild.remove();
  requestAnimationFrame(()=>{if(dialog.open)thread.lastChild?.scrollIntoView({block:'nearest'})});
 };
 const go=(label,id,detail)=>button(label,()=>{if(onAction(id,detail)!==false)dialog.close()},'quiet loom-chat-choice');
 actions.append(go('Log my energy','energy'),go('See shared insights','Insights'),go('Browse guides','Guides'),go('Open my private journal','Journal'));
 if(!preview)actions.append(go('Plan a date night','plan'),go('Log a date night','log'));
 let opener=null;
 const open=(element)=>{if(dialog.open)return;opener=element?.focus?element:document.activeElement;dialog.showModal();close.focus()};
 dialog.addEventListener('close',()=>{if(opener?.isConnected&&!opener.hidden)opener.focus({preventScroll:true})});
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog||dialog.hasAttribute('data-expanded'))return;
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
 });
 append('Hey, I’m Ember. Ask what your partner shared, find a guide, or tell me what you’d like help with.');
 form.addEventListener('submit',event=>{
  event.preventDefault();const text=input.value.trim();if(!text)return;
  input.value='';append(text,'is-you');
  const {mine,theirs,period,cycleDay,tip}=readContext(),q=text.toLowerCase();
  if(/\b(?:their|partner|she|he)\b/u.test(q)&&/\b(?:journal|mood|memory|notes)\b/u.test(q))append("I can’t see your partner’s mood, journal, or private notes.");
  else if(/\b(?:energy|tired|exhausted)\b/u.test(q)){
   if(/\b(?:log|record|save|tired|exhausted)\b/u.test(q)&&!/\b(?:their|partner|she|he)\b/u.test(q)){
    append('You can choose an energy level and review it before sharing.');
    thread.append(go('Log my energy','energy'));
   }else append('Your energy: '+(mine||'not logged')+'. Your partner’s energy: '+(theirs||'not shared')+'.');
  }else if(/\b(?:support|help|what can i do)\b/u.test(q)&&!/\b(?:find|guide)\b/u.test(q))append(tip);
  else if(/\b(?:period|cycle)\b/u.test(q)&&/\b(?:today|partner|cycle day)\b/u.test(q))
   append(period?'Your partner logged a period for today.'+ (cycleDay?' It’s cycle day '+cycleDay+'.':''):cycleDay?'Your partner shared cycle day '+cycleDay+'.':'Your partner hasn’t shared a cycle update for today.');
  else if(/\b(?:plan|log|record)\b/u.test(q)&&/\bdate(?: night)?\b/u.test(q)&&!preview){
   const log=/\b(?:log|record)\b/u.test(q);
   append(log?'You can add that to your shared dates.':'Let’s start a date plan. You can review it before saving.');
   thread.append(go(log?'Log a date night':'Plan a date night',log?'log':'plan'));
  }else {
   const matches=searchLoomGuides(text).slice(0,3);
   if(matches.length){
    append('Here are a few guides you can open.');
    thread.append(add(node('div',null,'loom-chat-choices'),...matches.map(item=>go(item.title,'guide',item.id))));
   }else append('I can help with shared updates, guides, date plans, or your energy check-in. What would you like to start with?');
  }
 });
 return {dialog,open};
}
