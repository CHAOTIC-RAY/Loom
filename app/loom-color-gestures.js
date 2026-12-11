const minZoom=1,maxZoom=4,tapSlop=8;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const center=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const origin=()=>({scale:1,x:0,y:0});

export function boundColorViewport(view,{width,height,aspect=1}){
 const scale=Number.isFinite(view.scale)?clamp(view.scale,minZoom,maxZoom):1;
 const artWidth=Math.min(width,height*aspect),artHeight=artWidth/aspect;
 const dx=Math.max(0,(artWidth*scale-width)/2),dy=Math.max(0,(artHeight*scale-height)/2);
 return {scale,x:dx?clamp(Number.isFinite(view.x)?view.x:0,-dx,dx):0,
  y:dy?clamp(Number.isFinite(view.y)?view.y:0,-dy,dy):0};
}
export function zoomColorViewport(view,bounds,oldPoint,newPoint,factor){
 // Keep the piece of artwork under the center of the gesture on the same
 // fingers, unless one of the artwork edges has reached the viewport.
 const scale=clamp(view.scale*(Number.isFinite(factor)&&factor>0?factor:1),minZoom,maxZoom);
 const ratio=scale/view.scale;
 return boundColorViewport({scale,x:newPoint.x-(oldPoint.x-view.x)*ratio,
  y:newPoint.y-(oldPoint.y-view.y)*ratio},bounds);
}

export function mountColorGestures(paper,art,{aspect=1,locked,onTap}){
 const active=new Map(),lifetime=new AbortController(),{signal}=lifetime;
 let view=origin(),tap=null;
 const getBox=()=>paper.getBoundingClientRect();
 const dimensions=box=>({width:paper.clientWidth||box.width,height:paper.clientHeight||box.height,aspect});
 const pos=event=>({x:event.clientX,y:event.clientY});
 const local=(point,box)=>({x:point.x-box.left-box.width/2,y:point.y-box.top-box.height/2});
 const region=(element)=>element?.closest?.('[data-region]');
 function draw(next){
  if(view.scale===next.scale&&view.x===next.x&&view.y===next.y)return;
  view=next;
  art.style.transform='translate('+view.x+'px,'+view.y+'px) scale('+view.scale+')';
  paper.dataset.zoomed=String(view.scale>1);
 }
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
  draw(boundColorViewport(view,dimensions(getBox())));
 }):null;
 observer?.observe(paper);
 function cancel(){
  tap=null;
  for(const id of [...active.keys()]){
   active.delete(id);
   if(paper.hasPointerCapture?.(id))paper.releasePointerCapture(id);
  }
  delete paper.dataset.panning;
 }
 paper.addEventListener('pointerdown',event=>{
  if(locked()||(event.pointerType==='mouse'&&event.button!==0))return;
  const p=pos(event);
  active.set(event.pointerId,p);
  if(active.size===1)tap={pointer:event.pointerId,point:p,region:region(event.target)};
  else tap=null;
  try{paper.setPointerCapture(event.pointerId)}catch{}
 },{signal});
 paper.addEventListener('pointermove',event=>{
  if(!active.has(event.pointerId))return;
  if(locked()){cancel();return;}
  const before=[...active.values()],prior=active.get(event.pointerId),p=pos(event);
  active.set(event.pointerId,p);
  if(tap&&distance(p,tap.point)>tapSlop)tap=null;
  const box=getBox(),bounds=dimensions(box);
  if(before.length>=2){
   const [a,b]=before,[c,d]=active.values(),gap=distance(a,b);
   draw(zoomColorViewport(view,bounds,local(center(a,b),box),local(center(c,d),box),gap>2?Math.max(.01,distance(c,d)/gap):1));
   paper.dataset.panning='true';
  }else if(!tap&&view.scale>1){
   draw(boundColorViewport({...view,x:view.x+p.x-prior.x,y:view.y+p.y-prior.y},bounds));
   paper.dataset.panning='true';
  }
 },{signal});
 function end(event,canTap){
  if(!active.has(event.pointerId))return;
  const start=tap;
  tap=null;active.delete(event.pointerId);
  if(!active.size)delete paper.dataset.panning;
  if(!canTap||locked()||!start?.region||start.pointer!==event.pointerId||distance(pos(event),start.point)>tapSlop)return;
  if(region(paper.ownerDocument.elementFromPoint(event.clientX,event.clientY))===start.region)onTap(Number(start.region.getAttribute('data-region')));
 }
 paper.addEventListener('pointerup',event=>end(event,true),{signal});
 for(const name of ['pointercancel','lostpointercapture'])paper.addEventListener(name,event=>end(event,false),{signal});
 paper.addEventListener('wheel',event=>{
  // Desktop trackpads report a pinch as a modified wheel event.
  if(!event.ctrlKey)return;
  event.preventDefault();if(locked())return;
  const box=getBox(),point=local(pos(event),box);
  draw(zoomColorViewport(view,dimensions(box),point,point,Math.exp(clamp(-event.deltaY*.012,-1,1))));
 },{signal,passive:false});
 paper.addEventListener('keydown',event=>{
  if(locked()||event.ctrlKey||event.metaKey||!['+','=','-','0'].includes(event.key))return;
  event.preventDefault();
  const anchor={x:0,y:0};
  draw(event.key==='0'?origin():zoomColorViewport(view,dimensions(getBox()),anchor,anchor,event.key==='-'?1/1.25:1.25));
 },{signal});
 return {cancel,destroy:()=>{cancel();lifetime.abort();observer?.disconnect()}};
}
