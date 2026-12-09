import {floralIcon} from './floral-icons.js';
import {animate,openMotion,viewMotion} from './motion.js';
import * as M from './model.js';
import {read,transact,erase} from './storage.js';
import {guides,topics,guide} from './guides.js';
import {mountMascot} from './mascot.js';
import {connectSticker} from './sticker.js';
import {launchCheckin} from './checkin.js';
import {renderDashboard} from './dashboard.js';
import {secondary} from './secondary.js';
const main=document.querySelector('#main'), sheet=document.querySelector('#sheet'), tabs=document.querySelector('#tabs'), live=document.querySelector('#live');
let disposeSticker=()=>{}, disposeMascot=()=>{};
const today=M.dateKey, $=id=>document.getElementById(id);
let data, route='Today', selected=today(), query='', category='', bookmarksOnly=false, journalFilter='All', modalReturn=null, pillsDay=today(), toastTimer, insightExplanation='';
const node=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined&&txt!==null)e.textContent=txt;if(cls)e.className=cls;return e};
const add=(e,...kids)=>{e.append(...kids.filter(Boolean));return e};
const button=(txt,fn,cls='quiet')=>{const e=node('button',txt,cls);e.type='button';e.addEventListener('click',fn);return e};
const label=(t,c)=>add(node('label',null,'field'),node('span',t),c);
const field=(type,name,value='',attrs={})=>Object.assign(node('input'),{type,name,value},attrs);
const primary=(txt,fn)=>button(txt,fn,'primary');
const title=(k,t,p)=>add(node('div',null,'title'),node('p',k,'eyebrow'),node('h1',t),p&&node('p',p,'muted'));
const state=s=>s==='taken'?'Taken':s==='skipped'?'Skipped':'Not recorded';
const onNative=()=>Boolean(window.LoomAndroid);
function toast(msg){live.textContent=msg;live.classList.add('shown');clearTimeout(toastTimer);toastTimer=setTimeout(()=>live.classList.remove('shown'),3200)}
async function save(fn,msg,opts={}){try{data=await transact(fn);if(opts.close&&sheet.open)sheet.close();if(opts.render!==false)render();if(msg)toast(msg);return true}catch(e){const err=sheet.open&&sheet.querySelector('.error');if(err)err.textContent=e.message;else toast(e.message);return false}}
function openSheet(k,t,...content){
 const alreadyOpen=sheet.open;
 if(!alreadyOpen)modalReturn=document.activeElement;else sheet.dispatchEvent(new Event('loom:switch-sheet'));
 const x=button('',()=>sheet.close(),'quiet close');
 add(x,floralIcon('close'));x.setAttribute('aria-label','Close');
 sheet.replaceChildren(add(node('header',null,'sheet-head'),add(node('div'),node('p',k,'eyebrow'),Object.assign(node('h2',t),{id:'sheet-title'})),x),...content);
 if(!alreadyOpen)sheet.showModal();sheet.scrollTop=0;openMotion(sheet,alreadyOpen);
}
sheet.addEventListener('close',()=>{if(modalReturn?.isConnected)modalReturn.focus()});
function formSheet(k,t,build){const f=node('form'),err=node('p','','error');err.setAttribute('role','alert');openSheet(k,t,f);build(f,err)}
function submit(f,text,run,err){const b=node('button',text,'primary');b.type='submit';f.append(err,b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;err.textContent='';try{await run(new FormData(f))}catch(ex){err.textContent=ex.message}finally{b.disabled=false}}}
const tabNames=['Today','Insights','Guides','Journal'];
const tabFor=r=>['Pills','Patterns'].includes(r)?'Insights':r;
function page(next,noFocus=false){const prior=route;route=next;if(sheet.open)sheet.close();render();window.scrollTo(0,0);if(!noFocus)main.focus({preventScroll:true});
 if(prior!==next){const delta=tabNames.indexOf(tabFor(next))-tabNames.indexOf(tabFor(prior));viewMotion(main,(document.documentElement.dir==='rtl'?-1:1)*(Math.sign(delta)||1));const mark=tabs.querySelector('[aria-current=page] svg');if(mark)animate(mark,[{transform:'translateY(2px) scale(.82)'},{transform:'translateY(-2px) scale(1.07)',offset:.66},{transform:'translateY(0) scale(1)'}],235)}
}
function section(k,t,...rest){return add(node('section',null,'panel'),node('p',k,'eyebrow'),node('h2',t),...rest)}
function tile(k,t,desc,foot,act,style){const b=button('',act,'tile '+style);return add(b,node('span',k,'eyebrow'),node('strong',t),node('span',desc,'detail'),foot&&node('span',foot,'tile-foot'))}
function renderNav(){
 if(!tabs.childElementCount){
  const rail=node('span',null,'tab-track');rail.setAttribute('aria-hidden','true');tabs.append(rail);
  for(const name of tabNames){const b=button('',()=>{if(name!==route)page(name)},'tab');b.setAttribute('aria-label',name);b.dataset.tab=name;add(b,floralIcon(name.toLowerCase(),'tab-glyph'),node('span',name));tabs.append(b)}
 }
 const current=tabFor(route), ix=tabNames.indexOf(current);
 tabs.style.setProperty('--tab-step',String((document.documentElement.dir==='rtl'?-1:1)*Math.max(0,ix)));
 tabs.querySelector('.tab-track').hidden=ix<0;
 for(const b of tabs.querySelectorAll('.tab'))b.setAttribute('aria-current',b.dataset.tab===current?'page':'false');
}
function showToday(){const now=today(), log=data.entries[now], d=M.cycle(data,selected), pack=M.packDay(data,selected), p=M.periodOn(data,selected), pill=data.settings.mode==='pill', why=M.insight(data,selected), g=guide(why.id);
 const dayStrip=node('div',null,'week');dayStrip.setAttribute('aria-label','Week · choose a date');for(const date of M.week(selected)){const mark=M.periodOn(data,date),b=button('',()=>{selected=date;render();main.querySelector('[aria-pressed=true]')?.focus()},'day'+(mark?' recorded':'')+(date===now?' current':''));b.setAttribute('aria-pressed',String(date===selected));b.setAttribute('aria-label',M.pretty(date,{weekday:'long',month:'long',day:'numeric'})+(date===now?', today':'')+(mark?', '+(mark.kind==='period'?'period logged':'bleeding logged'):''));add(b,node('span',M.pretty(date,{weekday:'short'})),node('b',String(Number(date.slice(-2)))),node('i',''));dayStrip.append(b)}
 const hero=title(M.pretty(now,{weekday:'long',month:'long',day:'numeric'}),'Hello, you.',null);hero.classList.add('greeting');
 const activeCycle=M.cycle(data,now),activePack=M.packDay(data,now),activePeriod=M.periodOn(data,now);
 const dayText=pill?(activePack?'Pack day '+activePack.day:null):(activeCycle?(activePeriod?.kind==='period'?'Period day ':'Cycle day ')+activeCycle.day:null);
 if(dayText){const tag=add(node('span',null,'greeting-cycle'),floralIcon(pill?'pill':'cycle'),node('span',dayText));
  const line=node('div',null,'greeting-line'),h=hero.querySelector('h1');h.replaceWith(line);add(line,h,tag);
 }
 if(data.settings.demo)hero.append(node('p','Sample records · turn off demo in Settings','demo'));
 const status=pill?(pack?'Pack day '+pack.day:'No pack yet'):(d?(p&&p.kind==='period'?'Period · Day ':'Cycle day ')+d.day:'No period logged');
 const detail=pill?(pack?pack.p.name+' · '+(pack.scheduled?state(data.pills[selected]):'No pill scheduled'):'Add your confirmed schedule.'):(d?'Started '+M.pretty(d.start):'Start with a date you know.');
 const cards=add(node('section',null,'tiles'),tile(pill?'PILL STATUS':'YOUR CYCLE',status,detail,pill?'View insights ↗':'Dates & history ↗',()=>pill?page('Insights'):history(),'rose'),tile('DAILY INSIGHT',g.title,g.short,'Read guide ↗',()=>{insightExplanation=why.reason;article(g.id)},'sage'));
 const controls=add(node('div',null,'shortcuts'),button('Insights',()=>page('Insights')),button('Guides',()=>page('Guides')),button('Messages',()=>page('Messages')));
 const garden=node('section',null,'garden'),mood=log?.mood||'',form=M.forms[mood]||'Peony';
 const speech=mood?({Happy:'I’m feeling bright with you.',Steady:'I’m taking a slow breath with you.',Tender:'I’m here for a gentle moment.', 'Low energy':'I’m keeping it quiet with you.'}[mood])+' Want to check in again?':M.cycle(data,now)&&!pill?'Day '+M.cycle(data,now).day+' in your record. I’m feeling mellow. How about you?':'I’m glad you’re here. How are you feeling today?';
 garden.dataset.form=form;
 const b=button(speech,()=>checkin(now),'speech');b.setAttribute('aria-label','Check in with Loom. '+speech);
 const stage=button('',()=>checkin(now),'bloom-stage');stage.setAttribute('aria-label','Check in with Loom');
 const canvas=Object.assign(node('canvas'),{width:480,height:480,hidden:true});canvas.setAttribute('aria-hidden','true');
 const art=Object.assign(node('img'),{src:'./assets/'+form.toLowerCase()+'.webp',alt:''});
 add(stage,canvas,art);
 add(garden,b,stage);
 const dateAction=add(node('div',null,'home-actions'),primary(selected>now?'Log today':p?'Edit recorded dates':pill?'Log bleeding':'Log period',()=>selected>now?periodEditor(null,now):periodEditor(p,selected)),button('Cycle history',history));
 const dock=button('',()=>checkin(now),'loom-dock');
 dock.hidden=true;dock.setAttribute('aria-label','Quick check-in with Loom');
 dock.append(Object.assign(node('img'),{src:art.src,alt:'',width:64,height:64}));
 const notebook=section('YOUR RECORDS','Today’s notebook',node('p',log?'Your check-in is saved in Journal.':'Your dates and check-ins stay on this device.','muted'),dateAction);
 notebook.classList.add('home-notebook');
 main.append(hero,dayStrip,cards,controls,garden,notebook,dock);
 disposeMascot=mountMascot(stage,()=>mood,()=>data.settings.reduced);
 disposeSticker=connectSticker({stage,dock,navigation:tabs,onReduce:()=>data.settings.reduced});
}
function periodEditor(p,date=today()){const now=today();formSheet('CALENDAR',p?'Edit recorded dates':'Log dates',(f,err)=>{
  f.append(node('p','Use the same start and end for a single day.','muted'));
  const start=field('date','start',p?.start||date,{max:now,required:true}),end=field('date','end',p?.end||date,{max:now,required:true});
  start.onchange=()=>{if(end.value<start.value)end.value=start.value};
  const type=node('select');type.name='kind';for(const [v,t] of [['period','Period'],['bleeding','Recorded bleeding (not a natural period)']]){const o=node('option',t);o.value=v;type.append(o)}type.value=p?.kind||(data.settings.mode==='pill'?'bleeding':'period');
  f.append(label('Start date',start),label('Last recorded day',end),label('Record as',type));
  submit(f,'Save dates',v=>save(x=>M.periodRecord(x,{id:p?.id||crypto.randomUUID(),start:v.get('start'),end:v.get('end'),kind:v.get('kind')},now),'Dates saved',{close:true}),err);
  if(p)f.append(button('Remove dates…',()=>confirmSheet('Remove these dates?', 'This removes only this date range. Check-ins and pill entries stay.',()=>save(x=>x.periods=x.periods.filter(s=>s.id!==p.id),'Dates removed',{close:true})),'danger'));
 })}
function checkin(date,topic){ launchCheckin(date,{sheet,node,button,primary,add,openSheet,save,field,label,render,getData:()=>data,confirmSheet,packEditor},topic); }
function history(){const s=M.cycleStats(data),summary=add(node('dl',null,'metrics'),node('dt','Last cycle length'),node('dd',s.last===null?'Not enough dates':s.last+' days'),node('dt','Last recorded period'),node('dd',s.length===null?'No dates':s.length+' days'),node('dt','Recorded cycle lengths'),node('dd',s.range?s.range[0]+'–'+s.range[1]+' days':'Not enough dates'));
 const rows=node('div',null,'stack');for(const p of data.periods)rows.append(button(M.pretty(p.start)+' – '+M.pretty(p.end)+' · '+(p.kind==='period'?'Period':'Bleeding'),()=>periodEditor(p),'row-button'));
 openSheet('YOUR CALENDAR','Cycle history',node('p','Based on your saved dates. No medical labels or predictions.','muted'),summary,primary('Log earlier dates',()=>periodEditor(null,selected<=today()?selected:today())),button('Open month calendar',()=>page('Calendar')),rows)}
function pills(){const now=today(),day=pillsDay,pack=M.packDay(data,day),newest=data.packs[0],p=pack?.p||newest;
 main.append(button('‹ Insights',()=>page('Insights')),title('PILLS','Your pill record','Track the schedule you’ve confirmed from your own pack.'));
 const fields=add(node('div',null,'toolbar'),primary(p?'Add a new pack':'Set up a pack',()=>packEditor()),p&&button('Edit '+p.name,()=>packEditor(p)),button('Reminder',reminder));
 main.append(fields);
 if(p){const grid=node('div',null,'blister');for(let i=0;i<p.count+p.breakDays;i++){const k=M.shift(p.start,i),v=data.pills[k],b=button(String(i+1)+(v==='taken'?' ✓':v==='skipped'?' –':''),()=>{pillsDay=k;render();main.querySelector('.blister [aria-pressed=true]')?.focus()},'pill-slot '+(v||'')+(i>=p.count?' pause':''));b.setAttribute('aria-pressed',String(day===k));b.setAttribute('aria-label','Pack day '+(i+1)+', '+M.pretty(k)+', '+(i>=p.count?'no pill scheduled':state(v)));grid.append(b)}main.append(section('PACK OVERVIEW',p.name,grid,node('p','Filled = recorded. Dashed = no pill scheduled.','muted')))}
 const picker=field('date','pill-date',day);picker.onchange=()=>{if(M.validDate(picker.value)){pillsDay=picker.value;render();$('pill-date')?.focus()}};picker.id='pill-date';
 const actions=node('div',null,'toolbar');
 if(day<=now)actions.append(primary('Log with Loom',()=>checkin(day,'pill')));
 main.append(section('SELECTED DATE',M.pretty(day),label('Choose date',picker),node('p',pack?(pack.scheduled?state(data.pills[day]):'No pill is scheduled.'):'No pack covers this date.'),actions,button('Missed a pill? Open leaflet or pharmacist help',()=>missed(pack?.p||p))));
 const recent=Object.keys(data.pills).sort().reverse();main.append(section('RECORDED ONLY','Pill history',recent.length?add(node('div',null,'stack'),...recent.map(k=>button(M.pretty(k)+' · '+state(data.pills[k]),()=>{pillsDay=k;page('Pills')},'row-button'))):node('p','No pill entries yet.','muted')))
}
const https=v=>{try{return new URL(String(v)).protocol==='https:'}catch{return false}};
function sourceLink(t,url){const a=node('a',t,'quiet external');a.href=url;a.target='_blank';a.rel='noopener noreferrer';if(onNative())a.onclick=e=>{e.preventDefault();window.LoomAndroid.openSource(url)};return a}
function missed(p){openSheet('PILL SUPPORT','Check your specific pack',node('p','Loom can’t tell you what dose to take. Follow the official leaflet for the exact product on your pack or contact a pharmacist or prescriber.'),p?.leaflet&&sourceLink('Open the leaflet you saved ↗',p.leaflet),sourceLink('Search UK approved medicine leaflets ↗','https://www.medicines.org.uk/emc/'),node('p','If a leaflet is missing or unclear, use a pharmacist who can confirm your product.','muted'))}
function packEditor(p){formSheet('PILL SCHEDULE',p?'Edit your pack':'Set up your pack',(f,err)=>{
 const name=field('text','name',p?.name||'',{required:true,maxLength:70}), start=field('date','start',p?.start||today(),{required:true}), count=field('number','count',p?.count||'',{min:1,max:120,required:true}), breaks=field('number','breakDays',p?.breakDays??0,{min:0,max:30,required:true});
 const leaflet=field('url','leaflet',p?.leaflet||''); const confirm=field('checkbox','confirm','yes',{required:true});
 f.append(node('p','Enter the schedule from your own pack or prescriber. Include placebo tablets in tablet days if you want to log them. Loom does not set doses.','muted'),label('Pack name',name),label('Pack start',start),label('Scheduled tablet days',count),label('Following days with no tablet',breaks),label('Official leaflet link (optional)',leaflet),label('I confirmed this schedule for my pack',confirm));
 submit(f,'Save pack',v=>{const url=String(v.get('leaflet')).trim();if(url&&!https(url))throw Error('Use an https link to the official leaflet.');return save(x=>{M.packRecord(x,{id:p?.id||crypto.randomUUID(),name:String(v.get('name')),start:v.get('start'),count:Number(v.get('count')),breakDays:Number(v.get('breakDays')),leaflet:url},today());x.settings.mode='pill';pillsDay=x.packs.some(y=>y.start<=today()&&M.delta(today(),y.start)<y.count+y.breakDays)?today():String(v.get('start'))},'Pack saved',{close:true})},err);
 })}
function reminder(){
 const permission=onNative()?window.LoomAndroid.permission():'web';
 formSheet('REMINDERS','A discreet reminder',(f,err)=>{
  if(permission==='web') {f.append(node('p','This web build does not schedule background reminders. Use the Android app or your phone’s clock.', 'muted'));return}
  f.append(node('p','Android receives a private “Loom reminder” notification. It may arrive later than the selected time if the system delays it.','muted'));
  const time=field('time','time',data.settings.reminder||'21:00',{required:true});
  f.append(label('Daily local time',time));
  submit(f,'Enable reminder',async v=>{const ts=String(v.get('time'));const result=window.LoomAndroid.schedule(ts);if(result==='permission'){toast('Allow notifications, then save the reminder.');return}if(result!=='ok')throw Error('Android could not schedule the reminder.');await save(x=>x.settings.reminder=ts,'Reminder enabled',{close:true})},err);
  if(data.settings.reminder)f.append(button('Cancel reminder',()=>{window.LoomAndroid.cancel();save(x=>x.settings.reminder=null,'Reminder cancelled',{close:true})}));
 })
}
function confirmSheet(t,copy,action){openSheet('PLEASE CONFIRM',t,node('p',copy),add(node('div',null,'toolbar'),button('Cancel',()=>sheet.close()),button('Confirm',action,'danger')))}
function settings(){openSheet('ON THIS DEVICE','Your settings',
 node('p','Loom stores records in this browser or Android app. They don’t sync. Clearing browser or app data removes your copy. Export first if you want to keep it.','muted'),
 add(node('div',null,'stack'),
 button('Tracking: '+(data.settings.mode==='pill'?'Pills':'Cycle'),()=>tracking()),
 button(data.settings.reduced?'Use normal motion':'Reduce motion',async()=>{if(await save(x=>x.settings.reduced=!x.settings.reduced,'Motion setting saved'))settings()}),
 button(data.settings.rtl?'Use English layout':'Try right-to-left layout',async()=>{if(await save(x=>x.settings.rtl=!x.settings.rtl,'Layout saved'))settings()}),
 button('Personalize guide topics',goals),button('Messages',()=>page('Messages')),button('Partner',()=>page('Partner')),button('Reminders',reminder),
 button('Export my data (JSON)',()=>exportData(JSON.stringify(data,null,2),'loom-journal.json','application/json')),
 button(data.settings.demo?'Remove sample records':'Load a sample journal',sample),
 button('Delete all local data…',()=>confirmSheet('Delete all Loom records?','This cannot be undone on this device. Export your data first if you want a copy.',async()=>{try{if(onNative())window.LoomAndroid.cancel();data=await erase();selected=today();route='Today';sheet.close();render();toast('Local data deleted')}catch(e){toast(e.message)}}),'danger')),
 node('p','RTL layout preview only; Dhivehi translation requires native-speaker review.','muted'))}
function tracking(){openSheet('TRACKING MODE','How would you like to track?',node('p','Switching changes Today’s display. It does not erase your history.'),add(node('div',null,'toolbar'),primary('Cycle',()=>save(x=>x.settings.mode='cycle','Cycle tracking on',{close:true})),primary('Pills',()=>save(x=>x.settings.mode='pill','Pill tracking on',{close:true}))))}
function goals(){formSheet('OPTIONAL','What would you like to read about?',(f,err)=>{const c=node('div',null,'chips');for(const g of topics){const i=field('checkbox','topic',g);i.checked=data.goals.includes(g);c.append(add(node('label',null,'choice'),i,node('span',g)))}f.append(node('p','This only changes the order of your guide collections.','muted'),c);submit(f,'Save topics',v=>save(x=>x.goals=v.getAll('topic'),'Topics saved',{close:true}),err)})}
function exportData(body,name,mime){if(onNative()){if(window.LoomAndroid.saveExport(body,name,mime)!=='ok')toast('Couldn’t open save picker.');return}const u=URL.createObjectURL(new Blob([body],{type:mime})),a=node('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30_000)}
function sample(){const liveData=data.periods.length||Object.keys(data.entries).length||data.packs.length||Object.keys(data.pills).length;
 if(data.settings.demo){confirmSheet('Remove the sample journal?','This clears demo-mode entries, including any changes you made in demo mode.',async()=>{try{if(onNative())window.LoomAndroid.cancel();data=await erase();page('Today');toast('Sample records removed')}catch(e){toast(e.message)}});return}
 if(liveData){toast('Demo is available only in an empty journal.');return}
 confirmSheet('Try with sample records?','This starts a clearly labelled sample journal. Remove the sample before entering real records.',()=>save(x=>{const n=today();x.settings.demo=true;x.periods=[{id:'sample',start:M.shift(n,-3),end:n,kind:'period'}];x.entries[n]={mood:'Happy',energy:'Medium',flow:'Light',symptoms:['Cramps'],notes:'Sample entry'}},'Sample records loaded',{close:true}))
}
function article(id,reason){if(reason)insightExplanation=reason;const g=guide(id);if(!g)return;
 const saved=data.bookmarks.includes(id), bookmark=button(saved?'Remove bookmark':'Bookmark guide',async()=>{if(await save(x=>{x.bookmarks=x.bookmarks.includes(id)?x.bookmarks.filter(y=>y!==id):[...x.bookmarks,id]},saved?'Bookmark removed':'Guide bookmarked',{render:false})){insightExplanation='';article(id);sheet.querySelector('.close').focus()}});
 openSheet(g.topic.toUpperCase(),g.title,node('p',g.short,'lead'),insightExplanation&&node('p','Why this appeared: '+insightExplanation,'callout'),...g.body.map(p=>node('p',p)),node('p',g.status+' · Source checked '+g.sourceChecked,'muted'),add(node('div',null,'toolbar'),sourceLink('Read the NHS source ↗',g.source),bookmark));
 insightExplanation='';
}
function insights(){
 const header=title('THE READING ROOM','Form your own picture.','Short guides for the things you want to understand.');
 const srch=field('search','search',query,{placeholder:'Search guides',id:'guide-search'});const groups=node('div',null,'chips');
 const shelves=node('div',null,'shelves');
 const draw=()=>{
 const q=query.toLowerCase().trim(), order=[...new Set([...data.goals,...topics])];shelves.replaceChildren();
 for(const t of order){if(category&&t!==category)continue;const gs=guides.filter(g=>g.topic===t&&(!bookmarksOnly||data.bookmarks.includes(g.id))&&[g.title,g.topic,g.short,...g.body].join(' ').toLowerCase().includes(q));if(!gs.length)continue;
 const grid=node('div',null,'guide-grid');
 for(const g of gs){const b=button('',()=>article(g.id),'guide-card');add(b,node('span',g.art,'guide-art'),node('strong',g.title),node('span',g.short,'detail'),data.bookmarks.includes(g.id)&&node('span','Bookmarked','tag'));b.firstChild.setAttribute('aria-hidden','true');grid.append(b)}
 shelves.append(add(node('section',null,'shelf'),node('h2',t),grid))}
 if(!shelves.childElementCount)shelves.append(node('p',bookmarksOnly?'No matching bookmarks.':'No guides match that search.','empty'))
 };
 const drawFilters=()=>{groups.replaceChildren();for(const t of ['',...topics]){const b=button(t||'All topics',()=>{category=t;drawFilters();draw();groups.querySelector('[aria-pressed=true]')?.focus()},'chip');b.setAttribute('aria-pressed',String(t===category));groups.append(b)}};
 drawFilters();srch.oninput=()=>{query=srch.value;draw()};
 const mark=button(bookmarksOnly?'Show all guides':'Saved guides',()=>{bookmarksOnly=!bookmarksOnly;mark.textContent=bookmarksOnly?'Show all guides':'Saved guides';mark.setAttribute('aria-pressed',String(bookmarksOnly));draw()});mark.setAttribute('aria-pressed',String(bookmarksOnly));
 main.append(header,add(node('div',null,'search-bar'),label('Search guides',srch),mark),groups,shelves);draw();
}
function journal(){
 main.append(title('YOUR ENTRIES','The journal','Dates, patterns and notes you chose to keep.'));
 const filters=node('div',null,'chips');for(const t of ['All','Check-ins','Periods','Pills']){const b=button(t,()=>{journalFilter=t;render();main.querySelector('[aria-pressed=true]')?.focus()},'chip');b.setAttribute('aria-pressed',String(journalFilter===t));filters.append(b)}
 main.append(add(node('div',null,'toolbar'),primary('Check in today',()=>checkin(today())),button('Month calendar',()=>page('Calendar')),button('Cycle summary',history),button('Symptom patterns',()=>page('Patterns')),button('Settings',settings)),filters);
 const cards=[];
 if(['All','Check-ins'].includes(journalFilter))for(const [day,row] of Object.entries(data.entries)){cards.push([day,add(node('section',null,'journal-entry'),node('p',M.pretty(day),'eyebrow'),node('h2',row.mood||'Check-in'),node('p',[row.energy&&row.energy+' energy',row.flow&&row.flow+' flow',...(row.symptoms||[])].filter(Boolean).join(' · '),'muted'),row.notes&&node('p',row.notes),button('Edit check-in',()=>checkin(day)))])}
 if(['All','Periods'].includes(journalFilter))for(const p of data.periods){cards.push([p.start,add(node('section',null,'journal-entry'),node('p',M.pretty(p.start)+' – '+M.pretty(p.end),'eyebrow'),node('h2',p.kind==='period'?'Period':'Recorded bleeding'),button('Edit dates',()=>periodEditor(p)))])}
 if(['All','Pills'].includes(journalFilter))for(const [day,value] of Object.entries(data.pills)){cards.push([day,add(node('section',null,'journal-entry'),node('p',M.pretty(day),'eyebrow'),node('h2','Pill · '+state(value)),button('Correct entry',()=>{pillsDay=day;page('Pills')}))])}
 main.append(cards.length?add(node('div',null,'journal-grid'),...cards.sort((x,y)=>y[0].localeCompare(x[0])).map(c=>c[1])):node('p','Nothing recorded here yet.','empty'));
}
function render(){if(!data)return;disposeSticker();disposeMascot();disposeSticker=disposeMascot=()=>{};document.documentElement.dir=data.settings.rtl?'rtl':'ltr';document.documentElement.dataset.reduced=String(data.settings.reduced);renderNav();main.replaceChildren();main.dataset.page=route;const sec={data,main,selected,setDate:s=>selected=s,selectedToday:today,render,page,node,add,button,primary,section,title,checkin,periodEditor,article,history,openSheet,save,toast,sourceLink,exportData,goals};
 ({Today:showToday,Pills:pills,Insights:()=>renderDashboard(sec),Guides:insights,Journal:journal}[route]||(()=>secondary(route,sec)))()}

if(!onNative()&&'serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='127.0.0.1'||location.hostname==='localhost'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
read().then(x=>{data=x;render()}).catch(e=>{main.replaceChildren(title('LOCAL STORAGE','Couldn’t open Loom.',e.message));main.append(node('p','Your records were not replaced. Try again with storage enabled.','muted'))});
window.addEventListener('pageshow',e=>{if(e.persisted)read().then(x=>{data=x;render()}).catch(()=>{})});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!sheet.open)read().then(x=>{if(data&&JSON.stringify(x)!==JSON.stringify(data)){data=x;render()}}).catch(()=>{})});
