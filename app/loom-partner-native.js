import {clipResponseLimit} from './loom-partner-memory-clip.js';
import {enclosureActions,enclosureReadCap} from './loom-open-when-enclosure.js';
const pending=new Map();
const deadline=16000;
const failure=()=>Error(navigator.onLine===false?'Connect to the internet to use partner sharing.':'Partner sharing is unavailable right now.');
window.loomPartnerShareResult=(id,status,json)=>{
 const request=pending.get(id);if(!request)return;
 pending.delete(id);clearTimeout(request.timer);
 if(!Number.isInteger(status)||status<200||status>=600||(status>=300&&status<400)||typeof json!=='string'||json.length>request.cap){
  request.no(failure());return;
 }
 try{
  const data=JSON.parse(json);if(data===null||typeof data!=='object'||Array.isArray(data))throw Error();
  request.ok({status,data});
 }catch{request.no(failure())}
};
export const nativePartnerSupported=()=>typeof window.LoomAndroid?.requestPartnerShare==='function';
function nativeRequest(action,slot,owner='',iv='',ciphertext='',resumeOnly=false){
 if(!nativePartnerSupported())return Promise.reject(failure());
 if(pending.size)return Promise.reject(Error('Partner sharing is already checking for an update. Try again in a moment.'));
 return new Promise((ok,no)=>{
  const id=crypto.randomUUID();
  const cancel=()=>{pending.delete(id);clearTimeout(timer);no(failure())};
  const timer=setTimeout(cancel,deadline);
  pending.set(id,{ok,no,timer,cap:action==='clips-read'?clipResponseLimit:action==='photos-read'?262678:action===enclosureActions.read?enclosureReadCap:action==='photos-moment-read'?4608:action.startsWith('shopping-')||action.startsWith('dates-')||action.startsWith('book-')||action.startsWith('wishlist-')?61024:action.startsWith('quiz-')?4096:action.startsWith('pets-')?12400:2048});
  try{if(window.LoomAndroid.requestPartnerShare(id,action,slot,owner,iv,ciphertext,resumeOnly)!==true)cancel()}
  catch{cancel()}
 });
}

let queue=Promise.resolve();
export function exchangeNativePartner(...args){
 const result=queue.then(()=>nativeRequest(...args));
 queue=result.catch(()=>{});
 return result;
}
