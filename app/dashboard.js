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
 const eyebrow=node('p','Today’s For You','eyebrow');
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
  heading.textContent='Today’s For You';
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

export function renderDashboard(H){
 const {main,data,node,add,button,primary,title,section,page,history,article,checkin}=H,now=M.dateKey();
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
 const cycleTile=widget('Cycle',cycle&&mode!=='pill'&&!hormone?'Day '+cycle.day:stats.length?stats.length+' days logged':'No dates yet',hormone?'Recorded natural periods only.':mode==='pill'?'Natural cycle history only.':cycle?'From the start date you recorded.':'Open your calendar and past dates.',history,'cycle');
 const pillTile=widget('Pills',pill?'Pack day '+pill.day:pillText,pill?pillText:records.length?'View prior doses.':'Set up a pack or see your history.',()=>page('Pills'),'pills');
 const patterns=widget('Patterns',counts.length?counts[0][0]:'Your patterns',counts.length?counts[0][1]+' recorded '+(counts[0][1]===1?'day':'days')+' in the last two weeks.':'See what you’ve logged over 14 days.',()=>page('Patterns'),'patterns');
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
 const rhythm=node('div',null,'loom-pattern-strip');rhythm.setAttribute('role','group');rhythm.setAttribute('aria-label','Check-ins over the last 14 days');
 for(const day of days){
  const entry=data.entries[day],symptomCount=entry?.symptoms?.length||0;
  const dot=button(String(Number(day.slice(-2))),()=>checkin(day),'loom-pattern-dot'+(symptomCount?' with-symptoms':entry?' with-log':''));
  dot.setAttribute('aria-label',[M.pretty(day,{weekday:'long',day:'numeric',month:'long'}),symptomCount?symptomCount+' logged '+(symptomCount===1?'symptom':'symptoms'):entry?'check-in saved':'no check-in saved'].join(', '));
  if(day===now)dot.setAttribute('aria-current','date');rhythm.append(dot);
 }
 const patternsPanel=section('LAST 14 DAYS','Your check-in rhythm',node('p','Filled dates have a check-in. A ring marks a check-in with symptoms. Tap a day to open it.','muted'),rhythm,button('See symptom patterns',()=>page('Patterns')));
 patternsPanel.classList.add('loom-pattern-panel');
 if(pref.focus.includes('desire')){
  const totals=M.desireLevels.map(k=>[k,days.filter(d=>data.entries[d]?.desire===k).length]).filter(([,n])=>n);
  patternsPanel.append(node('h3','Sex drive you logged'),node('p',totals.length?totals.map(([k,n])=>k+': '+n).join(' · '):'No entries in the last 14 days.','muted'));
 }
 const foot=section('WHEN YOU FEEL LIKE IT','A moment with Pia',node('p','Log one thing or a few. Pia will ask one question at a time.','muted'),primary('Check in with Pia',()=>checkin(now)));
 foot.classList.add('bento-foot');
 const forecast=ovulationForecast(data,now);
 const recentBleeding=data.periods.filter(p=>p.kind==='bleeding'&&p.start<=now&&p.end>=days[0]).length;
 if(recentBleeding)patternsPanel.append(node('p',recentBleeding+(recentBleeding===1?' other bleeding entry':' other bleeding entries')+
  ' in the last 14 days. These are observations, not predicted periods.','muted'));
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
 const calendar=mountInsightCalendar(H);
 const jump=button('Open calendar',()=>{calendar.scrollIntoView({block:'start',behavior:motionAllowed()?'smooth':'instant'});calendar.querySelector('h2').focus({preventScroll:true})},'quiet calendar-jump');
 const daily=renderDailyForYou(H,now),featured=renderFeaturedForYou(H,now);
 const isEmpty=!stats.length&&!records.length&&!Object.keys(data.entries).length;
 const emptyHero=isEmpty?add(node('section',null,'panel loom-insights-empty'),
  Object.assign(node('img',null,'loom-empty-mascot'),{src:resolveMascotAppearance(data,now).src,alt:'',width:76,height:76}),
  add(node('div'),node('p','GETTING STARTED','eyebrow'),node('h2','Your patterns will bloom here'),node('p','Log a first period date, pill dose, or quick check-in with Pia to start building your timeline.','muted'),primary('Check in with Pia',()=>checkin(now)))):null;
 add(main,title('BASED ON YOUR LOGS','Insights','Explore the dates, pills, and patterns you’ve recorded.'),emptyHero,jump,widgets,record,forecastPanel,patternsPanel,calendar,renderGameHistory(H,now),daily,featured,foot);
}
