// The motion envelope is from character/Bloom/bloom-activity.js: spinCamera.
const duration=4050, forms=['peony','tulip','poppy','cosmos'], strength=1;
const ease=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t)};
const source=name=>new URL('./assets/'+name+'.webp',import.meta.url).href;
const mounting=new WeakMap();
const setupTime=140;
export function sampleLoomSpin(progress){
 const approach=ease((progress-.015)/.205)*(1-ease((progress-.25)/.16));
 const retreat=ease((progress-.70)/.14)*(1-ease((progress-.87)/.13));
 const close=Math.max(approach,retreat);
 const hideIn=ease((progress-.145)/.055)*(1-ease((progress-.265)/.070));
 const hideOut=ease((progress-.79)/.045)*(1-ease((progress-.885)/.070));
 const flower=Number(progress>=.23&&progress<.855);
 const zoom=1-close*strength,turn=ease((progress-.267)/.515);
 return {flower,zoom,opacity:(1-Math.max(hideIn,hideOut))*ease(zoom/.14),
  spin:flower*2*Math.PI*turn,spinLift:flower*Math.sin(Math.PI*turn)**2*.008*strength};
}
function decorativeImage(src){
 const image=Object.assign(document.createElement('img'),{alt:'',width:144,height:144,decoding:'async'});
 if(src)image.src=src;
 return image;
}
function start(node){
 if(mounting.has(node)||!node.isConnected)return;
 const surface=node.querySelector('.loom-loader-art'), base=surface?.querySelector('img');
 if(!base)return;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const sprites=new Map([[0,{image:base,ready:true}]]);
 let current=0,next=null,frame=0,timer=0,first=0,last=0,swapped=false,stopped=false;
 function getForm(id){
  if(sprites.has(id))return sprites.get(id);
  const image=decorativeImage('');
  const sprite={image,ready:false};
  image.addEventListener('load',()=>{
   if(image.decode)image.decode().catch(()=>{}).then(()=>sprite.ready=image.naturalWidth>0);
   else sprite.ready=image.naturalWidth>0;
  },{once:true});
  image.src=source(forms[id]);
  sprites.set(id,sprite);
  return sprite;
 }
 function resetVisual(){
  delete node.dataset.loomSpinning;
  surface.style.removeProperty('transform');
  surface.style.removeProperty('opacity');
 }
 function pause(){
  if(timer)clearTimeout(timer);
  if(frame)cancelAnimationFrame(frame);
  timer=frame=first=last=0;next=null;swapped=false;
  resetVisual();
 }
 const still=()=>motion.matches||document.documentElement.dataset.reduced==='true';
 function stop(){
  if(stopped)return;
  stopped=true;pause();watch.disconnect();
  motion.removeEventListener('change',sync);
  document.removeEventListener('visibilitychange',sync);
  mounting.delete(node);
 }
 function sync(){
  if(!node.isConnected){stop();return;}
  if(still()||document.hidden){
   pause();
   if(still()&&current!==0){current=0;surface.replaceChildren(base);}
   return;
  }
  if(!timer&&!frame)timer=setTimeout(()=>{
   timer=0;
   if(!node.isConnected||still()||document.hidden){sync();return;}
   node.dataset.loomSpinning='';
   frame=requestAnimationFrame(tick);
  },setupTime);
 }
 function tick(now){
  frame=0;
  if(!node.isConnected||still()||document.hidden){sync();return;}
  if(!first||now-first>=duration){
   first=now;swapped=false;
   const id=(current+1)%forms.length;
   next={id,sprite:getForm(id)};
  }
  if(!last||now-last>=1000/25){
   last=now;
   const progress=(now-first)/duration;
   const spin=sampleLoomSpin(progress);
   // Like the original Flower spin, change forms during the hidden first zoom.
   // If that local image isn't decoded yet, keep the current form for this turn.
   if(!swapped&&progress>=.23&&progress<=.285&&spin.opacity<.06&&next.sprite.ready){
    current=next.id;surface.replaceChildren(next.sprite.image);swapped=true;
   }
   surface.style.transform='scale('+spin.zoom.toFixed(4)+') translateY('+(-spin.spinLift*100).toFixed(3)+'%) rotate('+spin.spin.toFixed(5)+'rad)';
   surface.style.opacity=spin.opacity.toFixed(4);
  }
  frame=requestAnimationFrame(tick);
 }
 const watch=new MutationObserver(sync);
 watch.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-reduced']});
 mounting.set(node,stop);
 motion.addEventListener('change',sync);
 document.addEventListener('visibilitychange',sync);
 sync();
}
export function createLoomLoader(label,{compact=false}={}){
 const node=document.createElement('section');node.className='loom-loader'+(compact?' loom-loader-compact':'');
 node.dataset.loomLoading='';node.setAttribute('role','status');
 const stage=document.createElement('div');stage.className='loom-loader-stage';stage.setAttribute('aria-hidden','true');
 const art=document.createElement('span');art.className='loom-loader-art';
 art.append(decorativeImage(source('peony')));stage.append(art);
 const text=document.createElement('p');text.textContent=label;node.append(stage,text);
 queueMicrotask(()=>start(node));
 return node;
}
if(typeof document!=='undefined')document.querySelectorAll('[data-loom-loading]').forEach(start);
