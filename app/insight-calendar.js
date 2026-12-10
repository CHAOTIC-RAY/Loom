import {floralIcon} from './floral-icons.js';
import * as M from './model.js';
import {motionAllowed} from './motion.js';

let insightDay=null;
const monthTitle={month:'long',year:'numeric'}, fullDate={weekday:'long',day:'numeric',month:'long',year:'numeric'};
const dotInfo={bleed:['Period / bleeding','●'],taken:['Pill taken','✓'],skipped:['Pill skipped','–'],check:['Check-in','◆']};

export function timelineDay(data,date){
 const check=data.entries[date],bleed=M.periodOn(data,date),dose=data.pills[date],pack=M.packDay(data,date);
 const badges=[bleed?'bleed':null,dose==='taken'||dose==='skipped'?dose:null,check?'check':null].filter(Boolean);
 return {check,bleed,dose,pack,badges};
}
export function mountInsightCalendar(H){
 const {data,node,add,button,primary,checkin}=H;
 const now=M.dateKey();
 let selected=insightDay||now;
 const panel=node('section',null,'panel insight-calendar');panel.id='insights-calendar';
 const header=node('h2','Calendar');header.id='insights-calendar-title';header.tabIndex=-1;
 panel.setAttribute('aria-labelledby',header.id);
 const titleBar=add(node('div',null,'calendar-heading'),add(node('div'),node('p','YOUR TIMELINE','eyebrow'),header),button('Today',()=>select(now,true,true),'quiet'));
 const summary=node('p','Tap a date to see your record.','muted calendar-lead');
 const bar=node('div',null,'calendar-month');
 const prev=button('',()=>moveMonth(-1,prev),'quiet');prev.append(floralIcon('previous'));prev.setAttribute('aria-label','Previous month');
 const next=button('',()=>moveMonth(1,next),'quiet');next.append(floralIcon('next'));next.setAttribute('aria-label','Next month');
 const month=node('strong',null,'cal-month-name');month.setAttribute('aria-live','polite');
 add(bar,prev,month,next);
 const grid=node('div',null,'calendar-grid');
 grid.setAttribute('role','group');
 const legend=node('ul',null,'cal-legend'); legend.setAttribute('aria-label','Calendar key');
 for(const [k,[name,symbol]] of Object.entries(dotInfo)){
  const mark=node('span',symbol,'cal-tag '+k);mark.setAttribute('aria-hidden','true');
  legend.append(add(node('li'),mark,node('span',name)));
 }
 const detail=node('section',null,'calendar-detail');detail.setAttribute('aria-labelledby','calendar-date-label');
 const announcement=node('p',null,'calendar-announcement');announcement.setAttribute('role','status');announcement.setAttribute('aria-live','polite');announcement.setAttribute('aria-atomic','true');
 add(panel,titleBar,summary,bar,grid,legend,detail,announcement);
 function moveMonth(by,focus){
  const d=new Date(selected.slice(0,7)+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+by);
  const target=d.toISOString().slice(0,10);
  select(by===0?now:target,Boolean(!focus));focus?.focus({preventScroll:true});
 }
 function select(date,focus=false,reveal=false){
  selected=insightDay=date;draw();
  const cell=grid.querySelector('[data-date="'+date+'"]');
  if(focus)cell?.focus({preventScroll:true});
  const flags=timelineDay(data,date).badges.map(k=>dotInfo[k][0]);
  announcement.textContent=M.pretty(date,fullDate)+'. '+(flags.length?flags.join(', ')+'.':'No records for this date.');
  if(reveal)showDetail();else if(focus)cell?.scrollIntoView({block:'nearest',behavior:'instant'});
 }
 function showDetail(){
  const rect=detail.getBoundingClientRect(), view=window.visualViewport;
  const ceiling=(view?.offsetTop||0)+10;
  const floor=Math.min((view?.offsetTop||0)+(view?.height||innerHeight),document.querySelector('#tabs')?.getBoundingClientRect().top||innerHeight)-10;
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
   const d=M.shift(start,j), status=timelineDay(data,d),classes=['insight-day'];
   if(d===now)classes.push('current');
   if(d.slice(0,7)!==first.slice(0,7))classes.push('other-month');
   if(status.bleed)classes.push('has-bleed');
   const b=button('',()=>select(d,true,true),classes.join(' '));b.dataset.date=d;b.tabIndex=d===selected?0:-1;b.setAttribute('aria-pressed',String(d===selected));
   if(d===now)b.setAttribute('aria-current','date');
   const flags=[d===now?'Today':'',status.bleed?(status.bleed.kind==='period'?'Period logged':'Bleeding logged'):'',status.dose==='taken'?'Pill taken':status.dose==='skipped'?'Pill skipped':'',status.check?'Check-in saved':''].filter(Boolean);
   b.setAttribute('aria-label',[M.pretty(d,fullDate),...flags].join(', '));
   const marks=node('span',null,'cal-marks');marks.setAttribute('aria-hidden','true');
   for(const k of status.badges)marks.append(node('span',dotInfo[k][1],'cal-tag '+k));
   add(b,node('span',String(Number(d.slice(-2))),'cal-number'),marks);
   b.onkeydown=e=>{const rtl=document.documentElement.dir==='rtl', offset={ArrowLeft:rtl?1:-1,ArrowRight:rtl?-1:1,ArrowUp:-7,ArrowDown:7}[e.key];if(offset){e.preventDefault();select(M.shift(d,offset),true)}};
   grid.append(b);
  }
  drawDetail();
 }
 function drawDetail(){
  const d=selected,{check,bleed,dose,pack}=timelineDay(data,d);
  const heading=node('h3',M.pretty(d,fullDate));heading.id='calendar-date-label';detail.replaceChildren(heading);
  const list=node('dl',null,'cal-log');
  function addRow(title,txt){if(txt)list.append(node('dt',title),node('dd',txt))}
  if(bleed){const isPeriod=bleed.kind==='period';addRow(isPeriod?'Period':'Bleeding',(isPeriod?'Day '+(M.delta(d,bleed.start)+1)+' · ':'')+M.pretty(bleed.start)+' to '+M.pretty(bleed.end))}
  if(pack||dose){
   const status=dose==='taken'?'Taken':dose==='skipped'?'Skipped':pack?.scheduled?(d>now?'Scheduled':'Not logged'):'No tablet scheduled';
   addRow('Pill',status+(pack?' · Pack day '+pack.day+' of '+pack.total:''));
  }
  if(check){
   addRow('Mood',check.mood);addRow('Energy',check.energy);addRow('Flow',check.flow);addRow('Symptoms',Array.isArray(check.symptoms)?check.symptoms.join(', ')||'None recorded':undefined);
  }
  detail.append(list.childElementCount?list:node('p',check?.notes?'Private note saved.':'No records for this date.','muted'));
  if(check?.notes)detail.append(add(node('details',null,'cal-note'),node('summary','Show private note'),node('p',check.notes)));
  if(d<=now){const log=primary('Log this day with Loom',()=>checkin(d));log.id='calendar-log-selected';detail.append(log);}
 }
 draw();return panel;
}
