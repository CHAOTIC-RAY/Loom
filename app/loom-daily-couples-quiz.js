import {startPartnerForegroundSync} from './loom-partner-sync.js';
import {couplesQuestions} from './loom-couples-quiz-model.js';
import {validDate} from './model.js';

const extras=[
 ['weekend','Which little weekend ritual would you enjoy?','Slow breakfast','A walk together','A film at home'],
 ['hello','How would you like to reconnect after a busy day?','A quick message','Five minutes to talk','A quiet moment together'],
 ['celebrate','What feels like a good way to celebrate a small win?','A favorite snack','A sweet note','Make time together'],
 ['music','What would you put on for an evening together?','A shared playlist','Something new','No music, just quiet'],
 ['weather','What sounds best on a rainy day together?','Cook something','Watch something','Read or rest nearby'],
 ['surprise','What sort of small surprise makes your day?','A thoughtful message','Your favorite treat','An unplanned bit of time together'],
 ['conversation','Where do you find it easiest to talk?','On a walk','Over something to eat','Somewhere quiet at home'],
 ['photo','What sort of shared memory would you save?','A silly moment','An everyday detail','A favorite outing']
].map(([id,prompt,...labels])=>({id,prompt,options:{a:labels[0],b:labels[1],c:labels[2]}}));
// Keep v1 order stable across app versions so both partners get the same prompt.
const rotation=[...couplesQuestions,...extras];
export function dailyCouplesQuestion(day){
 if(!validDate(day))return null;
 const offset=Math.floor(Date.parse(day)/86400000);
 return rotation[((offset%rotation.length)+rotation.length)%rotation.length];
}
const encoder=new TextEncoder(),limit=180;
const base64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/u,'');
const binary=text=>Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const label=(pair,day,role)=>encoder.encode('loom-daily-couples-quiz-v1:'+pair.slot+':'+day+':'+role);
async function key(pair,usage){
 const root=await crypto.subtle.importKey('raw',binary(pair.key),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:encoder.encode(pair.slot),info:encoder.encode('loom-daily-couples-quiz-v1')},root,{name:'AES-GCM',length:256},false,[usage]);
}
function cleaned(day,choice,reason){
 const q=dailyCouplesQuestion(day);
 if(!q||typeof choice!=='string'||!Object.hasOwn(q.options,choice)||typeof reason!=='string')throw Error('Choose an answer first.');
 return {id:q.id,choice,reason:reason.replace(/[\u0000-\u001f\u007f]+/gu,' ').trim().slice(0,limit)};
}
export async function sealQuizAnswer(pair,day,role,{choice,reason}){
 if(!['owner','partner'].includes(role))throw Error('Invalid quiz role.');
 const value=cleaned(day,choice,reason),iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=base64(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:label(pair,day,role)},await key(pair,'encrypt'),encoder.encode(JSON.stringify(value))));
 if(ciphertext.length>1024)throw Error('Shorten your reason and try again.');
 return {iv:base64(iv),ciphertext};
}
export async function openQuizAnswer(pair,day,role,packet){
 if(!/^[A-Za-z0-9_-]{16}$/u.test(packet?.iv)||!/^[A-Za-z0-9_-]{24,1024}$/u.test(packet?.ciphertext))throw Error('Could not open this quiz answer.');
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:binary(packet.iv),additionalData:label(pair,day,role)},await key(pair,'decrypt'),binary(packet.ciphertext));
 const value=JSON.parse(new TextDecoder().decode(bytes)), answer=cleaned(day,value.choice,value.reason);
 if(value.id!==answer.id)throw Error('Could not match today’s question.');
 return answer;
}
export function mountDailyCouplesQuiz({node,add,button,read,submit,pair,role,storage}){
 if(storage===undefined)try{storage=window.localStorage}catch{}
 const root=node('section',null,'loom-couples-quiz-card');
 const dialog=node('dialog',null,'loom-couples-quiz loom-daily-couples-quiz');
 dialog.setAttribute('aria-label','Daily couples quiz');
 const body=node('div',null,'loom-quiz-body');
 const close=button('Close',()=>dialog.close(),'quiet loom-quiz-close');
 let openEpoch=0,state=null,submitting=false,checking=null,sync=null,renderedState='',expired=false;
 const open=button('Open daily quiz',()=>{
  if(dialog.open)return;
  openEpoch++;state=null;expired=false;renderedState='';dialog.showModal();draw();
  sync=startPartnerForegroundSync(()=>{if(!dialog.isConnected||!dialog.open){sync?.stop();return}return check({quiet:true})},{canRun:()=>!expired});
 });
 open.setAttribute('aria-haspopup','dialog');
 dialog.addEventListener('close',()=>{if(dialog.open)return;openEpoch++;sync?.stop();sync=null;body.replaceChildren();state=null;if(open.isConnected)open.focus({preventScroll:true})});
 dialog.append(close,body);
 add(root,node('h2','Daily couples quiz'),node('p','One question for both of you. See each other’s answers once you’ve both finished.'),open,dialog);
 const draftKey='loom-daily-quiz-draft-v1:'+role+':'+pair.slot;
 function draw(message=''){
  if(!dialog.open)return;
  body.replaceChildren();
  if(!state){
   body.append(node('h2','Daily couples quiz'),node('p',message||'Checking today’s question…','loom-quiz-status'));
   if(message&&!expired)body.append(button('Try again',()=>sync?.wake()));
   return;
  }
  const question=dailyCouplesQuestion(state.day);
  if(!question){body.append(node('p','Today’s question is not available. Try again.'),button('Refresh',()=>sync?.wake()));return}
  body.append(node('p','DAILY COUPLES QUIZ','loom-quiz-eyebrow'),node('h2',question.prompt));
  if(state.ready){
   const side=(title,item)=>add(node('section',null,'loom-quiz-result'),node('h3',title),
    node('strong',question.options[item.choice]),node('p',item.reason||'No reason added.','muted'));
   body.append(side('Your answer',state.mine),side("Your partner’s answer",state.theirs));
   return;
  }
  if(state.submitted){
   body.append(node('p','Your answer is in. When your partner finishes, you’ll both see what you picked and why.'),
    button('Check again',()=>sync?.wake()));
   if(message)body.append(node('p',message,'loom-quiz-status'));
   return;
  }
  let draft={};
  try{const saved=JSON.parse(storage.getItem(draftKey)||'{}');if(saved.day===state.day)draft=saved;else storage.removeItem(draftKey)}catch{}
  const form=node('form'),choices=node('fieldset',null,'loom-quiz-options');
  choices.append(node('legend','Choose one','loom-quiz-sr'));
  for(const [value,text] of Object.entries(question.options)){
   const input=Object.assign(node('input'),{type:'radio',name:'choice',value,checked:draft.choice===value,required:true});
   choices.append(add(node('label'),input,node('span',text)));
  }
  const reason=Object.assign(node('textarea',null,'loom-quiz-preview'),{name:'reason',value:typeof draft.reason==='string'?draft.reason.slice(0,limit):'',maxLength:limit,rows:3,placeholder:'A few words are enough'});
  const why=add(node('label',null,'field'),node('span','Why did you choose that? (optional)'),reason);
  const feedback=node('p',message,'loom-quiz-status');feedback.setAttribute('role','status');
  const send=Object.assign(node('button','Submit answer','primary'),{type:'submit'});
  add(form,choices,why,node('p','Your choice and reason are hidden from your partner until they submit too.','loom-quiz-note'),feedback,send);
  form.addEventListener('input',()=>{
   const formData=new FormData(form);
   try{storage.setItem(draftKey,JSON.stringify({day:state.day,choice:formData.get('choice'),reason:reason.value}))}catch{}
  });
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(submitting)return;
   const epoch=openEpoch,day=state.day,value=new FormData(form);
   submitting=true;send.disabled=true;close.disabled=true;feedback.textContent='Submitting…';
   try{
    const packet=await sealQuizAnswer(pair,day,role,{choice:value.get('choice'),reason:reason.value});
    const next=await submit(day,packet);
    try{storage.removeItem(draftKey)}catch{}
    if(dialog.open&&openEpoch===epoch){await ingest(next,epoch);draw()}
   }catch(error){if(dialog.open&&openEpoch===epoch)feedback.textContent=error.message}
   finally{submitting=false;close.disabled=false;send.disabled=false}
  });
  body.append(form);
 }
 async function ingest(next,epoch){
  if(!dailyCouplesQuestion(next?.day)||typeof next.ready!=='boolean'||typeof next.submitted!=='boolean')throw Error('The quiz update couldn’t be loaded.');
  if(next.ready){
   const other=role==='owner'?'partner':'owner';
   const [mine,theirs]=await Promise.all([openQuizAnswer(pair,next.day,role,next[role]),openQuizAnswer(pair,next.day,other,next[other])]);
   if(openEpoch===epoch)state={...next,mine,theirs};
  }else if(openEpoch===epoch)state=next;
 }
 async function check({quiet=false}={}){
  if(submitting||!dialog.open||checking===openEpoch||(quiet&&state&&!state.submitted))return;
  const epoch=openEpoch;checking=epoch;
  try{
   const next=await read();
   await ingest(next,epoch);
   if(!dialog.open||openEpoch!==epoch)return;
   const signature=JSON.stringify([state.day,state.ready,state.submitted]);
   if(!quiet||signature!==renderedState){renderedState=signature;draw()}
  }catch(error){if(dialog.open&&openEpoch===epoch){
   if(error?.code==='expired'){expired=true;state=null;draw(error.message);sync?.stop();return}
   if(!quiet||!state)draw(error.message);
   throw error;
  }}
  finally{if(checking===epoch)checking=null}
 }
 dialog.addEventListener('cancel',event=>{if(close.disabled)event.preventDefault()});
 return root;
}
