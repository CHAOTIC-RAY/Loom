import {validDate} from './model.js';
import {datesAccess,sealPage,openPage} from './loom-partner-dates-client.js';

export const prompts=['Free writing','Three things you did that made me happy','Three things you did that made me sad','Three things I appreciated about you','Three things I want us to try'];
export const emptyPage=()=>({prompt:0,text:'',photos:[]});
const utf8=new TextEncoder();
// The existing relay accepts 60,000 base64url characters including the GCM tag.
const maxPageBytes=60000*3/4-16;
function cleanLeaf(page){
 if(!Number.isInteger(page?.prompt)||!prompts[page.prompt]||typeof page.text!=='string'||page.text.length>1800||
    !Array.isArray(page.photos)||page.photos.length>2||[...page.photos].some(value=>typeof value!=='string'||value.length>17500||
     !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/u.test(value)))throw Error('Invalid notebook page.');
 const leaf={prompt:page.prompt,text:page.text,photos:[...page.photos]};
 if(page.book!==undefined){
  if(typeof page.book!=='string'||page.book.trim().length>48||/[\p{Cc}\u2028\u2029]/u.test(page.book.trim()))throw Error('Use a single heading of up to 48 characters.');
  if(page.book.trim())leaf.book=page.book.trim();
 }
 if(page.template!==undefined){
  if(typeof page.template!=='string'||page.template.length>40||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(page.template))throw Error('Invalid notebook template.');
  leaf.template=page.template;
 }
 return leaf;
}
export function bundlePages(flatPages){
 if(!Array.isArray(flatPages)||!flatPages.length||flatPages.length>12)throw Error('Choose 1 to 12 pages for the day.');
 let length=0,photos=0;
 const pages=Array.from(flatPages,page=>{
  if(page&&Object.hasOwn(page,'extra'))throw Error('Nested notebook pages are not supported.');
  const leaf=cleanLeaf(page);
  length+=leaf.text.length;photos+=leaf.photos.length;
  if(length>6000)throw Error('Shorten today’s writing to 6,000 characters across all pages.');
  if(photos>2)throw Error('Choose up to two photos across today’s pages.');
  return leaf;
 });
 const [first,...extra]=pages;
 if(extra.length)first.extra=extra;
 if(utf8.encode(JSON.stringify(first)).byteLength>maxPageBytes)throw Error('This day is full. Remove a photo or shorten the text.');
 return first;
}
export function cleanPage(page){
 if(!page||typeof page!=='object')throw Error('Invalid notebook page.');
 const {extra=[],...first}=page;
 if(!Array.isArray(extra)||extra.length>11)throw Error('Invalid additional notebook pages.');
 return bundlePages([first,...extra]);
}
export function pagesOf(page){
 const {extra=[],...first}=cleanPage(page);
 return [first,...extra];
}
const hasLeafContent=page=>Boolean(page?.text?.trim()||page?.photos?.length);
export const hasContent=page=>hasLeafContent(page)||Boolean(page?.extra?.some(hasLeafContent));
export const pageId=(day,role)=>day+'.'+role;
// A disconnected shared notebook must never silently fall back to a private
// page: unlinked shared drafts are stored in a separate local scope.
export const notebookScope=(mode,pair)=>mode==='private'?'personal':pair?.slot||'shared-unlinked';
export const notebookArchiveMatches=(mode,scope)=>mode==='private'?scope==='personal':scope!=='personal';
// Keep earlier pages read-only under their original keys. The new relay
// never receives an old revision, a local draft, or a private entry.
const slotId=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{22}$/u.test(value);
export async function linkedBookScopes(store,role,slot){
 const result=new Set([slot]);
 if(!slotId(slot))return result;
 const earlier=await store(role,slot+':predecessors');
 if(Array.isArray(earlier))for(const id of earlier)if(slotId(id))result.add(id);
 return result;
}
export async function continueBooks(store,role,previous,next){
 if(!slotId(previous)||!slotId(next)||previous===next)throw Error('Invalid notebook connection.');
 const earlier=await linkedBookScopes(store,role,previous);
 await store(role,next+':predecessors',[...earlier]);
}
export function bookClient(getPair,exchange){
 const pair=getPair(),role=pair?.owner?'owner':'partner';
 const check=()=>{
  const current=getPair();
  if(!pair||current?.slot!==pair.slot||current.key!==pair.key||current.owner!==pair.owner)throw Error('Partner connection changed. Reopen the notebook.');
 };
 async function request(action,payload){
  const auth={...pair,access:await datesAccess(pair)};
  check();
  let result;
  try{result=await exchange(action,auth,payload)}
  catch(error){
   if(!pair.owner||error.code!=='not-ready')throw error;
   check();await exchange('dates-init',auth,{ciphertext:auth.access});
   check();result=await exchange(action,auth,payload);
  }
  check();return result;
 }
 return {
  async index(){
   const {index}=await request('book-index');
   if(!index||Object.keys(index).length>40||Object.entries(index).some(([id,revision])=>
     !/^\d{4}-\d\d-\d\d\.(owner|partner)$/.test(id)||!validDate(id.slice(0,10))||!Number.isSafeInteger(revision)||revision<1))throw Error('Invalid book index.');
   return index;
  },
  async read(id){
   const packet=await request('book-read',{ciphertext:id});
   const page=cleanPage(await openPage(pair,id,packet));check();
   return {page,revision:packet.revision};
  },
  async write(day,revision,page){
   const {iv,ciphertext}=await sealPage(pair,pageId(day,role),revision+1,cleanPage(page));
   const saved=await request('book-write',{iv,ciphertext:day+'.'+revision+'.'+ciphertext});
   if(saved.revision!==revision+1)throw Error('Could not verify notebook update.');
   return saved.revision;
  }
 };
}
