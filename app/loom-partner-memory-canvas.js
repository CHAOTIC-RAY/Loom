// Rendering helpers. Keep the committed charcoal cached as a separate transparent layer.
export const MEMORY_MAX_JPEG_BYTES = 175 * 1024;
const MAX_INPUT_BYTES = 24 * 1024 * 1024;
const MAX_SIDE = 640;
const PHOTO_TYPES = new Set(['image/jpeg','image/png','image/webp','image/heic','image/heif','']);
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const random = (n) => {
  let h = (n ^ (n >>> 16)) * 0x45d9f3b | 0;
  h = (h ^ (h >>> 16)) * 0x45d9f3b | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const canvasFor = (doc,w,h) => Object.assign(doc.createElement('canvas'),{width:w,height:h});
const dimensions = (w,h,max) => {
  const factor = Math.min(1,max/Math.max(w,h));
  return [Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor))];
};
function getImage(doc,src){
  const img = doc.createElement('img');
  img.decoding='async';
  return new Promise((resolve,reject)=>{
    img.onload=()=>resolve(img);
    img.onerror=()=>reject(Error('This image could not be opened.'));
    img.src=src;
  });
}
async function isRasterPhoto(blob){
  if(!blob||!PHOTO_TYPES.has(blob.type)||blob.size<12||blob.size>MAX_INPUT_BYTES)return false;
  const h=new Uint8Array(await blob.slice(0,32).arrayBuffer());
  const str=(start,end)=>String.fromCharCode(...h.slice(start,end));
  return (h[0]===0xff&&h[1]===0xd8&&h[2]===0xff) ||
    [137,80,78,71,13,10,26,10].every((v,i)=>h[i]===v) ||
    (str(0,4)==='RIFF'&&str(8,12)==='WEBP') ||
    (str(4,8)==='ftyp'&&/^(?:heic|heix|hevc|hevx|mif1|msf1)$/.test(str(8,12)));
}
export async function loadPhoto(doc, blob) {
  if (!await isRasterPhoto(blob))
    throw Error('Choose a JPEG, PNG or WebP photo under 24 MB.');
  const u=URL.createObjectURL(blob);
  try{
    const img=await getImage(doc,u);
    const [w,h]=dimensions(img.naturalWidth,img.naturalHeight,MAX_SIDE);
    if (w<32 || h<32) throw Error('Choose a photo that is at least 32 pixels wide and tall.');
    const photo=canvasFor(doc,w,h),ctx=photo.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);
    return photo;
  }finally{URL.revokeObjectURL(u);}
}
export async function loadSticker(doc, src) {
  const u=new URL(src,doc.baseURI);
  if(u.origin!==doc.location.origin||!/^https?:$/.test(u.protocol)||!/\.(?:png|webp|svg)$/i.test(u.pathname)||u.search||u.hash)
    throw Error('This sticker is not part of the local pack.');
  return getImage(doc,u.href);
}
export function newLayer(doc,photo){return canvasFor(doc,photo.width,photo.height);}
export function captureFrame(doc,video,{square=false,mirror=false}={}) {
  const w=video.videoWidth,h=video.videoHeight;
  if(!w||!h)return null;
  const edge=Math.min(w,h),cropW=square?edge:w,cropH=square?edge:h;
  const [width,height]=dimensions(cropW,cropH,MAX_SIDE),result=canvasFor(doc,width,height),ctx=result.getContext('2d');
  if(mirror){ctx.translate(width,0);ctx.scale(-1,1);}
  ctx.drawImage(video,(w-cropW)/2,(h-cropH)/2,cropW,cropH,0,0,width,height);
  return result;
}
export function charcoal(ctx, stroke) {
  const [first]=stroke.points;
  if(!first)return;
  ctx.save();
  ctx.fillStyle=ctx.strokeStyle=stroke.color;
  ctx.lineCap=ctx.lineJoin='round';
  ctx.lineWidth=stroke.size*.64;
  ctx.globalAlpha=.55;
  ctx.beginPath();ctx.moveTo(first.x,first.y);
  for(const point of stroke.points.slice(1))ctx.lineTo(point.x,point.y);
  ctx.stroke();
  for(let i=0;i<stroke.points.length;i++){
    const a=stroke.points[Math.max(i-1,0)],b=stroke.points[i],dist=Math.hypot(a.x-b.x,a.y-b.y);
    const count=Math.max(1,Math.ceil(dist/2));
    for(let j=1;j<=count;j++){
      const t=j/count, x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
      for(let k=0;k<4;k++){
        const seed=(stroke.seed^((i+1)*4591+(j+1)*719+k*283))|0;
        const angle=random(seed)*Math.PI*2, spread=random(seed+73)*stroke.size*.75;
        ctx.globalAlpha=.08+random(seed+139)*.5;
        const dot=.7+random(seed+146)*stroke.size*.32;
        ctx.fillRect(x+Math.cos(angle)*spread,y+Math.sin(angle)*spread,dot,dot);
      }
    }
  }
  if(stroke.points.length===1){
    ctx.globalAlpha=.6;ctx.beginPath();ctx.arc(first.x,first.y,stroke.size*.35,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
export function stickerRect(s){return [s.x-s.w/2,s.y-s.h/2,s.w,s.h];}
export function stickerHandle(s,photo){
  return {x:clamp(s.x+s.w/2,0,photo.width),y:clamp(s.y+s.h/2,0,photo.height)};
}
export function drawMemory(ctx,{photo,ink,live,stickers,selected=null}){
  ctx.clearRect(0,0,photo.width,photo.height);
  ctx.drawImage(photo,0,0);
  ctx.drawImage(ink,0,0);
  if(live)charcoal(ctx,live);
  for(const s of stickers)ctx.drawImage(s.image,...stickerRect(s));
  const s=stickers.find(v=>v.key===selected);
  if(s){
    ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.strokeRect(...stickerRect(s));
    ctx.lineWidth=1.5;ctx.strokeStyle='#38232e';ctx.setLineDash([5,4]);ctx.strokeRect(...stickerRect(s));
    const handle=stickerHandle(s,photo);ctx.setLineDash([]);ctx.lineWidth=2;ctx.fillStyle='#fff';ctx.beginPath();
    ctx.arc(handle.x,handle.y,Math.min(photo.width,photo.height)*.019,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
  }
}
export function resizeSticker(s, photo, fraction) {
  const short=Math.min(photo.width,photo.height), max=Math.min(photo.width,photo.height)*.78;
  const long=clamp(short*fraction,short*.12,max);
  const aspect=s.image.naturalWidth/s.image.naturalHeight;
  return {...s,w:aspect>=1?long:long*aspect,h:aspect>=1?long/aspect:long};
}
export function moveSticker(s,photo,x,y){
  // Preserve a visible part of the sticker in the frame while allowing edge placement.
  return {...s,x:clamp(x,s.w*.1,photo.width-s.w*.1),y:clamp(y,s.h*.1,photo.height-s.h*.1)};
}
const encode=(canvas,quality)=>new Promise((resolve,reject)=>{
  try{canvas.toBlob(resolve,'image/jpeg',quality);}catch(e){reject(e);}
});
export async function exportMemory(doc,state,{limit=MEMORY_MAX_JPEG_BYTES}={}) {
  const {photo}=state, rendered=newLayer(doc,photo);
  drawMemory(rendered.getContext('2d'),{...state,live:null,selected:null});
  for(const cap of [640,544,448,360,288]){
    const [w,h]=dimensions(photo.width,photo.height,cap);
    const c=w===rendered.width&&h===rendered.height?rendered:canvasFor(doc,w,h);
    if(c!==rendered)c.getContext('2d').drawImage(rendered,0,0,w,h);
    for(const quality of [.88,.75,.62,.51]){
      const data=await encode(c,quality);
      if(data?.type==='image/jpeg'&&data.size>0&&data.size<=limit)return data;
    }
  }
  throw Error('This photo is too large to send. Try a different photo.');
}
