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
