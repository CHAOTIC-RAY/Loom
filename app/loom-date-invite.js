export function inviteGoogleLink(input){
 const raw=String(input||'').trim();
 if(raw.length>1800)return null;
 let u;try{u=new URL(raw)}catch{return null}
 if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 const google=['google.com','www.google.com','maps.google.com'].includes(u.hostname);
 if(u.hostname==='maps.app.goo.gl'&&/^\/[\w-]{4,80}\/?$/.test(u.pathname))return u.href;
 if(google&&(/^\/maps(?:\/|$)/.test(u.pathname)||u.hostname==='maps.google.com'&&u.pathname==='/'))return u.href;
 return null;
}
export function inviteMapMedia(input){
 let raw=String(input||'').trim();
 if(raw.length>9000)return null;
 if(raw.startsWith('<iframe'))raw=raw.match(/(?:\s)src=(?:"([^"]+)"|'([^']+)')/i)?.slice(1).find(Boolean)||'';
 let u;try{u=new URL(raw.replace(/&amp;/g,'&'))}catch{return null}
 if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 if(u.hostname==='www.google.com'&&u.pathname==='/maps/embed'&&u.searchParams.has('pb'))return {kind:'embed',url:u.href};
 if(u.hostname==='maps.googleapis.com'&&u.pathname==='/maps/api/staticmap'&&u.searchParams.has('key'))return {kind:'image',url:u.href};
 return null;
}
export function inviteStaticMapForVenue(link,venue,credentials){
 const key=String(credentials||'').trim(),named=String(venue||'').trim().slice(0,110);
 if(!/^[A-Za-z0-9_-]{25,70}$/.test(key))return null;
 const valid=inviteGoogleLink(link);let place='';
 if(valid){
  const u=new URL(valid);
  if(u.hostname!=='maps.app.goo.gl'){
   place=u.searchParams.get('query')||u.searchParams.get('q')||'';
   const pin=u.pathname.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
   const title=u.pathname.match(/\/place\/([^/]+)/)?.[1];
   if(!place&&pin)place=pin[1]+','+pin[2];
   if(!place&&title)try{place=decodeURIComponent(title).replace(/\+/g,' ')}catch{}
   if(!place&&/\/@/.test(u.pathname))return null;
  }
 }
 place=(place||named).trim();
 if(!place||place.length>150||/[|<>\r\n]/.test(place))return null;
 const point=place.match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);
 if(point&&(Math.abs(+point[1])>90||Math.abs(+point[2])>180))return null;
 const u=new URL('https://maps.googleapis.com/maps/api/staticmap');
 for(const [k,v] of Object.entries({size:'600x280',scale:'1',zoom:'15',markers:'color:0x9e4268|'+place,center:place,key}))u.searchParams.set(k,v);
 return {kind:'image',url:u.href};
}
export const inviteArtList=[
 ['candlelight-for-two','Candlelight for Two',true],['beach-date','Beach Date',true],['lagoon-swim','Lagoon Swim',true],
 ['two-cocoa-cups','Two Cocoa Cups',true],['lantern-steps','Lantern Steps',true],['lagoon-picnic','Lagoon Picnic',true],
 ['after-the-rain','After the Rain',false],['moon-ferry','Moon Ferry',false],['peach-hour','Peach Hour',false]
];
const themes={
 midnight:{name:'Midnight',bg:'#251b37',text:'#fff3ee',muted:'#e1c6de',accent:'#f5a8c0',line:'#563a60'},
 petal:{name:'Petal pink',bg:'#fff4f3',text:'#482441',muted:'#71465f',accent:'#984566',line:'#eccbd7'},
 ivory:{name:'Warm ivory',bg:'#fcf1de',text:'#3b2d43',muted:'#634d58',accent:'#8d4c59',line:'#e3c9b5'},
 cherry:{name:'Black cherry',bg:'#391e30',text:'#fff4ed',muted:'#e6c8c9',accent:'#ffb7a8',line:'#684356'}
};
const defaultArt=id=>({preview:'./assets/date-invites/'+id+'.webp',gif:'./assets/date-invites/'+id+'.gif',still:'./assets/date-invites/'+id+'-still.webp'});
const n=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const add=(e,...child)=>{e.append(...child.filter(Boolean));return e};
const btn=(text,fn,cls='quiet')=>Object.assign(n('button',text,cls),{type:'button',onclick:fn});
const field=(label,el)=>add(n('label'),n('span',label),el);
const input=(value='',maxLength=80,type='text')=>Object.assign(n('input'),{type,value,maxLength});
function pretty(raw){
 const date=new Date(raw+'T12:00:00');
 return Number.isNaN(+date)?'Choose a date':new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(date);
}
function niceTime(value){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return '';
 const [h,m]=value.split(':').map(Number),v=new Date(2000,0,1,h,m);
 return new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(v);
}
function loadImage(src){
 return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{img.onload=img.onerror=null;resolve(img)};img.onerror=()=>reject(Error('This artwork could not open.'));img.src=src});
}
function filename(kind){return 'loom-invite-'+Date.now()+'.'+kind}
function localDownload(blob,name){
 if(window.LoomAndroid){
  if(typeof window.LoomAndroid.saveInvitationFile!=='function')return Promise.reject(Error('This Loom version cannot save invite images on Android.'));
  return new Promise((resolve,reject)=>{const r=new FileReader();
   r.onerror=()=>reject(Error('Could not read the invite file.'));
   r.onload=()=>{const encoded=String(r.result).split(',',2)[1];
    try{if(window.LoomAndroid.saveInvitationFile(encoded,name,blob.type)!=='ok')throw Error();resolve('Choose where to save your invite, then share it in Telegram.')}
    catch{reject(Error('Android could not open the save picker.'))}
   };
   r.readAsDataURL(blob);
  });
 }
 const href=URL.createObjectURL(blob),link=Object.assign(n('a'),{href,download:name});link.click();setTimeout(()=>URL.revokeObjectURL(href),20000);
 return Promise.resolve('Invite downloaded. You can send it in Telegram.');
}
function lines(ctx,txt,width,count){
 const words=txt.trim().split(/\s+/).filter(Boolean),out=[];let line='';
 for(let w of words){
  if(ctx.measureText(w).width>width){while(w.length>1&&ctx.measureText(w+'…').width>width)w=w.slice(0,-1);w+='…'}
  if(!line||ctx.measureText(line+' '+w).width<=width){line+=(line?' ':'')+w;continue}
  out.push(line);line=w;if(out.length===count)break;
 }
 if(out.length<count&&line)out.push(line);
 return out;
}
export function inviteCanvas(context,art,data,palette,pixel){
 const c=context,W=c.canvas.width,H=c.canvas.height,artH=210,p=palette;
 c.fillStyle=p.bg;c.fillRect(0,0,W,H);
 const aw=art.width||art.naturalWidth,ah=art.height||art.naturalHeight,ratio=Math.max(W/aw,artH/ah),dw=Math.round(aw*ratio),dh=Math.round(ah*ratio);
 c.save();c.beginPath();c.rect(0,0,W,artH);c.clip();c.imageSmoothingEnabled=!pixel;c.drawImage(art,Math.round((W-dw)/2),Math.round((artH-dh)/2),dw,dh);c.restore();
 c.fillStyle=p.accent;c.fillRect(0,artH,W,3);
 c.fillStyle=p.accent;c.font='bold 12px system-ui';c.fillText('AN INVITATION FOR TWO',20,238);
 c.fillStyle=p.text;c.font='bold 26px system-ui';
 for(const [i,l] of lines(c,data.title||'Date night',320,2).entries())c.fillText(l,20,269+i*25);
 c.fillStyle=p.muted;c.font='14px system-ui';
 for(const [i,l] of lines(c,data.message,320,2).entries())c.fillText(l,20,319+i*19);
 c.fillStyle=p.line;c.fillRect(20,353,320,1);
 for(const [x,label,value,width] of [[20,'WHEN',pretty(data.date),142],[171,'TIME',niceTime(data.time)||'—',73],[257,'FROM',data.from||'—',83]]){
  c.fillStyle=p.accent;c.font='bold 10px system-ui';c.fillText(label,x,374);
  c.fillStyle=p.text;c.font='13px system-ui';
  for(const [i,l] of lines(c,value,width,2).entries())c.fillText(l,x,394+i*16);
 }
 if(data.venue){
  c.fillStyle=p.accent;c.font='bold 10px system-ui';c.fillText('WHERE',20,430);
  c.fillStyle=p.text;c.font='14px system-ui';c.fillText(lines(c,data.venue,320,1)[0]||'',20,451);
 }
}
export function mountDateInvite(host,{title='',date='',sample=false,pickArt=defaultArt,previewMapKey=false,fluffyArt=id=>'./assets/'+id+'.webp',codec=()=>globalThis.LoomGif,onClose}={}){
 const wrap=n('section',null,'loom-invite-studio'),mediaQuery=matchMedia('(prefers-reduced-motion: reduce)');
 const heading=n('h2','Make an invitation');
 const titleIn=input(title),day=input(date,10,'date'),time=input(sample?'19:30':'',5,'time'),from=input(sample?'Pia':'',36),venue=input(sample?'Marigold Café':'',110);
 const note=Object.assign(n('textarea'),{maxLength:132,rows:2,value:sample?'Save me the seat next to you.':''});
 const placeLink=input('',1800,'url');placeLink.placeholder='https://maps.app.goo.gl/…';
 const palette=n('select'),kind=n('select');
 for(const [key,v] of Object.entries(themes))palette.append(Object.assign(n('option',v.name),{value:key}));
 for(const [key,t] of [['pixel','Pixel scenes'],['fluffy','Loom characters'],['photo','My photo']])kind.append(Object.assign(n('option',t),{value:key}));
 const set=n('div',null,'loom-invite-art-options'),card=n('article',null,'loom-invite-card');
 const hero=n('img',null,'loom-invite-hero');hero.alt='';
 const live=n('p','','loom-invite-status');live.setAttribute('role','status');
 const mapMessage=n('p','','muted loom-invite-map-status');mapMessage.setAttribute('role','status');
 const mapSlot=n('div',null,'loom-invite-map');mapSlot.hidden=true;
 const mapLink=Object.assign(n('a','Open in Google Maps ↗','quiet'),{target:'_blank',rel:'noopener noreferrer'});mapLink.hidden=true;
 const imageSource=input('',9000);imageSource.autocomplete='off';
 const browserKey=input('',70,'password');browserKey.autocomplete='off';
 const isNative=Boolean(window.LoomAndroid);
 if(isNative){mapLink.addEventListener('click',event=>{const url=inviteGoogleLink(placeLink.value);if(url&&typeof window.LoomAndroid.openSource==='function'){event.preventDefault();window.LoomAndroid.openSource(url)}})}
 const chosenMedia=btn('Show Google map',()=>showMap());
 const file=Object.assign(n('input'),{type:'file',accept:'image/png,image/jpeg,image/webp'});
 const save=btn('Download invite GIF',()=>void exportInvite(),'primary');
 const copy=btn('Copy venue link',async()=>{const url=inviteGoogleLink(placeLink.value);if(!url)return;try{
  if(window.LoomAndroid?.copyPartnerCode?.(url)!==true)await navigator.clipboard.writeText(url);
  live.textContent='Venue link copied. Paste it alongside the invite.';
 }catch{live.textContent='Couldn’t copy the link. You can select it in the Google Maps field.'}});
 const pictureOptions=add(n('div',null,'loom-invite-options'),field('Artwork',kind),field('Card colour',palette),set,field('Upload your artwork',file));
 const locOptions=add(n('details',null,'loom-invite-location'),n('summary','Google Maps (optional)'),
  field('Google Maps link',placeLink),!isNative&&field('Google Maps embed HTML or Static Maps image URL',imageSource),
  !isNative&&previewMapKey&&field('Maps Static API key for this preview (not saved)',browserKey),
  n('p',isNative?'The link opens outside Loom in Google Maps. It is not attached to your GIF.':'A share link opens in Google Maps. To see the map here, paste Google Maps’ “Embed a map” HTML or a working Static Maps image URL. Only load a map when you’re ready to share the location with Google.','muted'),
  add(n('div',null,'partner-date-actions'),!isNative&&chosenMedia,mapLink,copy),mapMessage);
 const values=add(n('div',null,'loom-invite-values'),
  field('Invite title',titleIn),field('Date',day),field('Time (optional)',time),field('From (optional)',from),field('Venue (optional)',venue),field('Message (optional)',note));
 let artId=inviteArtList[0][0],photo=null,fluffy='peony',working=false,stopped=false;
 const titleOut=n('h3'),msgOut=n('p',null,'loom-invite-message'),whenOut=n('p',null,'loom-invite-when'),venueOut=n('p',null,'loom-invite-venue');
 card.append(hero,add(n('div',null,'loom-invite-paper'),n('p','AN INVITATION FOR TWO','eyebrow'),titleOut,msgOut,whenOut,venueOut,mapSlot));
 wrap.append(add(n('header',null,'loom-invite-header'),heading,onClose&&btn('Back to dates',onClose)),add(n('div',null,'loom-invite-layout'),card,add(n('div',null,'loom-invite-controls'),values,pictureOptions,locOptions)),add(n('div',null,'partner-date-actions loom-invite-export'),save),
  n('p','Your map is shown in the preview only. The exported card includes the venue name you enter. Nothing is sent to your partner automatically.','muted'),live);
 host.append(wrap);
 function snapshot(){
  return {title:titleIn.value.trim(),date:day.value,time:time.value,from:from.value.trim(),venue:venue.value.trim(),message:note.value.trim()};
 }
 function currentArt(){
  if(kind.value==='pixel')return pickArt(artId);
  if(kind.value==='fluffy')return {preview:fluffyArt(fluffy)};
  return {preview:photo};
 }
 function refreshLinks(){
  const u=inviteGoogleLink(placeLink.value);
  mapLink.hidden=!u;copy.hidden=!u;if(u)mapLink.href=u;else mapLink.removeAttribute('href');
 }
 function render(){
  const d=snapshot(),p=themes[palette.value],a=currentArt(),isPixel=kind.value==='pixel';
  for(const [k,v] of Object.entries(p))if(k!=='name')card.style.setProperty('--invite-'+k,v);
  const src=(isPixel&&mediaQuery.matches?a.still:null)||a.preview;
  if(src){if(hero.getAttribute('src')!==src)hero.src=src;hero.hidden=false}else{hero.removeAttribute('src');hero.hidden=true}
  hero.classList.toggle('is-pixel',isPixel);hero.classList.toggle('is-fluffy',kind.value==='fluffy');
  titleOut.textContent=d.title||'Date night';msgOut.textContent=d.message;msgOut.hidden=!d.message;
  whenOut.textContent=[pretty(d.date),niceTime(d.time),d.from?'From '+d.from:''].filter(Boolean).join('  •  ');
  venueOut.textContent=d.venue;venueOut.hidden=!d.venue;
  file.parentElement.hidden=kind.value!=='photo';
  save.textContent=isPixel?'Download invite GIF':'Download invite PNG';save.disabled=working||!src;
  refreshLinks();
  for(const b of set.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.art===(isPixel?artId:fluffy)));
 }
 function options(){
  set.replaceChildren();
  if(kind.value==='pixel'){
   for(const duo of [true,false]){
    const group=n('section',null,'loom-invite-art-group'),items=n('div',null,'loom-invite-thumbs');
    group.append(n('h3',duo?'Pia & Ember':'Scenery'),items);
    for(const [id,name,hasDuo] of inviteArtList)if(hasDuo===duo){
     const b=btn('',()=>{artId=id;render()},'loom-invite-thumb');b.dataset.art=id;
     const img=Object.assign(n('img'),{src:pickArt(id).still,alt:'',loading:'lazy'});b.append(img,n('span',name));items.append(b);
    }
    set.append(group);
   }
  }else if(kind.value==='fluffy'){
   for(const [id,name] of [['peony','Pia'],['tulip','Tulip'],['poppy','Poppy'],['cosmos','Cosmos']]){
    const b=btn(name,()=>{fluffy=id;render()});b.dataset.art=id;set.append(b);
   }
  }
  render();
 }
 function showMap(){
  if(isNative)return; // Never expose the Android JavaScript bridge to a third-party frame.
  const explicit=imageSource.value.trim(),link=inviteGoogleLink(placeLink.value);
  const found=explicit?inviteMapMedia(explicit):previewMapKey?inviteStaticMapForVenue(link,venue.value,browserKey.value):null;
  mapSlot.replaceChildren();mapSlot.hidden=true;
  if(!found){
   mapMessage.textContent=explicit?'That isn’t a supported Google Maps embed or Static Maps image URL.':link?'Your link is ready to open. Paste Google Maps embed HTML or a working Static Maps image URL to preview it here.':'Add a Google Maps embed or a working Static Maps image URL first.';
   return;
  }
  mapMessage.textContent='Loading from Google Maps…';mapSlot.hidden=false;
  if(found.kind==='embed'){
   const f=Object.assign(n('iframe'),{title:'Google Maps venue preview',referrerPolicy:'no-referrer',loading:'lazy'});
   f.addEventListener('load',()=>{if(f.isConnected)mapMessage.textContent='Interactive map from Google Maps.'},{once:true});
   f.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
   f.src=found.url;mapSlot.append(f);
  }else{
   const img=Object.assign(n('img'),{alt:'Google Maps location image',referrerPolicy:'strict-origin-when-cross-origin'});
   img.onload=()=>{if(img.isConnected)mapMessage.textContent='Image served directly by Google Maps.'};
   img.onerror=()=>{if(img.isConnected){mapSlot.replaceChildren();mapSlot.hidden=true;mapMessage.textContent='Google didn’t load this image. Check the Maps Static API key or signed URL.'}};
   img.src=found.url;mapSlot.append(img);
  }
  mapSlot.scrollIntoView({block:'nearest'});
 }
 async function exportInvite(){
  if(working||stopped)return;const d=snapshot();if(!d.title||!d.date){live.textContent='Add a title and date before exporting.';(!d.title?titleIn:day).focus();return}
  const pix=kind.value==='pixel',a=currentArt(),pal=themes[palette.value];if(!a.preview)return;
  working=true;render();live.textContent='Rendering your invite…';
  try{
   const canvas=Object.assign(n('canvas'),{width:360,height:470}),c=canvas.getContext('2d',{willReadFrequently:pix});
   let blob;
   if(pix){
    const runtime=await codec();if(!runtime?.decodeGif||!runtime?.encodeGif)throw Error('Could not load the animation exporter.');
    const res=await fetch(a.gif);if(!res.ok)throw Error('Could not open the animation.');
    const gif=runtime.decodeGif(await res.arrayBuffer());
    const layer=Object.assign(n('canvas'),{width:gif.width,height:gif.height}),g=layer.getContext('2d');
    const frames=[];
    for(const f of gif.frames){
     g.putImageData(new ImageData(f.rgba,gif.width,gif.height),0,0);inviteCanvas(c,layer,d,pal,true);
     frames.push({rgba:c.getImageData(0,0,canvas.width,canvas.height).data,delayMs:f.delayMs});
    }
    live.textContent='Packing the animation…';await new Promise(r=>setTimeout(r,0));
    blob=new Blob([runtime.encodeGif(frames,{width:canvas.width,height:canvas.height,loop:0})],{type:'image/gif'});
   }else{
    inviteCanvas(c,await loadImage(a.preview),d,pal,false);
    blob=await new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error('Could not export image.')),'image/png'));
   }
   if(!stopped)live.textContent=await localDownload(blob,filename(pix?'gif':'png'));
  }catch(err){if(!stopped)live.textContent=err.message||'Could not export the invite.'}
  finally{working=false;if(!stopped)render()}
 }
 file.onchange=async()=>{
  const f=file.files?.[0];if(!f)return;
  if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>8*1024*1024){live.textContent='Choose a JPG, PNG, or WebP under 8 MB.';return}
  const url=URL.createObjectURL(f);
  try{
   const img=await loadImage(url);
   if(stopped||img.naturalWidth*img.naturalHeight>24000000){URL.revokeObjectURL(url);if(!stopped)live.textContent='Choose a smaller photo.';return}
   if(photo)URL.revokeObjectURL(photo);photo=url;render();
  }catch{URL.revokeObjectURL(url);if(!stopped)live.textContent='Could not open the photo.'}
 };
 for(const e of [titleIn,day,time,from,venue,note,placeLink,palette])e.addEventListener('input',()=>{if(e===venue||e===placeLink){mapSlot.replaceChildren();mapSlot.hidden=true;mapMessage.textContent=''}render()});
 kind.onchange=options;mediaQuery.addEventListener('change',render);
 options();
 return {root:wrap,stop(){stopped=true;mediaQuery.removeEventListener('change',render);if(photo)URL.revokeObjectURL(photo);hero.removeAttribute('src');mapSlot.replaceChildren()}};
}

