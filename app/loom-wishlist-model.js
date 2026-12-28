export const wishCategories=['Date','Gift','Food','Place','Travel','Home','Someday','Other'];
export const wishlistLimits=Object.freeze({title:100,note:500,link:1000,items:100});
export const wishId=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

function field(value,key,label){
 if(value===undefined)return '';
 if(typeof value!=='string')throw Error('Check the '+label+'.');
 const text=value.trim();
 if(text.length>wishlistLimits[key])throw Error('Keep the '+label+' to '+wishlistLimits[key]+' characters or fewer.');
 return text;
}
export function normalizeWish(value){
 const title=field(value?.title,'title','wish title').replace(/\s+/gu,' ');
 if(!title)throw Error('Give your wish a title.');
 const note=field(value.note,'note','note'),link=field(value.link,'link','link');
 if(link){
  let url;
  try{url=new URL(link)}catch{}
  if(!/^https:\/\/[^/\\]/iu.test(link)||/[\s\\\u0000-\u001f]/u.test(link)||url?.protocol!=='https:'||url.username||url.password)
   throw Error('Enter a full https:// link without a username or password.');
 }
 if(value.category!==undefined&&!wishCategories.includes(value.category))throw Error('Choose a wish category.');
 return {title,note,link,...(value.category?{category:value.category}:{})};
}

// A private wish has no relay identifier. Its storage and edits are scoped
// only to this device and role, even as a connection ends or starts.
export function privateWishlist(role,storage=globalThis.localStorage){
 if(!['owner','partner'].includes(role))throw Error('Unknown wishlist.');
 const key='loom-private-wishes-v1:'+role;
 function read(){
  try{
   const rows=JSON.parse(storage.getItem(key)??'[]'),ids=new Set();
   if(!Array.isArray(rows)||rows.length>wishlistLimits.items)throw Error();
   return rows.map(row=>{
    if(row.author!==role||!row.id.startsWith('local:')||!wishId.test(row.id.slice(6))||ids.has(row.id)||
      typeof row.done!=='boolean'||!Number.isSafeInteger(row.version)||row.version<1)throw Error();
    ids.add(row.id);
    return {...normalizeWish(row),author:role,id:row.id,done:row.done,version:row.version};
   });
  }catch{throw Error('Could not read your private wishlist on this device.')}
 }
 async function change(item,update){
  const apply=()=>{
   const rows=read();
   const index=item?rows.findIndex(row=>row.id===item.id&&row.version===item.version):-1;
   if(item&&index<0)throw Error('This wish changed. Reopen your private wishlist.');
   if(!item&&rows.length>=wishlistLimits.items)throw Error('Your private wishlist is full. Remove a wish first.');
   const next=update(rows[index]);
   if(item)rows.splice(index,1,...(next?[{...next,version:item.version+1}]:[]));
   else rows.unshift({...next,author:role,id:'local:'+crypto.randomUUID(),version:1,done:false});
   try{storage.setItem(key,JSON.stringify(rows))}catch{throw Error('Could not save your wish. Check device storage.')}
   return rows;
  };
  const locks=globalThis.window?.navigator?.locks;
  return locks?.request?locks.request(key,apply):apply();
 }
 return {read,add:value=>change(null,()=>normalizeWish(value)),
  edit:(item,value)=>change(item,row=>({...row,...normalizeWish(value)})),
  toggle:item=>change(item,row=>({...row,done:!row.done})),
  remove:item=>change(item,()=>null)};
}
