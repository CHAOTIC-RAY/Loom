import {petPixelSprite} from './loom-home-pet-sprites.js';

// Only characters are rasterized on a tiny grid. Illustrated furnishings stay smooth.
const cached=new Map();
const surface=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function bounds(img){
 const n=96,c=surface(n,n),cx=c.getContext('2d',{willReadFrequently:true});
 cx.drawImage(img,0,0,n,n);
 const p=cx.getImageData(0,0,n,n).data;
 let l=n,t=n,r=0,b=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(p[(y*n+x)*4+3]>=145){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1)}
 if(r<=l||b<=t)return [0,0,img.naturalWidth,img.naturalHeight];
 const x=Math.max(0,l-2)*img.naturalWidth/n,y=Math.max(0,t-2)*img.naturalHeight/n;
 return [x,y,Math.min(n,r+2)*img.naturalWidth/n-x,Math.min(n,b+2)*img.naturalHeight/n-y];
}
function petCanvas(pet){
 const sprite=petPixelSprite(pet);
 if(!sprite)return null;
 const small=surface(sprite.width,sprite.height);
 const g=small.getContext('2d');
 for(let i=0;i<sprite.pixels.length;i++){
  const n=sprite.pixels[i];if(n<0)continue;
  g.fillStyle=sprite.palette[n];g.fillRect(i%sprite.width,Math.floor(i/sprite.width),1,1);
 }
 return small;
}
export function homeResidentPixels(actor){
 if(actor?.pet){
  const p=actor.pet,key='pet:'+p.id+':'+p.look+':'+p.stage;
  if(!cached.has(key))cached.set(key,Promise.resolve(petCanvas(p)));
  return cached.get(key);
 }
 const src=actor?.src;if(!src)return Promise.resolve(null);
 if(!cached.has(src)){
  const raw=new Image();raw.src=src;
  cached.set(src,raw.decode().then(()=>{
   const [x,y,w,h]=bounds(raw),ratio=Math.min(27/w,27/h);
   const small=surface(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)));
   const g=small.getContext('2d');g.imageSmoothingEnabled=false;
   g.drawImage(raw,x,y,w,h,0,0,small.width,small.height);
   return small;
  }).catch(()=>null));
 }
 return cached.get(src);
}
export const loadHomeResidents=actors=>Promise.all(actors.map(async item=>({...item,img:await homeResidentPixels(item)})));
