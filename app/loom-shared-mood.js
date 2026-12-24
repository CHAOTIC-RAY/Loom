// A separate, explicit share action; private mood logs never leave the device.
import {listedMood,moodLabel,moodFamily,moodGroups} from './loom-moods.js';
import {validDate} from './model.js';
const encode=new TextEncoder(), decode=new TextDecoder();
const token=(value,lo,hi)=>typeof value==='string'&&value.length>=lo&&value.length<=hi&&/^[A-Za-z0-9_-]+$/u.test(value);
const enc=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const dec=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const other=role=>role==='owner'?'partner':'owner';
const validRole=role=>['owner','partner'].includes(role);
const context=(pair,role)=>encode.encode('loom-shared-mood-v1:'+pair.slot+':'+role);
async function key(pair,mode){
 const root=await crypto.subtle.importKey('raw',dec(pair.key),'HKDF',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:encode.encode(pair.slot),info:encode.encode('loom-shared-mood-v1')},root,256);
 return crypto.subtle.importKey('raw',bits,'AES-GCM',false,[mode]);
}
export async function sealSharedMood(pair,role,day,value){
 const mood=listedMood(value);
 if(!validRole(role)||!validDate(day)||!mood)throw Error('Choose a listed mood to share.');
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(pair,role)},await key(pair,'encrypt'),encode.encode(JSON.stringify({day,mood})));
 return {iv:enc(iv),ciphertext:enc(cipher)};
}
export async function openSharedMood(pair,role,day,blob){
 if(!blob)return null;
 if(!validRole(role)||!token(blob.iv,16,16)||!token(blob.ciphertext,24,640))throw Error('Could not read shared mood.');
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(blob.iv),additionalData:context(pair,role)},await key(pair,'decrypt'),dec(blob.ciphertext));
 const value=JSON.parse(decode.decode(bytes));
 return value?.day===day?listedMood(value.mood):null;
}
export function moodCardModel({role='owner',day,own,sharedOwn,sharedOther,linked=false,discreet=false,status='ready'}={}){
 const local=typeof own==='string'&&own.trim()?own.trim().slice(0,48):null;
 const visible=linked&&!discreet&&status==='ready'&&validDate(day);
 return {role,day,own:discreet?null:local,sharedOwn:visible?listedMood(sharedOwn):null,sharedOther:visible?listedMood(sharedOther):null,
  linked,discreet,status,canShare:visible};
}
const titles={owner:'Pia',partner:'Ember'};
const tones={'Joy':'joy','Calm':'calm','Connection':'tender','Sadness and loss':'sad','Fear and worry':'worry','Anger and aversion':'anger','Self-conscious':'tender'};
const tone=mood=>tones[moodFamily(mood)]||'neutral';
const art={owner:{joy:'peony.webp',calm:'tulip.webp',tender:'poppy.webp',sad:'cosmos.webp',worry:'cosmos.webp',anger:'poppy.webp',neutral:'peony.webp'},partner:{default:'velvet-bud.png'}};
export function mountMoodCard({node,add,button,onChoose}){
 const root=node('section',null,'loom-pair-mood');
 root.dataset.direction='orbit';
 const title=node('h2','How we feel','pair-mood-heading');
 const mine=makePerson('mine'),theirs=makePerson('theirs');
 root.append(title,add(node('div',null,'pair-mood-grid'),mine.root,theirs.root));
 function makePerson(which){
  const portrait=Object.assign(node('img'),{alt:'',width:76,height:76,draggable:false});
  const name=node('span',null,'pair-mood-name'),value=node('strong',null,'pair-mood-value'),hint=node('span',null,'pair-mood-hint');
  const content=add(node('span',null,'pair-mood-person-copy'),name,value,hint);
  const classes='pair-mood-person pair-mood-'+which;
  const item=which==='mine'?button('',()=>onChoose?.(),classes):node('div',null,classes);
  if(which==='mine')item.setAttribute('aria-haspopup','dialog');
  return {root:add(item,add(node('span',null,'pair-mood-art'),portrait),content),portrait,name,value,hint};
 }
 function draw(person,role,value,hint,own){
  person.name.textContent=titles[role]+(own?' · You':' · Partner');
  person.value.textContent=value?moodLabel(value):own?'Not logged':'Not shared';
  person.hint.textContent=hint;
  const style=tone(value);person.root.dataset.tone=style;
  person.portrait.src='./assets/'+(role==='owner'?art.owner[style]:art.partner.default);
  person.portrait.style.opacity=value?'1':'.55';
 }
 return {root,update(input){
  const m=moodCardModel(input);
  root.hidden=m.discreet;
  const ownValue=m.own||m.sharedOwn;
  const ownHint=m.sharedOwn?(m.own&&m.own!==m.sharedOwn?'Sharing '+moodLabel(m.sharedOwn):'Shared today'):m.own?'Private · only you':'Only you can see this';
  draw(mine,m.role,ownValue,ownHint,true);
  const unavailable=m.status!=='ready'&&m.linked;
  draw(theirs,other(m.role),m.sharedOther,!m.linked?'Connect to share':unavailable?'Updates paused':m.sharedOther?'Shared today':'Only if they choose to share',false);
  mine.root.setAttribute('aria-label','Your mood: '+(ownValue?moodLabel(ownValue):'Not logged')+'. '+ownHint+'. Tap to edit or share.');

 }};
}
// Use a separate dialog; do not hook private log saves or include custom private text.
export function openSharedMoodDialog({node,add,button,initial,shared,commit,onLog,canShare=true,linked=true,document=globalThis.document}){
 const dialog=node('dialog',null,'pair-mood-dialog');dialog.setAttribute('aria-label','Your mood');
 const feedback=node('p',null,'muted');feedback.setAttribute('role','status');
 const select=node('select');select.setAttribute('aria-label','Mood to share');
 select.append(Object.assign(node('option','Choose a mood'),{value:''}));
 for(const [group,...moods] of moodGroups){const options=Object.assign(node('optgroup'),{label:group});
  for(const value of moods)options.append(Object.assign(node('option',moodLabel(value)),{value}));select.append(options)}
 select.value=listedMood(shared)||listedMood(initial)||'';
 const share=button('Share mood today',()=>run(select.value),'primary');share.disabled=!select.value;
 select.onchange=()=>{share.disabled=!select.value};
 const clear=shared?button('Stop sharing today’s mood',()=>run(null),'quiet'):null;
 const cancel=button('Cancel',()=>dialog.close(),'quiet');
 let busy=false;
 async function run(value){if(busy||value!==null&&!listedMood(value))return;busy=true;select.disabled=share.disabled=cancel.disabled=true;if(clear)clear.disabled=true;if(privateAction)privateAction.disabled=true;
  feedback.textContent=value?'Sharing this mood…':'Removing this shared mood…';
  try{await commit(value);dialog.close()}catch(error){feedback.textContent=error?.message||'Could not update your shared mood.'}
  finally{busy=false;select.disabled=cancel.disabled=false;share.disabled=!select.value;if(clear)clear.disabled=false;if(privateAction)privateAction.disabled=false}}
 dialog.oncancel=e=>{if(busy)e.preventDefault()};
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 const privateAction=onLog?button(initial?'Edit private mood':'Log private mood',()=>{dialog.close();onLog()},'quiet'):null;
 dialog.append(node('h2','Your mood'),node('p','Your private mood stays on this device.','muted'),privateAction);
 if(canShare)dialog.append(node('h3','Share with your partner'),node('p','Only the selected mood for today is shared. Your journal, notes, and private mood history stay private.','muted'),select,feedback,add(node('div',null,'toolbar'),cancel,share,clear));
 else dialog.append(node('p',linked?'Sharing is temporarily unavailable.':'Link with your partner in Settings if you want to share a mood.','muted'),cancel);
 document.body.append(dialog);dialog.showModal();
 return dialog;
}
