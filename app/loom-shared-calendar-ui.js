import {dateKey,shift,week,pretty} from './model.js';
import {calendarDateBadge} from './calendar-log-icons.js';
import {floralIcon} from './floral-icons.js';
export const sharedCalendarLabels={period:'Menstruation',ovulationEstimate:'Estimated ovulation',sex:'Sex logged',partnerDate:'Partner date'};
const labels=sharedCalendarLabels;
export function sharedCalendarMarkers(rows,dates){
 const health=new Map(rows||[]),plans=typeof dates?.has==="function"?dates:new Set(dates||[]);
 return day=>[...(health.get(day)||[]),...(plans.has(day)?['partnerDate']:[])];
}
export function sharedCalendarWeek({day,rows,dates,visible}){
 if(!visible)return null;
 const all=sharedCalendarMarkers(rows,dates);
 return {day,confirmed:rows!==null&&rows!==undefined,days:week(day).map(date=>({date,kinds:all(date)}))};
}
export function sharedCalendarView({local=false,node,add,button,rows,dates,selection,onSelect,today=dateKey()}){
 const date=selection||today, first=date.slice(0,7)+'-01', start=week(first)[0];
 const next=new Date(first+'T12:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
 const count=Math.ceil((Date.parse(next.toISOString().slice(0,10))-Date.parse(start))/604800000)*7;
 const all=sharedCalendarMarkers(rows,dates);
 const panel=node('section',null,'panel insight-calendar partner-shared-calendar');
 const monthText=pretty(first,{month:'long',year:'numeric'});
 const heading=node('h2',local?'Saved calendar':'Shared calendar');heading.id='partner-shared-calendar-heading';
 panel.setAttribute('aria-labelledby',heading.id);
 function goMonth(n){
  const month=new Date(first+'T12:00:00Z');month.setUTCMonth(month.getUTCMonth()+n);onSelect(month.toISOString().slice(0,10));
 }
 const arrow=(text,key,n)=>{
  const b=button('',()=>goMonth(n));b.append(floralIcon(key));b.setAttribute('aria-label',text);b.dataset.monthArrow=key;return b;
 };
 const month=add(node('div',null,'calendar-month'),arrow('Previous month','previous',-1),node('strong',monthText),arrow('Next month','next',1));
 const marked=[],grid=node('div',null,'calendar-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label',monthText+(local?' saved date picker':' shared date picker'));
 for(let i=0;i<7;i++)grid.append(node('span',pretty(shift(start,i),{weekday:'short'}),'cal-weekday'));
 for(let i=0;i<count;i++){
  const day=shift(start,i),kinds=all(day),classes='insight-day'+(day===today?' current':'')+(day.slice(0,7)!==first.slice(0,7)?' other-month':'');
  if(kinds.length&&day.slice(0,7)===first.slice(0,7))marked.push(day);
  const cell=button('',()=>onSelect(day),classes);cell.dataset.date=day;cell.tabIndex=day===date?0:-1;
  cell.setAttribute('aria-label',[pretty(day),...kinds.map(k=>labels[k])].join(', '));
  cell.setAttribute('aria-pressed',String(day===date));
  if(day===today)cell.setAttribute('aria-current','date');
  cell.onkeydown=e=>{
   const rtl=document.documentElement.dir==='rtl';
   const n={ArrowLeft:rtl?1:-1,ArrowRight:rtl?-1:1,ArrowUp:-7,ArrowDown:7}[e.key];
   if(n){e.preventDefault();onSelect(shift(day,n));}
  };
  grid.append(add(cell,calendarDateBadge(node,String(Number(day.slice(-2))),kinds)));
 }
 const detail=add(node('section',null,'calendar-detail'),node('h3',pretty(date)),node('p',all(date).map(k=>labels[k]).join(' · ')||(local?'No saved plans for this date.':'Nothing shared for this date.'),'muted'));
 detail.setAttribute('aria-live','polite');
 const jump=button('Today',()=>onSelect(today));jump.disabled=date===today;
 const header=add(node('header',null,'ember-month-head'),heading,jump);
 const legend=node('ul',null,'cal-legend');legend.setAttribute('aria-label',local?'Saved calendar key':'Shared calendar key');
 for(const key of (rows?Object.keys(labels):['partnerDate']))legend.append(add(node('li'),calendarDateBadge(node,null,[key]),node('span',labels[key])));
 const recap=node('div',null,'ember-month-recap');
 recap.append(node('p',marked.length?marked.length+(marked.length===1?' marked day':' marked days')+' in '+monthText:'No marked days in '+monthText,'muted'));
 if(marked.length){
  const next=marked.find(day=>day>date)||marked[0];
  if(next!==date)recap.append(button(next<date?'First marked day':'Next marked day',()=>onSelect(next)));
 }
 return add(panel,header,node('p',local?'Dates saved on this device. Changes from your partner are unavailable.':rows?'Shared logs cover the last 90 days. Date plans and estimates can appear ahead.':'Only date plans are shown until your partner confirms calendar sharing on their existing link.','muted'),month,grid,legend,detail,recap);
}
