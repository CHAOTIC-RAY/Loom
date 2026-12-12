// Physical touch acts at release, ahead of its synthetic compatibility click.
// Mouse clicks, keyboard, screen-reader and scripted activation remain native.
export function bindQuickTouchTaps(scope,selector,activate,drag=null){
 const doc=scope.ownerDocument,win=doc.defaultView;
 if(!win?.PointerEvent)return;
 const hit=target=>target?.closest?.(selector);
 const ended=new WeakMap();
 let active=null;
 const far=(event,start)=>Math.hypot(event.clientX-start.x,event.clientY-start.y)>12;
 const finish=event=>{
  const p=active;
  if(!p||event.pointerId!==p.id)return;
  active=null;p.listeners.abort();
  if(p.touch||p.dragging||p.canceled)ended.set(p.tile,{at:win.performance.now(),dragging:p.dragging||p.canceled});
  const released=event.type==='pointerup'&&!p.canceled&&scope.contains(p.tile)&&!p.tile.disabled;
  const under=released?hit(doc.elementFromPoint(event.clientX,event.clientY)):null;
  if(p.dragging){
   if(released&&under&&scope.contains(under)&&under!==p.tile&&!under.disabled)drag.drop?.(p.tile,under);
   else drag.cancel?.();
  }else if(p.touch&&released&&!far(event,p)&&under===p.tile)activate(p.tile);
 };
 scope.addEventListener('pointerdown',event=>{
  const tile=hit(event.target),touch=event.pointerType==='touch';
  if(!touch&&tile)ended.delete(tile);
  if(active||event.isPrimary===false||event.button!==0||!tile||tile.disabled||(!touch&&!drag))return;
  const listeners=new AbortController(),opts={capture:true,signal:listeners.signal};
  const p={tile,touch,id:event.pointerId,x:event.clientX,y:event.clientY,listeners,canceled:false,dragging:false};
  active=p;
  // A second finger can land elsewhere in the dialog, outside this board.
  doc.addEventListener('pointerdown',other=>{
   if(other.pointerType==='touch'&&other.pointerId!==p.id){
    p.canceled=true;
    if(p.dragging){drag.cancel?.();p.dragging=false}
   }
  },opts);
  doc.addEventListener('pointermove',move=>{
   if(move.pointerId!==p.id||p.canceled)return;
   if(!p.dragging&&far(move,p)){
    if(!drag?.start?.(p.tile,move)){p.canceled=true;return}
    p.dragging=true;
    try{p.tile.setPointerCapture(p.id)}catch{}
   }
   if(p.dragging)drag.move?.(move);
  },opts);
  doc.addEventListener('pointerup',finish,opts);
  doc.addEventListener('pointercancel',finish,opts);
  win.addEventListener('blur',()=>{
   p.canceled=true;finish({pointerId:p.id,type:'blur'});
  },opts);
 });
 scope.addEventListener('click',event=>{
  if(!event.detail)return;
  const tile=hit(event.target);
  if(!tile)return;
  const record=ended.get(tile),recent=win.performance.now()-(record?.at??-Infinity)<700;
  const fromTouch=event.pointerType==='touch'||event.sourceCapabilities?.firesTouchEvents||(!event.pointerType&&recent);
  if(fromTouch||(recent&&record.dragging)){event.preventDefault();event.stopImmediatePropagation()}
 },true);
}
