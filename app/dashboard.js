import {moodLabel} from './loom-moods.js';
import {renderGameHistory} from './loom-play-history.js';
import {dailyCardCopy,aiReflectionQuestion,isAiReflectionDay} from './daily-for-you.js';
import {aiConnectionType,casualReflection,casualUnlocked,followupsEnabled,topicFollowup,topicFollowupsEnabled,webFollowup} from './loom-casual-client.js';
import {floralIcon} from './floral-icons.js';
import * as M from './model.js';
import {guide} from './guides.js';
import {suggestedGuideIds} from './knowledge-library.js';
import {motionAllowed} from './motion.js';
import {cycleMedicationForDates,ovulationForecast,calendarForecast} from './ovulation-estimate.js';
import {mountInsightCalendar} from './insight-calendar.js';
import {resolveMascotAppearance} from './mascot.js';

const preferredGuideIds=data=>suggestedGuideIds(M.memoryGuidePrefs(data));
export function selectDailyForYou(data,day=M.dateKey()){
 if(data.settings.discreet)return null;
 const preferred=preferredGuideIds(data).map(guide).find(Boolean);
 const today=M.insight(data,day),g=preferred||guide(today.id);
 return g&&{guide:g,reason:preferred?'Based on the topics you chose.':today.reason};
}

const dailyAiKey='loom-for-you-reflection-v1';
let dailyAiPending=null;
const dailyAiAllowed=()=>aiConnectionType()==='gemini'?topicFollowupsEnabled():followupsEnabled()||casualUnlocked();
async function dailyAi(day){
 if(!isAiReflectionDay(day)||!dailyAiAllowed())return null;
 const connection=aiConnectionType();
 const active=()=>dailyAiAllowed()&&aiConnectionType()===connection;
 if(dailyAiPending?.day===day&&dailyAiPending.connection===connection)return dailyAiPending.result;
 let saved;try{saved=JSON.parse(localStorage.getItem(dailyAiKey)||'null')}catch{}
 if(saved?.day===day&&saved.connection===connection)return aiReflectionQuestion(saved.question);
 const result=(async()=>{
  try{localStorage.setItem(dailyAiKey,JSON.stringify({day,connection}));}catch{}
  try{
   // The input is the same fictional, generic category for everyone. No logs leave the app.
   const output=connection==='gemini'?await topicFollowup('feelings'):followupsEnabled()?await webFollowup('feelings'):await casualReflection('feelings');
   const question=aiReflectionQuestion(output?.reply);
   if(question&&active())try{localStorage.setItem(dailyAiKey,JSON.stringify({day,connection,question}));}catch{}
   return active()?question:null;
  }catch{return null;}
 })();
 dailyAiPending={day,connection,result};return result;
}

export function renderDailyForYou({data,node,add,button,article},day=M.dateKey(),home=false){
 const item=selectDailyForYou(data,day);
 if(!item)return null;
 const g=item.guide;
 const card=node('section',null,'panel loom-daily-for-you'+(home?' bloom-reading':''));
 card.dataset.dailyGuide=g.id;
 const [headline,tip]=dailyCardCopy(g,data.settings.demo?'':data.entries[day]?.mood,day);
 const heading=Object.assign(node('h2',headline),{id:'loom-daily-for-you-title'});
 const copy=node('p',tip);
 const eyebrow=node('p','Today’s reading','eyebrow');
 const read=button('Read guide',()=>article(g.id,item.reason),'quiet loom-daily-for-you-link');
 if(home&&!data.settings.demo&&dailyAiAllowed()&&isAiReflectionDay(day)){
  // Render the curated tip immediately; only request an optional reflection when the card is reached.
  const visible=new IntersectionObserver(rows=>{
   if(!rows.some(row=>row.isIntersecting))return;
   visible.disconnect();
   dailyAi(day).then(question=>{
    if(!question||!card.isConnected||!dailyAiAllowed()||document.visibilityState==='hidden'||M.dateKey()!==day)return;
    const label=node('span','AI reflection','loom-daily-for-you-kind');
    card.querySelector('.loom-daily-for-you-head').append(label);
    copy.textContent=question;read.textContent='Read related guide';
   });
  },{threshold:.25});
  visible.observe(card);
  const cleanup=new MutationObserver(()=>{if(!card.isConnected){visible.disconnect();cleanup.disconnect()}});
  queueMicrotask(()=>{if(card.parentElement)cleanup.observe(card.parentElement,{childList:true});else visible.disconnect()});
 }
 if(home){
  heading.textContent='Today’s reading';
  card.setAttribute('aria-labelledby',heading.id);
  return add(card,add(node('header',null,'loom-daily-for-you-head'),heading),
   add(node('div',null,'loom-daily-for-you-copy'),copy),read);
 }
 const mark=floralIcon('guides','loom-daily-for-you-mark');mark.setAttribute('aria-hidden','true');
 const attribution=add(node('div',null,'loom-daily-for-you-attribution'),
  node('p','Educational · Source: '+g.publisher,'muted'),node('p',g.status,'muted'));
 card.setAttribute('aria-labelledby',heading.id);
 return add(card,
  add(node('header',null,'loom-daily-for-you-head'),add(node('div'),eyebrow,heading),mark),
  add(node('div',null,'loom-daily-for-you-copy'),copy),
  add(node('footer',null,'loom-daily-for-you-foot'),attribution,read));
}

const relatedByGuide={
 'cycle-days':['flow','changes'],flow:['products','comfort'],cramps:['comfort','questions'],
 'pill-record':['bleeding','questions'],journal:['cycle-days','questions'],changes:['cycle-days','questions'],
 intimacy:['journal','questions']
};
export function selectFeaturedForYou(data,day=M.dateKey()){
 const daily=selectDailyForYou(data,day);
 if(!daily)return [];
 const id=daily.guide.id,likely=M.insight(data,day).id,related=relatedByGuide[id]||[];
 return [...new Set([...preferredGuideIds(data),likely,...related,'cycle-days','journal','questions'])]
  .filter(candidate=>candidate!==id).map(guide).filter(Boolean).slice(0,2);
}
const featuredHomeTitles={
 'cycle-days':'Counting cycle days',flow:'Understanding flow',products:'Period products',changes:'Changes in your cycle',
 cramps:'When cramps start',comfort:'Cramp comfort',heavy:'Heavy flow','pill-record':'Your pill record',
 bleeding:'Bleeding on the pill',journal:'Looking back',questions:'Questions for your clinician',
 intimacy:'Comfort and intimacy','research-cycle-mood':'Cycle and mood','research-cycle-variation':'Cycle length and ovulation',
 'sexual-health-communication-book':'Sex and boundaries','marriage-communication-book':'Checking in with your partner',
 'emotional-intimacy-book':'Asking for support'
};
export function renderFeaturedForYou({data,node,add,button,article},day=M.dateKey(),home=false){
 const featured=selectFeaturedForYou(data,day);
 if(!featured.length)return null;
 const panel=node('section',null,'loom-featured-for-you');panel.setAttribute('aria-labelledby','loom-featured-for-you-title');
 if(home)panel.classList.add('loom-featured-home');
 const heading=Object.assign(node('h2','Featured for You'),{id:'loom-featured-for-you-title'});
 const grid=node('div',null,'loom-featured-for-you-grid');
 for(const g of featured){
  const b=button('',()=>article(g.id),'loom-featured-for-you-card');
  b.dataset.featuredGuide=g.id;
  const mark=floralIcon('guides','loom-featured-for-you-mark');mark.setAttribute('aria-hidden','true');
  const arrow=floralIcon('next','loom-featured-for-you-arrow');arrow.setAttribute('aria-hidden','true');
  const name=home?(Object.hasOwn(featuredHomeTitles,g.id)?featuredHomeTitles[g.id]:g.title):g.title;
  grid.append(add(b,home?null:mark,add(node('span',null,'loom-featured-for-you-text'),node('strong',name),home?null:node('small','Source: '+g.publisher)),arrow));
 }
 return add(panel,heading,grid);
}

// A recap shows the flower for the reported mood, independent of the current cycle.
const moodArt=(data,mood)=>resolveMascotAppearance({settings:data.settings},M.dateKey(),{mood}).src;
const pluralDays=n=>n+(n===1?' day':' days');
const shortDate={day:'numeric',month:'short',year:'numeric'};

export function summarizeRange(data,anchor,range,now=M.dateKey()){
 // A month follows the displayed calendar. Shorter ranges end at the selected day.
 const end=anchor>now?now:anchor;
 let first,last;
 if(range==='month'){
  first=end.slice(0,7)+'-01';
  const monthEnd=M.shift(M.shift(first,31).slice(0,7)+'-01',-1);
  last=monthEnd>now?now:monthEnd;
 }else{
  first=M.shift(end,range==='week'?-6:-13);
  last=end;
 }
 const days=Array.from({length:M.delta(last,first)+1},(_,i)=>M.shift(first,i));
 const entries=days.map(d=>data.entries[d]).filter(Boolean);
 const count=(values,test)=>values.map(v=>[v,entries.filter(row=>test(row,v)).length]).filter(([,n])=>n);
 return {days,checkins:entries.length,
  mood:count([...new Set(entries.map(row=>row.mood).filter(Boolean))],(row,v)=>row.mood===v).sort((a,b)=>b[1]-a[1]),
  energy:count(['Low','Medium','High'],(row,v)=>row.energy===v),
  symptoms:count(M.symptoms,(row,v)=>row.symptoms?.includes(v)).sort((a,b)=>b[1]-a[1]),
  desire:M.profilePreferences(data).focus.includes('desire')?count(M.desireLevels,(row,v)=>row.desire===v):[],
  taken:days.filter(d=>data.pills[d]==='taken').length,
  skipped:days.filter(d=>data.pills[d]==='skipped').length,
  bleeding:days.filter(d=>M.periodOn(data,d)?.kind==='period').length
 };
}

// Compare equal spans of calendar days. Only count an observation if the
// user actually supplied that field, including on days with other logs.
export function compareRecordedDays(data,days,field,value){
 if(data.settings.discreet||!days.length||!['mood','energy','symptoms'].includes(field))return null;
 const previous=days.map(day=>M.shift(day,-days.length));
 function summarize(span){
  const recorded=[],matches=[];
  for(const day of span){
   const answer=data.entries[day]?.[field];
   if(field==='symptoms'?(!Array.isArray(answer)||!answer.length):!answer)continue;
   recorded.push(day);
   if(field==='symptoms'?answer.includes(value):answer===value)matches.push(day);
  }
  return {start:span[0],end:span.at(-1),recorded:recorded.length,matches};
 }
 return {selected:summarize(days),previous:summarize(previous)};
}

function comparisonRow(H,label,line,value,{days,field,showDay},name){
 const {node,add,button,data}=H;
 const row=node('details',null,'recap-compare');
 const summary=add(node('summary'),label,line,node('span',pluralDays(value)),floralIcon('next'));
 const body=node('div',null,'recap-comparison');
 row.addEventListener('toggle',()=>{
  if(!row.open||body.childElementCount)return;
  const comparison=compareRecordedDays(data,days,field,name);
  if(!comparison)return;
  for(const [title,period] of [['Selected',comparison.selected],['Previous',comparison.previous]]){
   const {start,end,matches,recorded}=period;
   const dates=start===end?M.pretty(end,shortDate):M.pretty(start,start.slice(0,4)===end.slice(0,4)?undefined:shortDate)+' – '+M.pretty(end,shortDate);
   const group=add(node('section'),node('h4',title+' · '+dates));
   const kind=field==='symptoms'?'symptom':field;
   const result=recorded?'Matched '+matches.length+' of '+pluralDays(recorded)+' with '+kind+' logs':'No '+kind+' logs';
   group.append(node('p',result,'muted'));
   if(matches.length){
    const list=node('div',null,'recap-matches');
    for(const day of matches){
     const open=button(M.pretty(day),()=>showDay(day),'quiet');
     open.setAttribute('aria-label','View '+M.pretty(day,shortDate)+' in the calendar');
     list.append(open);
    }
    group.append(list);
   }
   body.append(group);
  }
  body.append(node('p','Only logged days count. A blank day tells us nothing about how you felt.','muted recap-hint'));
 });
 return add(row,summary,body);
}

function chart(H,title,rows,max,compare=null){
 const {node,add}=H;
 const block=add(node('section',null,'recap-chart'),node('h3',title));
 const list=node(compare?'div':'dl');
 for(const [name,value] of rows){
  const line=node('span',null,'recap-track');
  line.setAttribute('aria-hidden','true');
  line.style.setProperty('--amount',(100*value/max)+'%');
  const flower=title==='Mood'&&Object.assign(node('img'),{src:moodArt(H.data,name),alt:'',width:28,height:28});
  const label=add(node(compare?'span':'dt'),flower,node('span',title==='Mood'?moodLabel(name):name));
  list.append(compare?comparisonRow(H,label,line,value,compare,name):add(node('div'),label,add(node('dd'),line,node('span',pluralDays(value)))));
 }
 return add(block,list);
}

function recap(H,now){
 const {node,add,button,data,page,checkin}=H;
 const panel=node('section',null,'panel loom-pattern-panel');
 const heading=node('h2','Your recap');
 const tabs=node('div',null,'recap-range');
 tabs.setAttribute('role','group');
 tabs.setAttribute('aria-label','Recap range');
 const windowLabel=node('p',null,'muted recap-dates');
 windowLabel.setAttribute('role','status');
 const content=node('div',null,'recap-body');
 let range='fortnight',anchor=now;
 for(const [id,name] of [['week','7 days'],['fortnight','14 days'],['month','Month']]){
  const tab=button(name,()=>{range=id;draw()},'recap-choice');
  tab.dataset.range=id;
  tabs.append(tab);
 }
 const calendar=mountInsightCalendar(H,date=>{
  anchor=date>now?now:date;
  draw();
 });
 function draw(){
  const {days,checkins,mood,energy,symptoms,desire,taken,skipped,bleeding}=summarizeRange(data,anchor,range,now);
  const first=days[0],last=days.at(-1);
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.range===range));
  const span=first===last?M.pretty(first,shortDate):M.pretty(first,first.slice(0,4)===last.slice(0,4)?undefined:shortDate)+' – '+M.pretty(last,shortDate);
  windowLabel.textContent=span+' · '+checkins+(checkins===1?' check-in':' check-ins');
  content.replaceChildren();
  if(bleeding||taken||skipped){
   const summary=node('div',null,'recap-totals');
   if(bleeding)summary.append(node('p',pluralDays(bleeding)+' of menstruation logged'));
   if(taken||skipped)summary.append(node('p','Pills logged · '+[taken&&taken+' taken',skipped&&skipped+' skipped'].filter(Boolean).join(', ')));
   content.append(summary);
  }
  const other=data.periods.filter(p=>p.kind==='bleeding'&&p.start<=last&&p.end>=first).length;
  if(other)content.append(node('p',other+(other===1?' other bleeding entry':' other bleeding entries')+' in this range. These are observations, not predicted periods.','muted recap-hint'));
  if(checkins){
   const strip=node('div',null,'loom-pattern-strip');
   strip.setAttribute('role','group');
   strip.setAttribute('aria-label','Check-ins by date. Choose a day to see its record.');
   for(const day of days){
    const entry=data.entries[day],form=entry?.mood;
    const dot=button('',()=>calendar.showDay(day),'loom-pattern-dot'+(entry?' with-log':''));
    dot.setAttribute('aria-label',[M.pretty(day,shortDate),entry?'Check-in saved':'No check-in',moodLabel(entry?.mood),entry?.energy&&entry.energy+' energy'].filter(Boolean).join(', '));
    if(day===now)dot.setAttribute('aria-current','date');
    const icon=form?Object.assign(node('img'),{src:moodArt(data,form),alt:'',width:28,height:28}):node('span',entry?'◆':'·');
    const level=['Low','Medium','High'].indexOf(entry?.energy)+1;
    const meter=node('span',null,'recap-energy');
    meter.setAttribute('aria-hidden','true');
    for(let i=0;i<level;i++)meter.append(node('i'));
    add(dot,icon,node('span',String(Number(day.slice(-2)))),energy.length&&meter);
    strip.append(dot);
   }
   const legend='Shaded days have a check-in.'+(energy.length?' Energy runs from one dot (low) to three (high).':'');
   add(content,strip,node('p',legend+' Select a day to review it.','muted recap-hint'));
   const compare=!data.settings.discreet&&(mood.length||energy.length||symptoms.length);
   if(compare)content.append(node('p','Select a mood, energy level or symptom to compare with the previous '+pluralDays(days.length)+' and review dates.','recap-compare-hint'));
   for(const [label,values,field] of [['Mood',mood,'mood'],['Energy',energy,'energy'],['Symptoms',symptoms,'symptoms'],['Sex drive',desire]]){
    if(values.length)content.append(chart(H,label,values,checkins,compare&&field?{days,field,showDay:day=>calendar.showDay(day)}:null));
   }
   if(!mood.length&&!energy.length)content.append(node('p','Log mood or energy to see how often each appears.','muted'));
   if(symptoms.length)content.append(button('Symptoms in the last 14 days',()=>page('Patterns')));
  }else{
   const art=Object.assign(node('img'),{src:'./assets/tulip.webp',alt:'',width:72,height:72});
   content.append(add(node('div',null,'recap-empty'),art,node('h3','No check-ins here yet'),
    node('p','Choose another date or tell Pia how you feel. Each check-in adds a day to your recap.','muted'),
    button('Check in for '+M.pretty(anchor),()=>checkin(anchor))));
  }
 }
 const jump=button('Open calendar',()=>{
  calendar.panel.scrollIntoView({block:'start',behavior:motionAllowed()?'smooth':'instant'});
  calendar.panel.querySelector('h2').focus({preventScroll:true});
 },'quiet calendar-jump');
 add(panel,heading,tabs,windowLabel,content,jump);
 return add(node('div',null,'insight-workspace'),calendar.panel,panel);
}

export function renderDashboard(H){
 const {main,data,node,add,button,primary,title,section,page,history,checkin}=H,now=M.dateKey();
 const stats=M.cycleStats(data),cycle=M.cycle(data,now),pill=M.packDay(data,now);
 const records=Object.keys(data.pills).sort().reverse(), days=Array.from({length:14},(_,i)=>M.shift(now,i-13));
 const counts=M.symptoms.map(s=>[s,days.filter(d=>data.entries[d]?.symptoms?.includes(s)).length]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]);
 const pref=M.profilePreferences(data),mode=data.settings.mode;
 const pillText=pill?(pill.scheduled?({taken:'Taken',skipped:'Skipped'}[data.pills[now]]||'Not logged'):'No pill scheduled'):'No pack for today';
 const widgets=node('div',null,'insight-bento');
 function widget(k,v,p,a,style){const b=button('',a,'bento-tile '+style);
  b.setAttribute('aria-label',k+': '+v.replace(/[.!?]+$/,'')+'. '+p.replace(/[.!?]+$/,'')+'.');
  add(b,node('span',k,'bento-label'),floralIcon(style==='pills'?'pill':style,'bento-glyph'),node('strong',v),node('span',p,'bento-detail'),floralIcon('next','bento-arrow'));
  for(const icon of b.querySelectorAll('.bento-glyph,.bento-arrow'))icon.setAttribute('aria-hidden','true');
  return b;
 }
 const hormone=cycleMedicationForDates(data,now);
 const cycleTile=widget('Cycle',cycle&&mode!=='pill'&&!hormone?'Day '+cycle.day:stats.length?pluralDays(stats.length)+' logged':'No dates yet',hormone||mode==='pill'?'Natural periods only':'Dates & history',history,'cycle');
 const pillTile=widget('Pills',pill?'Pack day '+pill.day:pillText,pill?pillText:records.length?'View history':'Set up a pack',()=>page('Pills'),'pills');
 const patterns=widget('Patterns',counts.length?counts[0][0]:'Symptoms',counts.length?pluralDays(counts[0][1])+' in 14':'Last 14 days',()=>page('Patterns'),'patterns');
 const byGoal={cycle:cycleTile,pills:pillTile,mood:patterns,desire:patterns};
 widgets.append(...new Set([...(pref.focus||[]).map(k=>byGoal[k]).filter(Boolean),...(mode==='pill'?[pillTile,cycleTile]:[cycleTile,pillTile]),patterns]));
 const thisPeriod=M.periodOn(data,now),natural=cycle&&mode!=='pill'&&!hormone;
 const periodLabel=natural?(thisPeriod?.kind==='period'?'Period · Day ':'Cycle day ')+cycle.day:'Your recorded cycle';
 const measures=node('dl',null,'loom-cycle-stats');
 for(const [name,value] of [
  ['Previous cycle',stats.last===null?'Not enough dates':stats.last+' days'],
  ['Last logged period',stats.length===null?'No dates yet':stats.length+' days'],
  ['Recorded cycle range',stats.range?stats.range[0]+'–'+stats.range[1]+' days':'Not enough dates']
 ])measures.append(add(node('div'),node('dt',name),node('dd',value)));
 const record=section('CYCLE SUMMARY',periodLabel,node('p',natural?'Started '+M.pretty(cycle.start)+'. Based on your recorded dates.':'This summary uses dates you recorded as natural periods.','muted'),measures,button('View cycle history',history));
 record.classList.add('loom-cycle-summary');
 if(stats.samples>1){
  const starts=data.periods.filter(p=>p.kind==='period').map(p=>p.start).sort().reverse().slice(0,7);
  const rows=starts.slice(1).map((s,i)=>[M.pretty(s,shortDate),M.delta(starts[i],s)]);
  record.append(chart(H,'Days between period starts',rows,Math.max(...rows.map(([,n])=>n))));
 }
 const forecast=ovulationForecast(data,now);
 const note=forecast.info?.message??({
  pcos:'Loom pauses calendar estimates when PCOS is selected because timing may vary.',
  'profile-restart':'Your medication settings changed. Loom needs four natural period starts recorded after that change before estimating again.',
  history:'Log your last natural period to see a first estimate.',
  'variable-history':'Your recent cycle lengths vary too much for this calendar estimate.',
  outdated:'The previous estimate has passed. A new recorded natural period can update it.',
  manual:'Your own calendar mark is shown instead of a new ovulation estimate.',
  bleeding:'The estimated day overlaps logged bleeding, so Loom is not showing a new estimate.',
 })[forecast.reason]??'';
 const dates=calendarForecast(data,now);
 const forecastCopy='Estimates update on this device as you edit or add natural period dates. Symptoms, mood, pill doses and bleeding that is not a period are not used to calculate a date.';
 const forecastPanel=!data.settings.discreet&&section('ESTIMATE, NOT A RECORD',dates?'Cycle estimate':'No calendar estimate',
  dates&&add(node('dl',null,'loom-cycle-stats'),
   add(node('div'),node('dt','Estimated next period'),node('dd',M.pretty(dates.expectedPeriod)+(dates.end!==dates.expectedPeriod?' – '+M.pretty(dates.end):''))),
   dates.date&&add(node('div'),node('dt',dates.manual?'Your ovulation estimate':'Estimated ovulation'),node('dd',M.pretty(dates.date)))),
  dates&&!dates.samples&&node('p','First estimate uses a 28-day cycle. More dates will personalise it.','muted'),
  !dates&&note&&node('p',note,'muted'),
  forecast.info?.source&&H.sourceLink?.('Read the source',forecast.info.source),
  node('p',forecastCopy+' Estimates do not confirm ovulation and are not for birth control.','muted'));
 if(forecastPanel)forecastPanel.classList.add('loom-cycle-estimate');
 const daily=renderDailyForYou(H,now),featured=renderFeaturedForYou(H,now);
 const isEmpty=!data.periods.length&&!data.discharges?.length&&!records.length&&!Object.keys(data.entries).length&&!Object.keys(data.calendarMarks||{}).length;
 const emptyHero=isEmpty?add(node('section',null,'panel loom-insights-empty'),
  Object.assign(node('img',null,'loom-empty-mascot'),{src:resolveMascotAppearance(data,now).src,alt:'',width:76,height:76}),
  add(node('div'),node('p','GETTING STARTED','eyebrow'),node('h2','Your patterns will bloom here'),node('p','Log a first period date, pill dose, or quick check-in with Pia to start building your timeline.','muted'),primary('Check in with Pia',()=>checkin(now)))):null;
 add(main,title('YOUR RECORDS','Insights'),emptyHero,widgets,recap(H,now),record,forecastPanel,renderGameHistory(H,now),daily,featured);
}
