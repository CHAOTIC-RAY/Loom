import {rememberShared} from './loom-partner-relink.js';
import {datesAccess,material} from './loom-partner-dates-client.js';

const clean=(v,max)=>{
 if(typeof v!=='string'||v.length>max)throw Error('Check the item or store name.');
 return v.trim().replace(/\s+/gu,' ');
};
export const itemKey=s=>clean(s,80).normalize('NFKC').toLowerCase();
export function parsePrice(input){
 const text=input.trim().replace(',','.');
 if(!text)return null;
 if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(text))throw Error('Enter a price like 12.50 or leave it blank.');
 const [whole,fraction='']=text.split('.');
 return Number(whole)*100+Number(fraction.padEnd(2,'0'));
}
export const emptyCart=()=>({currency:'MVR',items:[],past:[]});
function checkItem(item){
 const {id,name,qty,store,price,bought}=item;
 if(!/^[a-f0-9-]{36}$/.test(id)||!clean(name,80)||!Number.isInteger(qty)||qty<1||qty>999||
    !(price===null||Number.isInteger(price)&&price>=0&&price<=999999999)||!Number.isSafeInteger(bought)||bought<0||bought>8640000000000000)
  throw Error('Check the item name and quantity (1–999).');
 return {id,name:clean(name,80),qty,store:clean(store,80),price,bought};
}
function validate({currency,items,past}){
 if(!/^[A-Z]{3}$/.test(currency)||!Array.isArray(items)||!Array.isArray(past)||items.length>100||past.length>150||
    new Set([...items,...past].map(i=>i.id)).size!==items.length+past.length)throw Error('Check your shopping list. Each trip can have up to 100 items.');
 return {currency,items:items.map(checkItem),past:past.map(checkItem)};
}
export function lastBuy(cart,name){
 const key=itemKey(name),matches=cart.past.filter(i=>itemKey(i.name)===key);
 const last=matches.find(i=>i.price!==null)??matches.find(i=>i.store);
 return {price:last?.price??null,store:last?.store||''};
}
export function totals(cart){
 const result={remaining:0,spent:0,unknown:0,unpriced:0};
 for(const i of cart.items){
  const price=i.bought?i.price:lastBuy(cart,i.name).price;
  if(price===null)result[i.bought?'unpriced':'unknown']++;
  else result[i.bought?'spent':'remaining']+=price*i.qty;
 }
 return result;
}
export function changeCart(cart,action){
 let {currency,items,past}=cart;
 const {type,id}=action;
 const row=items.find(i=>i.id===id);
 if(type==='add'||type==='edit'){
  if(type==='edit'&&!row)throw Error('This item is no longer on the list.');
  const name=clean(action.name,80),qty=action.qty;
  if(items.some(i=>i!==row&&itemKey(i.name)===itemKey(name)))throw Error('Already on this list. Tap the item to change its quantity.');
  items=row?items.map(i=>i===row?{...row,name,qty}:i):[...items,{name,qty,id:crypto.randomUUID(),bought:0,price:null,store:''}];
 }else if(type==='finish'){
  if(!items.some(i=>i.bought))throw Error('Tick a purchase first.');
  past=[...items.filter(i=>i.bought).sort((a,b)=>b.bought-a.bought),...past].slice(0,150);
  items=items.filter(i=>!i.bought);
 }else if(type==='currency'&&!past.length&&!items.some(i=>i.bought&&i.price!==null)){
  currency=action.currency.toUpperCase();
 }else if(type==='clear-history'){
  past=[];
 }else{
  if(!row)throw Error('This item is no longer on the list.');
  if(type==='remove')items=items.filter(i=>i!==row);
  else if(type==='buy'||type==='undo'){
   const purchase=type==='buy'?{bought:row.bought||Date.now(),price:action.price,store:action.store}:{bought:0,price:null,store:''};
   items=items.map(i=>i===row?{...i,...purchase}:i);
  }else throw Error('This change is unavailable.');
 }
 const next=validate({currency,items,past});
 // Keep recent complete receipts within the encrypted relay limit.
 if(type==='finish')while(next.past.length&&encode(next).length>30000)next.past.pop();
 return next;
}
const encode=v=>new TextEncoder().encode(JSON.stringify(v));
const pack=b=>btoa(Array.from(new Uint8Array(b),n=>String.fromCharCode(n)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const unpack=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const conflict=()=>Object.assign(Error('The list changed. Check the latest items and try again.'),{code:'conflict'});
export function shoppingClient({role,getPair,exchange,storage}){
 if(!['owner','partner'].includes(role))throw Error('Select a profile.');
 const initial=getPair?.(),key='loom-shopping-v1:'+role;
 function guard(){
  const p=getPair?.();
  if(initial&&(!p||p.key!==initial.key||p.slot!==initial.slot||p.owner!==initial.owner||Boolean(p.owner)!==(role==='owner')))throw Object.assign(Error('Connection changed. Reopen Shopping list.'),{code:'expired'});
 }
 async function request(action,fields){
  guard();
  const p={...initial,access:await datesAccess(initial)};
  guard();
  let response;
  try{response=await exchange(action,p,fields)}
  catch(error){
   if(error.code!=='not-ready'||!p.owner||action!=='shopping-read')throw error;
   guard();await exchange('dates-init',p,{ciphertext:p.access});guard();
   response=await exchange(action,p,fields);
  }
  guard();return response;
 }
 async function crypt(mode,revision,bytes,iv){
  const raw=await material(initial,'shared shopping v1');
  const secret=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,[mode]);
  const additionalData=encode(['shopping',initial.slot,revision]);
  return crypto.subtle[mode]({name:'AES-GCM',iv,additionalData},secret,bytes);
 }
 async function remember(view){
  await rememberShared(initial,'shopping',view.cart.items.length||view.cart.past.length?[view.cart]:[],()=>{guard();return true},storage);
  guard();return view;
 }
 async function read(){
  if(!initial){
   const raw=(storage??localStorage).getItem(key);
   return raw?{revision:raw,cart:validate(JSON.parse(raw))}:{revision:null,cart:emptyCart()};
  }
  const {revision,list}=await request('shopping-read');
  if(!Number.isSafeInteger(revision)||revision<0||(!revision&&list))throw Error('Unable to read the list.');
  if(!revision)return remember({revision,cart:emptyCart()});
  if(!/^[\w-]{16}$/.test(list?.iv)||!/^[-\w]{24,60000}$/.test(list?.ciphertext))throw Error('Unable to read the list.');
  const data=await crypt('decrypt',revision,unpack(list.ciphertext),unpack(list.iv));guard();
  return remember({revision,cart:validate(JSON.parse(new TextDecoder().decode(data)))});
 }
 async function save(view,action){
  const cart=changeCart(view.cart,action);
  if(!initial){
   const write=()=>{
    const db=storage??localStorage;
    if(db.getItem(key)!==view.revision)throw conflict();
    const revision=JSON.stringify(cart);db.setItem(key,revision);
    return {revision,cart:validate(JSON.parse(revision))};
   };
   return globalThis.window?.navigator?.locks?navigator.locks.request(key,write):write();
  }
  const revision=view.revision+1,iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=pack(await crypt('encrypt',revision,encode(cart),iv));
  if(ciphertext.length>60000)throw Error('List full. Finish this trip or shorten a few item names.');
  await request('shopping-write',{iv:pack(iv),ciphertext:view.revision+'.'+ciphertext});
  return remember({cart,revision});
 }
 return {read,save,shared:!!initial};
}
