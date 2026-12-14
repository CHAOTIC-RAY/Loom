import {partnerDailyInsight} from './loom-daily-insight.js';
import {groupPartnerDates} from './loom-partner-dates-model.js';
import {pretty,validDate} from './model.js';
import {floralIcon} from './floral-icons.js';
import {partnerEnergyLevels} from './loom-partner-dates-client.js';

const label={loading:'Checking',ready:'Linked',offline:'Offline',paused:'Sync paused',revoked:'Link ended',preview:'Preview'};
const neutral='Ask what would make their day a little easier.';
const allowedEnergy=new Set(partnerEnergyLevels);
const newestReceived=rows=>Array.isArray(rows)?rows.find(row=>row?.direction==='received'&&typeof row.id==='string'&&typeof row.createdAt==='number'):null;
export function buildPartnerToday({day,status='loading',snapshot,rows,ownEnergy,ownEnergyHint,discreet=false,nextDate,memory}={}){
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
  connection:label[status]||label.loading,copy,eyebrow,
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

export function mountPartnerToday({node,add,button,avatar,quiz,actions}){
 const root=node('div',null,'ember-today');
 const date=node('span',null,'ember-day-kicker eyebrow');
 const sync=button('',()=>actions.sync(sync),'quiet ember-sync-chip');
 const headline=add(node('header',null,'ember-today-header'),
  add(node('div'),date,node('h1','Today')),sync);
 const heroTitle=node('h2','A little closer today');
 const heroCopy=node('p',null,'ember-today-copy');
 const context=node('span',null,'ember-today-context');
 const ask=button('Ask Ember',event=>actions.ask(event.currentTarget),'primary ember-today-ask');
 ask.setAttribute('aria-haspopup','dialog');
 const hero=add(node('section',null,'ember-today-hero'),
  add(node('div',null,'ember-today-hero-content'),node('p','A NOTE FROM EMBER','eyebrow'),heroTitle,heroCopy,context,ask),avatar);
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
 const calendar=button('Shared calendar',()=>actions.calendar(),'quiet');
 const mood=actions.mood&&button('Log my mood',event=>actions.mood(event.currentTarget),'quiet');
 mood?.setAttribute('aria-haspopup','dialog');
 const shortcuts=add(node('div',null,'ember-today-shortcuts'),mood,calendar,home);
 const extra=add(node('div',null,'ember-today-extras'),plan,memory);
 root.append(headline,hero,energy,together,extra,shortcuts);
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
  sameText(date,'WITH EMBER');
  sameText(sync,data.connection);
  sync.setAttribute('aria-label',data.connection+(data.connection==='Preview'?'':' · shared connection'));
  sync.disabled=data.connection==='Preview';
  sync.dataset.status=data.connection;
  sameText(heroTitle,data.privateView?'Take today at your pace':'A little closer today');
  sameText(heroCopy,data.copy);
  context.hidden=!data.eyebrow;sameText(context,data.eyebrow||'');
  sameText(mine,data.myEnergy||data.ownEnergyHint||'Not logged');
  sameText(theirs,data.theirEnergy||'Not shared');
  other.hidden=data.privateView;
  sameText(edit,data.myEnergy?'Edit mine':'Log mine');
  edit.setAttribute('aria-label',data.myEnergy?'Edit my energy':'Log my energy');
  quiz.hidden=data.privateView||data.connection==='Checking';
  together.querySelector('.ember-private-together').hidden=!quiz.hidden;
  sameText(togetherText,data.privateView?'You can still write privately or use your personal tools.':'Your daily question will be here when the connection is ready.');
  plan.hidden=memory.hidden=data.privateView;
  sameText(dateTitle,data.upcoming?.title||'Coming up');
  sameText(dateCopy,data.upcoming?pretty(data.upcoming.day,{weekday:'short',month:'short',day:'numeric'})+(data.upcoming.time?' · '+data.upcoming.time:''):'Make a little time for each other.');
  sameText(dateAction,data.upcoming?'Open invitation':'Plan a date');
  dateAction.disabled=!data.canShare;
  sameText(received,data.memory?(data.memory.kind==='clip'?'Latest clip from your partner':'Latest photo from your partner'):'A place for the little things you share.');
  sameText(memoryAction,data.memory?'Open latest':'Open Memories');
  memoryAction.disabled=!data.canShare;
  paintThumbnail(data.memory?.blob instanceof Blob?data.memory.blob:null);
  calendar.hidden=data.privateView;
 },destroy(){paintThumbnail(null);}};
}
