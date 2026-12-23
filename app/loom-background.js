import {pickPhoto} from './loom-photo-input.js';

const modes={default:'Loom original',flower:'Growing flowers',dawn:'Sunrise gradient',lagoon:'Lagoon gradient',photo:'My photo'};
const filters={natural:'Original',pixel:'Pixelated',soft:'Soft focus',mono:'Black and white',warm:'Warm film',cool:'Cool tint'};
const filterCss={natural:'none',pixel:'none',soft:'blur(6px)',mono:'grayscale(1)',warm:'sepia(.48) saturate(1.3)',cool:'hue-rotate(35deg) saturate(.8)'};
const key=role=>'loom-background-v1:'+role;
function read(role){
 try{return JSON.parse(localStorage.getItem(key(role)))||{mode:'default'}}catch{return {mode:'default'}}
}
const clamp=n=>Math.max(0,Math.min(n));
function flower(ctx,x,y,height,direction,t){
 ctx.save();ctx.translate(x,y);ctx.scale(direction*height,height);
 const growth=.33+.67*t,tip=.08*Math.sin(growth*4);
 ctx.strokeStyle='#49846c';ctx.lineWidth=.011;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(0,0);
 ctx.bezierCurveTo(-.11,-growth*.37,tip+.1,-growth*.65,tip,-growth);ctx.stroke();
 for(let i=0;i<5;i++){
  const pos=.16+i*.155,scale=.78*clamp((growth-pos)*5);
  if(!scale)continue;
  const u=pos/growth;
  const offset=3*(1-u)**2*u*(-.11)+3*(1-u)*u*u*(tip+.1)+u**3*tip;
  ctx.save();ctx.translate(offset,-pos);ctx.scale(i%2?-scale:scale,scale);
  ctx.rotate(i%2?-.15:.15);
  ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(.08,-.18,.17,-.12,.23,-.18);
  ctx.bezierCurveTo(.2,-.04,.13,.015,0,0);ctx.fillStyle=i%2?'#64a486':'#558c73';ctx.fill();
  ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(.11,-.09,.18,-.13);
  ctx.strokeStyle='#e7f3bf';ctx.lineWidth=.004;ctx.stroke();ctx.restore();
 }
 ctx.translate(tip,-growth);ctx.rotate(.24*t);
 const bloom=.25+.75*clamp((t-.26)*1.45);
 ctx.scale(bloom,bloom);
 for(let layer=0;layer<3;layer++){
  const radius=[.166,.123,.084][layer],count=10-layer;
  for(let i=0;i<count;i++){
   ctx.rotate(2*Math.PI/count);
   const color=ctx.createLinearGradient(0,0,0,-radius);
   color.addColorStop(0,'#9c2856');color.addColorStop(1,['#f59aac','#fbc6b2','#fff0bd'][layer]);
   ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,0);
   ctx.bezierCurveTo(-radius*.72,-radius*.86,-radius*.1,-radius*1.22,0,-radius*.93);
   ctx.bezierCurveTo(radius*.3,-radius*1.18,radius*.66,-radius*.62,0,0);ctx.fill();
  }
  ctx.rotate(.24);
 }
 ctx.fillStyle='#f5ae40';ctx.beginPath();ctx.arc(0,0,.04,0,2*Math.PI);ctx.fill();
 ctx.restore();
}
function paint(canvas,prefs,t){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const scale=Math.min(devicePixelRatio,1.5);
 if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
 }
 const ctx=canvas.getContext('2d');
 ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
 if(prefs.mode==='flower'){
  flower(ctx,w*.87,h*1.01,Math.min(h*.82,w*1.58),-1,t);
  flower(ctx,w*.14,h*1.02,Math.min(h*.63,w),1,clamp(t*1.25-.18));
 }else{
  const col=prefs.mode==='dawn'?['#f1949c','#f5bc61','#ba88d9']:['#55c9b7','#6da6ed','#afa0dd'];
  const grad=ctx.createLinearGradient(w*t,0,w*(1-t),h);
  grad.addColorStop(0,col[0]);grad.addColorStop(.18+.64*t,col[1]);grad.addColorStop(1,col[2]);
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 }
}
function surface(root,prefs){
 root.replaceChildren();
 const canvas=document.createElement('canvas');root.append(canvas);
 canvas.style.opacity=String((prefs.strength??32)/100);
 if(prefs.mode!=='photo')return t=>paint(canvas,prefs,t);
 const image=new Image();
 canvas.style.filter=filterCss[prefs.filter]||'none';
 if(prefs.filter==='pixel')canvas.style.imageRendering='pixelated';
 image.onload=()=>{
  const ratio=prefs.filter==='pixel'?Math.min(1,60/Math.max(image.width,image.height)):1;
  canvas.width=Math.round(image.width*ratio);canvas.height=Math.round(image.height*ratio);
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
 };
 if(prefs.photo?.startsWith('data:image/jpeg;base64,'))image.src=prefs.photo;
 return t=>{canvas.style.transform='translateY('+(3-6*t)+'%) scale(1.09)'};
}
let refresh=()=>{};
export function startBackground(role){
 const root=document.createElement('div');root.className='loom-scenery';root.setAttribute('aria-hidden','true');
 const app=document.getElementById('app');app.prepend(root);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0,draw=null;
 const update=()=>{
  if(!draw||frame)return;
  frame=requestAnimationFrame(()=>{
   frame=0;
   const fixed=reduced.matches||document.documentElement.dataset.reduced==='true';
   draw?.(fixed?1:clamp(scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)));
  });
 };
 refresh=()=>{
  const prefs=read(role),active=prefs.mode!=='default'&&Object.hasOwn(modes,prefs.mode);
  app.classList.toggle('custom-scenery',active);root.hidden=!active;root.replaceChildren();
  draw=active?surface(root,prefs):null;update();
 };
 refresh();
 window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);
 reduced.addEventListener('change',update);
 new ResizeObserver(update).observe(app);
 new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['data-reduced']});
}
export function clearBackground(role){localStorage.removeItem(key(role));refresh()}
export function backgroundControls({node,add,button},role){
 const prefs=read(role);
 const select=(items,value)=>{
  const picker=node('select');
  for(const [id,name] of Object.entries(items))picker.append(new Option(name,id));
  picker.value=value;return picker;
 };
 const field=(title,input)=>add(node('label',null,'field'),node('span',title),input);
 const mode=select(modes,prefs.mode),filter=select(filters,prefs.filter||'natural');
 const strength=Object.assign(node('input'),{type:'range',min:10,max:55,value:prefs.strength??32});
 const preview=node('div',null,'scenery-preview'),message=node('p','','muted');
 message.setAttribute('role','status');
 const choose=button('Choose a picture',()=>pickPhoto(source=>{
  if(!choose.isConnected)return;
  prefs.photo=source.toDataURL('image/jpeg',.88);mode.value='photo';update();
 },e=>{message.textContent=e.message}));
 const remove=button('Remove picture',()=>{delete prefs.photo;mode.value='default';update()});
 const photo=add(node('div',null,'stack'),choose,field('Picture filter',filter),remove);
 const intensity=field('Background strength',strength);
 const panel=add(node('div',null,'stack scenery-settings'),field('Background',mode),photo,intensity,preview,message);
 function update(){
  Object.assign(prefs,{mode:mode.value,filter:filter.value,strength:Number(strength.value)});
  photo.hidden=mode.value!=='photo';remove.hidden=!prefs.photo;
  preview.hidden=intensity.hidden=mode.value==='default';
  if(mode.value==='photo'&&!prefs.photo){message.textContent='Choose a photo from this device.';preview.hidden=true;return}
  if(!preview.hidden)surface(preview,prefs)(.85);
  try{localStorage.setItem(key(role),JSON.stringify(prefs));refresh();message.textContent='Saved on this device. Reduce motion keeps the background still.'}
  catch{message.textContent='Could not save this background. Try a smaller image.'}
 }
 mode.onchange=filter.onchange=strength.onchange=update;
 photo.hidden=mode.value!=='photo';remove.hidden=!prefs.photo;
 preview.hidden=intensity.hidden=mode.value==='default';
 if(!preview.hidden)requestAnimationFrame(()=>surface(preview,prefs)(.85));
 return panel;
}
