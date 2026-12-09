const key='loom-casual-preview-consent-v1';
const codePattern=/^[A-Za-z0-9_-]{43}$/u;
const topics=new Set(['pressure','focus','next','worry','low','frustrated','positive','support','alone','feelings','general']);
let ownerCode='';
export const casualConsent=()=>{try{return localStorage.getItem(key)==='1'}catch{return false}};
export function setCasualConsent(value){
 if(!value)ownerCode='';
 try{if(value)localStorage.setItem(key,'1');else{localStorage.removeItem(key);localStorage.removeItem('loom-generic-greetings-v1');}return true}catch{return false}
}
export const lockCasual=()=>{ownerCode=''};
export const casualUnlocked=()=>Boolean(ownerCode)&&casualConsent();
export function casualTopic(intent){
 if(intent&&typeof intent==='object'&&topics.has(intent.cue))return intent.cue;
 return ['feelings','next','support'][intent]||'general';
}
const request=(method,code,body)=>fetch('/api/casual-reflection',{
 method,cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10500),
 headers:{Authorization:'Bearer '+code,...(body?{'Content-Type':'application/json'}:{})},
 ...(body?{body:JSON.stringify(body)}:{})
});
export async function unlockCasual(value){
 const code=String(value).trim();
 if(!casualConsent()||!codePattern.test(code))return false;
 const r=await request('GET',code);
 if(!r.ok||!(await r.json()).available||!casualConsent())return false;
 ownerCode=code;
 return true;
}
export async function casualReflection(topic){
 if(!casualUnlocked()||!topics.has(topic))return null;
 const r=await request('POST',ownerCode,{topic,consent:true});
 if(r.status===429)return {limited:true};
 if(r.status===404){lockCasual();return null}
 if(!r.ok||!casualUnlocked())return null;
 const body=await r.json();
 return body.kind==='reply'&&typeof body.reply==='string'&&body.reply.length<=300?{reply:body.reply}:null;
}

const GREETINGS_CACHE='loom-generic-greetings-v1';
let greetingPending=null;
const slots=['night','morning','afternoon','evening'];
const toDeck=(day,lines)=>({kind:'greetings',day,greetings:Object.fromEntries(slots.map((slot,index)=>[slot,lines[index]]))});
const safeDeck=lines=>Array.isArray(lines)&&lines.length===4&&new Set(lines.map(x=>String(x).toLowerCase())).size===4&&lines.every(x=>typeof x==='string'&&x.length>=5&&x.length<=80&&/^[\p{L}\p{M} .,!?'-]+$/u.test(x));
export async function casualGreetingDeck(day){
 if(!casualConsent()||typeof day!=='string'||!/^[0-9-]{10}$/u.test(day))return null;
 try{
  const cached=JSON.parse(localStorage.getItem(GREETINGS_CACHE)||'null');
  if(cached?.day===day&&safeDeck(cached.greetings))return toDeck(day,cached.greetings);
 }catch{}
 if(!casualUnlocked())return null;
 if(greetingPending?.day===day)return greetingPending.promise;
 const pending={day,promise:null};
 pending.promise=(async()=>{
  try{
   const r=await fetch('/api/casual-greetings',{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(16000),headers:{Authorization:'Bearer '+ownerCode,'Content-Type':'application/json'},body:JSON.stringify({consent:true})});
   if(!r.ok||!casualUnlocked())return null;
   const z=await r.json();
   const greetings=slots.map(slot=>z.greetings?.[slot]);
   if(!safeDeck(greetings))return null;
   try{localStorage.setItem(GREETINGS_CACHE,JSON.stringify({day,greetings}));}catch{}
   return toDeck(day,greetings);
  } catch {return null;}
 })();
 greetingPending=pending;
 const deck=await pending.promise;if(greetingPending===pending)greetingPending=null;return deck;
}
