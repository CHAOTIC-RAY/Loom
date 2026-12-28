import {totalFor} from './loom-water.js';
import {floralIcon} from './floral-icons.js';
import * as M from './model.js';
import {calendarForecast} from './ovulation-estimate.js';
import {calendarLogs,calendarMarkerKinds,calendarDateBadge,calendarDateMarkers} from './calendar-log-icons.js';
import {motionAllowed} from './motion.js';

let insightDay=null;
const monthTitle={month:'long',year:'numeric'}, fullDate={weekday:'long',day:'numeric',month:'long',year:'numeric'};

export function timelineDay(data,date,display){
 const check=data.entries[date],bleed=M.periodOn(data,date),dose=data.pills[date],pack=M.packDay(data,date);
 return {check,bleed,dose,pack,logs:calendarLogs(data,date,display),markers:calendarDateMarkers(data,date,display)};
}
export function mountInsightCalendar(H,onSelection=()=>{}){
 const {data,node,add,button,primary,checkin}=H;
 const now=M.dateKey(),display={prediction:calendarForecast(data,now)};
 let selected=insightDay||now;
 const panel=node('section',null,'panel insight-calendar');panel.id='insights-calendar';
 const header=node('h2','Calendar');header.id='insights-calendar-title';header.tabIndex=-1;
 panel.setAttribute('aria-labelledby',header.id);
 const titleBar=add(node('div',null,'calendar-heading'),header,button('Today',()=>select(now,true,true),'quiet'));
 const summary=node('p','Tap a date to see your record.','muted calendar-lead');
 const bar=node('div',null,'calendar-month');
 const prev=button('',()=>moveMonth(-1,prev),'quiet');prev.append(floralIcon('previous'));prev.setAttribute('aria-label','Previous month');
 const next=button('',()=>moveMonth(1,next),'quiet');next.append(floralIcon('next'));next.setAttribute('aria-label','Next month');
 const month=node('strong',null,'cal-month-name');month.setAttribute('aria-live','polite');
 add(bar,prev,month,next);
 const grid=node('div',null,'calendar-grid');
 grid.setAttribute('role','group');
 const legend=node('ul',null,'cal-legend'); legend.setAttribute('aria-label','Calendar key');
 for(const {key,label} of calendarMarkerKinds)legend.append(add(node('li'),calendarDateBadge(node,null,[key]),node('span',label)));
 const markerHint=node('p','Calendar estimates use recent period dates. They do not confirm ovulation and should not be used for birth control.','muted calendar-marker-hint');
 const detail=node('div');detail.setAttribute('aria-labelledby','calendar-date-label');
 const announcement=node('p',null,'calendar-announcement');announcement.setAttribute('role','status');announcement.setAttribute('aria-live','polite');announcement.setAttribute('aria-atomic','true');
 add(panel,titleBar,summary,bar,grid,legend,markerHint,detail,announcement);
 function moveMonth(by,focus){
  const d=new Date(selected.slice(0,7)+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+by);
  const target=d.toISOString().slice(0,10);
  select(by===0?now:target,Boolean(!focus));focus?.focus({preventScroll:true});
 }
 function select(date,focus=false,reveal=false){
  selected=insightDay=date;draw();
  const cell=grid.querySelector('[data-date="'+date+'"]');
  if(focus)cell?.focus({preventScroll:true});
  const flags=timelineDay(data,date,display).logs.map(({label})=>label);
  announcement.textContent=M.pretty(date,fullDate)+'. '+(flags.length?flags.join(', ')+'.':'No records for this date.');
  if(reveal)showDetail();else if(focus)cell?.scrollIntoView({block:'nearest',behavior:'instant'});
 }
 function showDetail(){
  const rect=detail.getBoundingClientRect(), view=window.visualViewport;
  const ceiling=(view?.offsetTop||0)+10;
  const tabs=document.querySelector('#tabs')?.getBoundingClientRect();
  const floor=Math.min((view?.offsetTop||0)+(view?.height||innerHeight),tabs&&tabs.top>0&&tabs.height<innerHeight/2?tabs.top:innerHeight)-10;
  if(rect.bottom<=floor&&rect.top>=ceiling)return;
  const offset=rect.height>floor-ceiling||rect.top<ceiling?rect.top-ceiling:rect.bottom-floor;
  window.scrollBy({top:offset,behavior:motionAllowed()?'smooth':'instant'});
 }
 function draw(){
  const first=selected.slice(0,7)+'-01';
  const following=new Date(first+'T12:00:00Z');following.setUTCMonth(following.getUTCMonth()+1);
  const nextFirst=following.toISOString().slice(0,10),start=M.week(first)[0];
  const label=M.pretty(first,monthTitle);
  month.textContent=label;grid.setAttribute('aria-label',label+' date picker');
  grid.replaceChildren(...['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(w=>node('span',w,'cal-weekday')));
  const n=Math.ceil(M.delta(nextFirst,start)/7)*7;
  for(let j=0;j<n;j++){
   const d=M.shift(start,j), status=timelineDay(data,d,display),classes=['insight-day'];
   if(d===now)classes.push('current');
   if(d.slice(0,7)!==first.slice(0,7))classes.push('other-month');
   const b=button('',()=>select(d,true,true),classes.join(' '));b.dataset.date=d;b.tabIndex=d===selected?0:-1;b.setAttribute('aria-pressed',String(d===selected));
   if(d===now)b.setAttribute('aria-current','date');
   const flags=[...(d===now?['Today']:[]),...status.logs.map(({label})=>label)];
   b.setAttribute('aria-label',[M.pretty(d,fullDate),...flags].join(', '));
   add(b,calendarDateBadge(node,String(Number(d.slice(-2))),status.markers));
   b.onkeydown=e=>{const rtl=document.documentElement.dir==='rtl', offset={ArrowLeft:rtl?1:-1,ArrowRight:rtl?-1:1,ArrowUp:-7,ArrowDown:7}[e.key];if(offset){e.preventDefault();select(M.shift(d,offset),true)}};
   grid.append(b);
  }
  drawDetail();
  onSelection(selected);
 }
 function drawDetail(){
  detail.replaceChildren(dayDetails(H,selected,now,display,true));
 }
 draw();return {panel,showDay:date=>select(date,true,true)};
}

export function dayDetails(H,d,now=M.dateKey(),display={prediction:calendarForecast(H.data,now)},headingVisible=false){
  const {data,node,add,button,primary,checkin,periodEditor}=H;
  const {check,bleed,dose,pack,markers}=timelineDay(data,d,display);
  const detail=node('section',null,'calendar-detail');
  if(headingVisible){
   const heading=node('h3',M.pretty(d,fullDate));heading.id='calendar-date-label';detail.append(heading);
  }
  const list=node('dl',null,'cal-log');
  function addRow(title,txt){if(txt)list.append(node('dt',title),node('dd',txt))}
  if(bleed){const isPeriod=bleed.kind==='period';addRow(isPeriod?'Menstruation':'Bleeding',(isPeriod?'Day '+(M.delta(d,bleed.start)+1)+' · ':'')+M.pretty(bleed.start)+' to '+M.pretty(bleed.end))}
  const discharge=M.dischargeOn(data,d),prediction=display.prediction,marks=data.calendarMarks?.[d];
  if(markers.includes('expected'))addRow('Estimated period',M.pretty(prediction.expectedPeriod)+' to '+M.pretty(prediction.end));
  if(discharge)addRow('Discharge',discharge.colour+' · '+discharge.texture+' · '+M.pretty(discharge.start)+' to '+M.pretty(discharge.end));
  if(bleed?.kind==='period')addRow('Flow',bleed.flow||check?.flow);
  if(pack||dose){
   const status=dose==='taken'?'Taken':dose==='skipped'?'Skipped':pack?.scheduled?(d>now?'Scheduled':'Not logged'):'No tablet scheduled';
   addRow('Pill',status+(pack?' · Pack day '+pack.day+' of '+pack.total:''));
  }
  if(markers.includes('ovulationEstimate'))addRow('Estimated ovulation',data.calendarMarks?.[d]?.ovulationEstimate===true?'Recorded by you':prediction?.samples===3?'Estimated from your last 3 complete cycles':prediction?.samples?'Based on recent cycles':'First estimate · 28-day cycle');
  if(markers.includes('sex'))addRow('Sex',marks?.categories?.join(' · ')||'Logged');
  addRow('Private marker',marks?.marker);
  if(markers.includes('partnerDate'))addRow('Partner dates','A date is saved for this day.');
  const water=!data.settings.demo&&totalFor(d);
  detail.dataset.waterDate=d;
  if(check){
   addRow('Mood',check.mood);addRow('Energy',check.energy);addRow('Symptoms',Array.isArray(check.symptoms)?check.symptoms.join(', ')||'None recorded':undefined);
  }
  const empty=node('p',check?.notes?'Private note saved.':check?.desire?'Private check-in saved.':'No records for this date.','muted empty-day');
  empty.hidden=Boolean(water);
  detail.append(list.childElementCount?list:empty,Object.assign(node('p',water?'Water · '+water+' ml':'','water-detail'),{hidden:!water}));
  if(check?.notes)detail.append(add(node('details',null,'cal-note'),node('summary','Show private note'),node('p',check.notes)));
  if(!headingVisible&&markers.some(key=>['expected','ovulationEstimate'].includes(key)))detail.append(node('p','Calendar estimates can change. Do not use them for birth control.','muted'));
  if(d<=now){const log=primary('Log this day with Loom',()=>checkin(d));log.id='calendar-log-selected';
   const edit=!data.settings.demo&&button('Edit date markers',()=>checkin(d,'calendar'));
   if(edit)edit.id='calendar-edit-markers';
   detail.append(add(node('div',null,'cal-actions'),log,
    button(bleed?'Edit period / bleeding':'Log period',()=>periodEditor(bleed,d)),
    button(discharge?'Edit discharge':'Log discharge',()=>checkin(d,'discharge')),
    !data.settings.demo&&button(marks?.sex?'Edit sex log':'Log sex',()=>checkin(d,'sex')),
    !data.settings.demo&&button('Ovulation estimate',()=>checkin(d,'ovulation')),edit));
  }
  return detail;
}
