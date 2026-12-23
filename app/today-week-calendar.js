import * as M from './model.js';
import {calendarForecast} from './ovulation-estimate.js';
import {floralIcon} from './floral-icons.js';
import {calendarLogs,calendarDateBadge,calendarDateMarkers} from './calendar-log-icons.js';

const fullDate={weekday:'long',month:'long',day:'numeric',year:'numeric'};

export function weekSwipeDirection(dx,dy,rtl=false){
 if(Math.abs(dx)<40||Math.abs(dx)<=Math.abs(dy)*1.25)return 0;
 return (dx<0?1:-1)*(rtl?-1:1);
}
export function calendarWeekLabel(days,now){
 const year=days[0].slice(0,4)!==now.slice(0,4)||days[6].slice(0,4)!==now.slice(0,4);
 const date=s=>new Date(s+'T12:00:00Z');
 return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',...(year?{year:'numeric'}:{}),timeZone:'UTC'}).formatRange(date(days[0]),date(days[6]));
}
export function mountWeekCalendar({data,selected,now,node,add,button,visit}){
 const week=M.week(selected),range=calendarWeekLabel(week,now);
 const rtl=document.documentElement.dir==='rtl',flow=rtl?-1:1;
 const viewport=node('div',null,'bloom-week-viewport'),track=node('div',null,'bloom-week-track');
 const privateHome=data.settings.discreet;
 const display={privateHome,prediction:privateHome?null:calendarForecast(data,now)};
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const animateMotion=()=>!reduced.matches&&document.documentElement.dataset.reduced!=='true'&&typeof track.animate==='function';
 let touch=null,offset=0,settling=false,suppressClick=false;
 const previews=[];
 function weekStrip(days,preview=0){
  const strip=node('div',null,'week bloom-week');
  if(preview){
   strip.dataset.weekPreview=String(preview);
   strip.inert=true;strip.setAttribute('aria-hidden','true');
  }else{
   strip.setAttribute('role','group');strip.setAttribute('aria-label','Week of '+range+' – choose a date');
  }
  for(const date of days){
   const markers=calendarDateMarkers(data,date,display);
   const classes='day'+(date===now?' current':'');
   const b=preview?node('span',null,classes):button('',()=>{if(track.isConnected&&!settling)visit(date,{details:true})},classes);
   if(!preview){
    const logs=calendarLogs(data,date,display);
    b.dataset.date=date;
    b.setAttribute('aria-pressed',String(date===selected));if(date===now)b.setAttribute('aria-current','date');
    b.setAttribute('aria-label',[M.pretty(date,fullDate),...(date===now?['Today']:[]),...logs.map(({label})=>label)].join(', '));
    b.addEventListener('keydown',e=>{
     if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
     e.preventDefault();
     const step=(e.key==='ArrowLeft'?-1:1)*flow,d=M.shift(date,step);
     if(week.includes(d)){if(!settling)visit(d)}
     else glide(step,d,true);
    });
   }
   add(b,node('span',M.pretty(date,{weekday:'short'}),'bloom-weekday'),calendarDateBadge(node,String(Number(date.slice(-2))),markers));
   strip.append(b);
  }
  return strip;
 }
 const readyPreviews=()=>{
  if(previews.length)return;
  for(const by of [-1,1]){
   const strip=weekStrip(week.map(d=>M.shift(d,by*7)),by*flow);
   previews.push(strip);track.append(strip);
  }
 };
 const translate=x=>'translate3d('+x+'px,0,0)';
 function position(x){
  offset=x;
  track.style.transform=x?translate(x):'';
 }
 function glide(by,date,focus){
  if(settling)return;
  if(!animateMotion()){
   position(0);
   if(by)visit(date,{focus});
   return;
  }
  const width=viewport.clientWidth,target=-by*flow*width;
  if(!width||Math.abs(target-offset)<1){
   position(0);
   if(by)visit(date,{focus});
   return;
  }
  readyPreviews();settling=true;
  const duration=by?Math.round(155+65*Math.min(1,Math.abs(target-offset)/width)):165;
  const motion=track.animate([{transform:translate(offset)},{transform:translate(target)}],
   {duration,easing:'cubic-bezier(.21,.76,.24,1)',fill:'forwards'});
  motion.finished.then(()=>{
   if(track.isConnected&&by){visit(date,{focus});return}
   position(0);motion.cancel();settling=false;
  },()=>{position(0);settling=false});
 }
 const move=(by,focus)=>glide(by,M.shift(selected,by*7),focus);
 const arrow=(by,label,name)=>{
  const id=by<0?'today-week-previous':'today-week-next';
  const b=button('',()=>move(by,id),'quiet bloom-week-arrow');
  b.id=id;b.setAttribute('aria-label',label);b.setAttribute('aria-describedby','today-week-range');return add(b,floralIcon(name));
 };
 const rangeLabel=node('span',range,'bloom-week-state');
 rangeLabel.id='today-week-range';rangeLabel.setAttribute('role','status');rangeLabel.setAttribute('aria-atomic','true');
 const head=add(node('div',null,'bloom-week-head'),arrow(-1,'Previous week',rtl?'next':'previous'),rangeLabel,arrow(1,'Next week',rtl?'previous':'next'));
 track.append(weekStrip(week));viewport.append(track);
 viewport.addEventListener('pointerdown',e=>{
  if(e.isPrimary&&!settling)suppressClick=false;
  if(e.pointerType!=='touch')return;
  if(!e.isPrimary){
   if(touch){touch=null;glide(0)}
   return;
  }
  if(settling)return;
  touch={id:e.pointerId,x:e.clientX,y:e.clientY,dragging:false};
 },{passive:true});
 viewport.addEventListener('pointermove',e=>{
  if(touch?.id!==e.pointerId)return;
  const dx=e.clientX-touch.x,dy=e.clientY-touch.y;
  if(!touch.dragging){
   if(Math.abs(dy)>9&&Math.abs(dy)>=Math.abs(dx)){touch=null;return}
   if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.25)return;
   touch.dragging=true;suppressClick=true;
   viewport.setPointerCapture?.(e.pointerId);
  }
  if(!animateMotion())return;
  readyPreviews();
  const width=viewport.clientWidth;
  position(Math.max(-width,Math.min(width,dx)));
 },{passive:true});
 const cancel=e=>{
  if(touch?.id!==e.pointerId)return;
  const wasDragging=touch.dragging;touch=null;
  if(wasDragging)glide(0);
 };
 viewport.addEventListener('pointercancel',cancel);
 viewport.addEventListener('lostpointercapture',e=>{if(e.target===viewport)cancel(e)});
 viewport.addEventListener('pointerup',e=>{
  if(touch?.id!==e.pointerId)return;
  const {x,y,dragging}=touch;touch=null;
  const by=dragging?weekSwipeDirection(e.clientX-x,e.clientY-y,rtl):0;
  if(by)move(by,false);
  else if(dragging)glide(0);
 });
 viewport.addEventListener('click',e=>{
  if(e.detail!==0&&(suppressClick||settling)){e.stopPropagation();e.preventDefault();suppressClick=false}
 },true);
 return add(node('section',null,'bloom-week-panel'),head,viewport);
}
