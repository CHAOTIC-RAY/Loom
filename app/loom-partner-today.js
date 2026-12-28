import {partnerDailyInsight} from './loom-daily-insight.js';
import {groupPartnerDates} from './loom-partner-dates-model.js';
import {pretty,validDate} from './model.js';
import {floralIcon} from './floral-icons.js';
import {calendarDateBadge} from './calendar-log-icons.js';
import {sharedCalendarWeek,sharedCalendarLabels} from './loom-shared-calendar-ui.js';
import {partnerEnergyLevels} from './loom-partner-dates-client.js';

const label={loading:'Checking',ready:'Linked',offline:'Offline',paused:'Sync paused',revoked:'Link ended',preview:'Preview'};
const neutral='Ask what would make their day a little easier.';
const allowedEnergy=new Set(partnerEnergyLevels);
const newestReceived=rows=>Array.isArray(rows)?rows.find(row=>row?.direction==='received'&&typeof row.id==='string'&&typeof row.createdAt==='number'):null;
export function buildPartnerToday({day,status='loading',snapshot,rows,dates,ownEnergy,ownEnergyHint,discreet=false,nextDate,memory}={}){
 const shared=!discreet&&(status==='ready'||status==='preview');
 const fresh=shared&&validDate(day)&&snapshot?.day===day?snapshot:null;
 const insight=partnerDailyInsight(fresh,shared?rows:null,day);
 const recorded=Boolean(fresh?.stage==='period-recorded'&&insight.heading==='Menstruation');
 const estimate=Boolean(fresh&&insight.heading==='Estimated ovulation');
 const eyebrow=recorded?null:estimate?'Estimated ovulation':fresh?.cycleDay?'Cycle day '+fresh.cycleDay:null;
 const copy=status==='revoked'?'Reconnect when you’re ready. Your private tools are still here.':
  discreet?'Keep today simple. How about checking in with each other?':
  recorded?'A period was logged by your partner today. '+insight.action:
  estimate?'This is a calendar estimate, not a confirmed event. '+insight.action:
  insight.action||neutral;
 return {
  day,connection:label[status]||label.loading,copy,eyebrow,
  calendar:sharedCalendarWeek({day,rows,dates,visible:status==='ready'&&!discreet&&validDate(day)}),
  myEnergy:allowedEnergy.has(ownEnergy)?ownEnergy:null,
  ownEnergyHint,
  theirEnergy:allowedEnergy.has(fresh?.energy)?fresh.energy:null,
  privateView:discreet||status==='revoked',
  upcoming:shared?nextDate||null:null,
  memory:shared?memory||null:null,
  canShare:status==='ready'&&!discreet,
  askContext:discreet?null:copy
 };
}
export function projectPartnerNextDate(entries,day){
 const item=groupPartnerDates(Array.isArray(entries)?entries:[],day).upcoming[0];
 return item?{id:item.id,title:item.title,day:item.occurrence,time:item.time||''}:null;
}
export function projectPartnerRecentMemory(state){
 const item=state?.ready?newestReceived(state.rows):null;
 return item?{id:item.id,kind:item.kind==='clip'?'clip':'photo',createdAt:item.createdAt,blob:item.blob}:null;
}

export function mountPartnerToday({node,add,button,quiz,moodCard,actions,portrait,attachBud}){
 const root=node('div',null,'ember-today');
 const date=node('span',null,'ember-day-kicker eyebrow');
 const sync=button('',()=>actions.sync(sync),'quiet ember-sync-chip');
 const headline=add(node('header',null,'ember-today-header'),
  add(node('div'),date,node('h1','Today')),sync);
 const context=node('p',null,'ember-today-context eyebrow'),tip=node('p',null,'ember-today-copy');
 const ask=button('Ask Ember',event=>actions.ask(event.currentTarget,model.askContext),'quiet ember-today-ask');
 ask.setAttribute('aria-haspopup','dialog');
 const checkin=add(node('section',null,'ember-today-hero'),add(node('div',null,'ember-today-hero-content'),context,tip,ask),portrait);
 const stopBud=attachBud(portrait,true);
 const calendarTitle=node('h2','Shared calendar'),calendarCaption=node('p',null,'ember-week-caption muted');
 const calendarAction=button('Open calendar',()=>actions.calendar(),'quiet ember-week-open');
 const weekGrid=node('div',null,'ember-week-grid');weekGrid.setAttribute('role','group');weekGrid.setAttribute('aria-label','Shared calendar this week');
 const weekLegend=node('ul',null,'cal-legend ember-week-legend');weekLegend.setAttribute('aria-label','Shared calendar key');
 const calendarCard=add(node('section',null,'ember-home-calendar'),add(node('header',null,'ember-week-header'),
  add(node('div'),node('p','THIS WEEK','eyebrow'),calendarTitle,calendarCaption),calendarAction),weekGrid,weekLegend);
 let calendarSignature='';
 function paintCalendar(data){
  calendarCard.hidden=data.privateView&&!data.localCalendar;
  sameText(calendarTitle,data.localCalendar?'Saved calendar':'Shared calendar');
  weekGrid.setAttribute('aria-label',calendarTitle.textContent+' this week');
  weekLegend.setAttribute('aria-label',calendarTitle.textContent+' key');
  const week=data.calendar;
  calendarAction.hidden=!week;
  if(!week)calendarCaption.textContent=data.connection==='Offline'?'Reconnect to see your shared week.':data.connection==='Sync paused'?'Refresh your connection to see your shared week.':'Waiting for shared updates.';
  const signature=JSON.stringify(week);
  if(signature===calendarSignature)return;
  calendarSignature=signature;
  weekGrid.replaceChildren();weekLegend.replaceChildren();
  weekGrid.hidden=weekLegend.hidden=!week;
  if(!week)return;
  const first=week.days[0].date,last=week.days[6].date;
  const monthA=pretty(first,{month:'short'}),monthB=pretty(last,{month:'short'});
  calendarCaption.textContent=monthA+' '+Number(first.slice(-2))+' – '+(monthA===monthB?'':monthB+' ')+Number(last.slice(-2))+' · '+(week.confirmed?'Shared dates':'Date plans only');
  for(const {date,kinds} of week.days){
   const cell=button('',()=>actions.calendar(date),'insight-day ember-week-day'+(date===week.day?' current':''));
   cell.dataset.date=date;cell.setAttribute('aria-label',[pretty(date),...kinds.map(k=>sharedCalendarLabels[k])].join(', '));
   if(date===week.day)cell.setAttribute('aria-current','date');
   weekGrid.append(add(cell,node('span',pretty(date,{weekday:'short'}),'cal-weekday'),calendarDateBadge(node,String(Number(date.slice(-2))),kinds)));
  }
  const showed=new Set(week.days.flatMap(d=>d.kinds));
  for(const kind of Object.keys(sharedCalendarLabels))if(showed.has(kind))weekLegend.append(add(node('li'),calendarDateBadge(node,null,[kind]),node('span',sharedCalendarLabels[kind])));
  weekLegend.hidden=!weekLegend.children.length;
 }
 const mine=node('strong'),theirs=node('strong');
 const edit=button('Log my energy',()=>actions.energy(),'quiet ember-energy-edit');
 const other=add(node('div',null,'ember-energy-person'),node('span','Partner','eyebrow'),theirs);
 const energy=add(node('section',null,'ember-energy-card'),
  add(node('div',null,'ember-energy-head'),node('h2','Energy today'),edit),
  add(node('div',null,'ember-energy-row'),add(node('div',null,'ember-energy-person'),node('span','You','eyebrow'),mine),other));
 const together=add(node('section',null,'ember-together'),node('p','TOGETHER TODAY','eyebrow'),quiz);
 const togetherText=node('p','A quick question to make time for each other.','muted');
 const privateAction=button('Open my journal',()=>actions.journal(),'quiet');
 together.append(add(node('div',null,'ember-private-together'),node('h2','A moment for you'),togetherText,privateAction));
 const dateTitle=node('h2','Coming up'),dateCopy=node('p',null,'muted'),dateAction=button('',()=>actions.date(model.upcoming),'quiet ember-next-date');
 const symbol=(icon)=>{const n=add(node('span',null,'ember-quick-icon'),floralIcon(icon));n.setAttribute('aria-hidden','true');return n};
 const plan=add(node('section',null,'ember-small-card'),symbol('dates'),add(node('div'),dateTitle,dateCopy,dateAction));
 const received=node('p',null,'muted');
 const thumb=node('img',null,'ember-memory-thumb');thumb.alt='';thumb.decoding='async';thumb.hidden=true;
 const memoryAction=button('',()=>actions.memory(model.memory),'quiet ember-memory-open');
 const memory=add(node('section',null,'ember-small-card ember-memory-card'),symbol('tool-memories'),thumb,
  add(node('div'),node('h2','Memories'),received,memoryAction));
 const home=button('Visit our Home',()=>actions.home(),'quiet');home.hidden=!actions.home;
 const mood=!moodCard&&actions.mood?button('Log my mood',event=>actions.mood(event.currentTarget),'quiet'):null;
 mood?.setAttribute('aria-haspopup','dialog');
 const shortcuts=add(node('div',null,'ember-today-shortcuts'),mood,home);
 const extra=add(node('div',null,'ember-today-extras'),plan,memory);
 root.append(headline,calendarCard,checkin,...(moodCard?[moodCard]:[]),energy,together,extra,shortcuts);
 let model={},blob=null,url=null;
 const sameText=(el,t)=>{if(el.textContent!==t)el.textContent=t};
 function paintThumbnail(next){
  if(next===blob)return;
  if(url)URL.revokeObjectURL(url);
  blob=next;url=blob?URL.createObjectURL(blob):null;
  thumb.hidden=!url;
  if(url)thumb.src=url;else thumb.removeAttribute('src');
 }
 return {root,update(data){
  model=data;
  sameText(date,pretty(data.day,{weekday:'long',month:'short',day:'numeric'}));
  sameText(context,data.eyebrow||'A note from Ember');
  sameText(tip,data.copy);
  sameText(sync,data.connection);
  sync.setAttribute('aria-label',data.connection+(data.connection==='Preview'?'':data.privateView?' · open Settings':' · shared connection'));
  sync.disabled=data.connection==='Preview';
  sync.dataset.status=data.connection;
  paintCalendar(data);
  sameText(mine,data.myEnergy||data.ownEnergyHint||'Not logged');
  sameText(theirs,data.theirEnergy||'Not shared');
  other.hidden=data.privateView;
  edit.hidden=false;
  sameText(edit,data.myEnergy?'Edit mine':'Log mine');
  edit.setAttribute('aria-label',data.myEnergy?'Edit my energy':'Log my energy');
  quiz.hidden=data.privateView&&!data.localQuiz||data.connection==='Checking';
  together.querySelector('.ember-private-together').hidden=!quiz.hidden;
  sameText(togetherText,data.privateView?'You can still write privately or use your personal tools.':'Your daily question will be here when the connection is ready.');
  extra.hidden=plan.hidden=!data.canShare&&!data.localCalendar;memory.hidden=!data.canShare;
  sameText(dateTitle,data.upcoming?.title||'Coming up');
  sameText(dateCopy,data.upcoming?pretty(data.upcoming.day,{weekday:'short',month:'short',day:'numeric'})+(data.upcoming.time?' · '+data.upcoming.time:''):'Make a little time for each other.');
  sameText(dateAction,data.upcoming?'Open invitation':'Plan a date');
  dateAction.disabled=!data.canShare&&!data.localCalendar;
  if(data.localCalendar){sameText(dateCopy,'View saved plans or add a private date.');sameText(dateAction,'Open dates')}
  sameText(received,data.memory?(data.memory.kind==='clip'?'Latest clip from your partner':'Latest photo from your partner'):'A place for the little things you share.');
  sameText(memoryAction,data.memory?'Open latest':'Open Memories');
  memoryAction.disabled=!data.canShare;
  paintThumbnail(data.memory?.blob instanceof Blob?data.memory.blob:null);
 },destroy(){stopBud();paintThumbnail(null);}};
}
