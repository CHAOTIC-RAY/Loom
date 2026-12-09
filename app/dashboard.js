import {floralIcon} from './floral-icons.js';
import * as M from './model.js';
import {guide} from './guides.js';
import {motionAllowed} from './motion.js';
import {mountInsightCalendar} from './insight-calendar.js';

export function renderDashboard(H){
 const {main,data,node,add,button,primary,title,section,page,history,article,checkin}=H,now=M.dateKey();
 const stats=M.cycleStats(data),cycle=M.cycle(data,now),pill=M.packDay(data,now);
 const records=Object.keys(data.pills).sort().reverse(), days=Array.from({length:14},(_,i)=>M.shift(now,i-13));
 const counts=M.symptoms.map(s=>[s,days.filter(d=>data.entries[d]?.symptoms?.includes(s)).length]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]);
 const idea=M.insight(data,now), g=guide(idea.id), mode=data.settings.mode;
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
 const personal=widget('For you',g.title,idea.reason+' Educational · Not clinical advice.',()=>article(g.id,idea.reason),'personal');
 widgets.append(...(mode==='pill'?[pillTile,cycleTile]:[cycleTile,pillTile]),patterns,personal);
 const foot=section('WHEN YOU FEEL LIKE IT','A moment with Loom',node('p','Log one thing or a few. Loom will ask one question at a time.','muted'),primary('Check in with Loom',()=>checkin(now)));
 foot.classList.add('bento-foot');
 const calendar=mountInsightCalendar(H);
 const jump=button('Open calendar',()=>{calendar.scrollIntoView({block:'start',behavior:motionAllowed()?'smooth':'instant'});calendar.querySelector('h2').focus({preventScroll:true})},'quiet calendar-jump');
 main.append(title('BASED ON YOUR LOGS','Insights','Your cycle, pill history and patterns, all in one place.'),jump,widgets,calendar,foot);
}
