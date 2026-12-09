import {floralIcon} from './floral-icons.js';
import * as M from './model.js';
import {guide} from './guides.js';
import {knowledgeGuide,suggestedGuideIds} from './knowledge-library.js';
import {motionAllowed} from './motion.js';
import {mountInsightCalendar} from './insight-calendar.js';

export function renderDashboard(H){
 const {main,data,node,add,button,primary,title,section,page,history,article,checkin}=H,now=M.dateKey();
 const stats=M.cycleStats(data),cycle=M.cycle(data,now),pill=M.packDay(data,now);
 const records=Object.keys(data.pills).sort().reverse(), days=Array.from({length:14},(_,i)=>M.shift(now,i-13));
 const counts=M.symptoms.map(s=>[s,days.filter(d=>data.entries[d]?.symptoms?.includes(s)).length]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]);
 const pref=M.profilePreferences(data), preferred=suggestedGuideIds(M.memoryGuidePrefs(data)).map(id=>guide(id)||knowledgeGuide(id)).find(Boolean);
 const idea=M.insight(data,now), g=preferred||guide(idea.id), reason=preferred?'Based on the topics you chose.':idea.reason, mode=data.settings.mode;
 const pillText=pill?(pill.scheduled?({taken:'Taken',skipped:'Skipped'}[data.pills[now]]||'Not logged'):'No pill scheduled'):'No pack for today';
 const widgets=node('div',null,'insight-bento');
 function widget(k,v,p,a,style){const b=button('',a,'bento-tile '+style);
  b.setAttribute('aria-label',k+': '+v.replace(/[.!?]+$/,'')+'. '+p.replace(/[.!?]+$/,'')+'.');
  add(b,node('span',k,'bento-label'),floralIcon(style==='pills'?'pill':style,'bento-glyph'),node('strong',v),node('span',p,'bento-detail'),floralIcon('next','bento-arrow'));
  for(const icon of b.querySelectorAll('.bento-glyph,.bento-arrow'))icon.setAttribute('aria-hidden','true');
  return b;
 }
 const cycleTile=widget('Cycle',cycle&&mode!=='pill'?'Day '+cycle.day:stats.length?stats.length+' days logged':'No dates yet',mode==='pill'?'Natural cycle history only.':cycle?'From the start date you recorded.':'Open your calendar and past dates.',history,'cycle');
 const pillTile=widget('Pills',pill?'Pack day '+pill.day:pillText,pill?pillText:records.length?'View prior doses.':'Set up a pack or see your history.',()=>page('Pills'),'pills');
 const patterns=widget('Patterns',counts.length?counts[0][0]:'Your patterns',counts.length?counts[0][1]+' recorded '+(counts[0][1]===1?'day':'days')+' in the last two weeks.':'See what you’ve logged over 14 days.',()=>page('Patterns'),'patterns');
 const personal=widget('For you',g.title,reason+' Educational · Not clinical advice.',()=>article(g.id,reason),'personal');
 const byGoal={cycle:cycleTile,pills:pillTile,mood:patterns,desire:patterns,hormones:personal};
 widgets.append(...new Set([...(pref.focus||[]).map(k=>byGoal[k]).filter(Boolean),...(mode==='pill'?[pillTile,cycleTile]:[cycleTile,pillTile]),patterns,personal]));
 const thisPeriod=M.periodOn(data,now),natural=cycle&&mode!=='pill';
 const periodLabel=natural?(thisPeriod?.kind==='period'?'Period · Day ':'Cycle day ')+cycle.day:'Your recorded cycle';
 const measures=node('dl',null,'loom-cycle-stats');
 for(const [name,value] of [
  ['Previous cycle',stats.last===null?'Not enough dates':stats.last+' days'],
  ['Last logged period',stats.length===null?'No dates yet':stats.length+' days'],
  ['Recorded cycle range',stats.range?stats.range[0]+'–'+stats.range[1]+' days':'Not enough dates']
 ])measures.append(add(node('div'),node('dt',name),node('dd',value)));
 const record=section('CYCLE SUMMARY',periodLabel,node('p',natural?'Started '+M.pretty(cycle.start)+'. Based on your recorded dates.':'Add past dates to build your cycle summary. Loom does not predict your next period.','muted'),measures,button('View cycle history',history));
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
 const foot=section('WHEN YOU FEEL LIKE IT','A moment with Loom',node('p','Log one thing or a few. Loom will ask one question at a time.','muted'),primary('Check in with Loom',()=>checkin(now)));
 foot.classList.add('bento-foot');
 const calendar=mountInsightCalendar(H);
 const jump=button('Open calendar',()=>{calendar.scrollIntoView({block:'start',behavior:motionAllowed()?'smooth':'instant'});calendar.querySelector('h2').focus({preventScroll:true})},'quiet calendar-jump');
 main.append(title('BASED ON YOUR LOGS','Insights','Explore the dates, pills, and patterns you’ve recorded.'),jump,widgets,record,patternsPanel,calendar,foot);
}
