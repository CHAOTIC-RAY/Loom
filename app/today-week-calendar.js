import * as M from './model.js';
import {estimatedOvulation} from './ovulation-estimate.js';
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
export function mountWeekCalendar({data,selected,now,node,add,button,visit,slide=0}){
 const week=M.week(selected), range=calendarWeekLabel(week,now);
 const rtl=document.documentElement.dir==='rtl';
 const strip=node('div',null,'week bloom-week');
 strip.setAttribute('role','group');strip.setAttribute('aria-label','Week of '+range+' · choose a date');
 if(slide)strip.dataset.weekSlide=slide*(rtl?-1:1)>0?'forward':'back';
 const move=(by,focus)=>visit(M.shift(selected,by*7),{slide:by,focus});
 const arrow=(by,label,name)=>{
  const id=by<0?'today-week-previous':'today-week-next';
  const b=button('',()=>move(by,id),'quiet bloom-week-arrow');
  b.id=id;b.setAttribute('aria-label',label);b.setAttribute('aria-describedby','today-week-range');return add(b,floralIcon(name));
 };
 const rangeLabel=node('span',range,'bloom-week-state');
 rangeLabel.id='today-week-range';rangeLabel.setAttribute('role','status');rangeLabel.setAttribute('aria-atomic','true');
 const head=add(node('div',null,'bloom-week-head'),arrow(-1,'Previous week',rtl?'next':'previous'),rangeLabel,arrow(1,'Next week',rtl?'previous':'next'));
 const privateHome=data.settings.discreet;
 const display={privateHome,prediction:privateHome?null:estimatedOvulation(data,now)};
 for(const date of week){
  const logs=calendarLogs(data,date,display),markers=calendarDateMarkers(data,date,display);
  const b=button('',()=>{if(strip.isConnected)visit(date)},'day'+(date===now?' current':''));
  b.dataset.date=date;
  b.setAttribute('aria-pressed',String(date===selected));if(date===now)b.setAttribute('aria-current','date');
  b.setAttribute('aria-label',[M.pretty(date,fullDate),...(date===now?['Today']:[]),...logs.map(({label})=>label)].join(', '));
  b.addEventListener('keydown',e=>{
   if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
   e.preventDefault();
   const d=M.shift(date,(e.key==='ArrowLeft'?-1:1)*(rtl?-1:1));visit(d);
  });
  add(b,node('span',M.pretty(date,{weekday:'short'}),'bloom-weekday'),calendarDateBadge(node,String(Number(date.slice(-2))),markers));
  strip.append(b);
 }
 let touch=null;
 strip.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.isPrimary)touch={id:e.pointerId,x:e.clientX,y:e.clientY}},{passive:true});
 strip.addEventListener('pointercancel',e=>{if(touch?.id===e.pointerId)touch=null});
 strip.addEventListener('pointerup',e=>{
  if(touch?.id!==e.pointerId)return;
  const by=weekSwipeDirection(e.clientX-touch.x,e.clientY-touch.y,rtl);
  touch=null;
  if(by){e.preventDefault();move(by,false)}
 });
 return add(node('section',null,'bloom-week-panel'),head,strip);
}
