import {cycleDateKind} from './ovulation-estimate.js';
import {dateKey,validDate,shift,week,periodOn,packDay,delta,normalizeMemory,normalizeProfile,symptoms,moods,desireLevels,dose,periodRecord} from './model.js';

const categories=Object.freeze({
 period:['Period dates','Saved period log'],pill:['Pill status','Saved pill log'],
 mood:['Mood','Saved check-in'],energy:['Energy','Saved check-in'],desire:['Sexual desire','Saved check-in'],
 symptoms:['Symptoms','Saved check-in'],flow:['Flow','Saved check-in'],journal:['Journal note','Saved journal'],
 preferences:['Preferences','Loom settings'],memory:['Loom memory','Loom memory']
});
const fields=['mood','energy','desire','symptoms','flow'];
const examples=['What are my saved preferences?','When was my last period?','Did I log my pill yesterday?','What did I log today?'];
const dateExamples=['What was my mood today?','What symptoms did I log yesterday?','Show my pill history for the last 7 days'];
const labels={cycle:'Periods and cycle',pills:'Pill routines',mood:'Mood and energy',desire:'Sexual desire',hormones:'Learning about hormones'};
const contexts={pcos:'Clinician-diagnosed PCOS selected','hormonal-bc':'Hormonal contraception selected','hormone-meds':'Hormone medicine selected','clinician-care':'Care for another hormone-related condition selected'};
const clean=q=>String(q??'').slice(0,350).trim().toLowerCase().replaceAll('’',"'").replaceAll('–','-');
const item=(key,text,date=null,label=categories[key][0])=>({label,text,date,source:categories[key][1]});
const response=(message,items=[],suggestions=[])=>({message,items,suggestions});
const domainTests=[
 ['period',/\b(period|periods|cycle|menstruat\w*|bleeding)\b/u],
 ['pill',/\b(pill|pills|dose|doses|tablet|tablets|pack|packs)\b/u],
 ['mood',/\b(mood|moods|feel|feeling|felt|emotions?)\b/u],
 ['energy',/\b(energy|energy level)\b/u],
 ['desire',/\b(desire|sex drive|libido|interest in sex)\b/u],
 ['symptoms',/\b(symptoms?)\b/u],
 ['flow',/\b(flow)\b/u],
 ['journal',/\b(journal|diary|note|notes|write|wrote)\b/u],
 ['preferences',/\b(preferences?|settings|setup|interests|goals|tracking mode|tracking preferences?|focus on)\b/u],
 ['memory',/\b(memory|remember|my name|what do you know about me)\b/u]
];
export function isPersonalAsk(question){
 const q=clean(question);
 return /\b(my|mine|me|i have|i am|i'm|i logged|i wrote|i took|i skipped|i missed|i feel|i felt|did i|am i)\b/u.test(q)
  ||/\b(saved|private)\s+(entries|logs?|journal|notes?|records?|preferences?|memory)\b/u.test(q)
  ||/\b\d{4}-\d{2}-\d{2}\b/u.test(q)||/[\w.+-]+@[\w.-]+\.[a-z]{2,}/iu.test(q);
}
function timeScope(q,now){
 const isos=[...q.matchAll(/\b\d{4}-\d{1,2}-\d{1,2}\b/gu)].map(a=>a[0]);
 if(isos.some(d=>!validDate(d)))return {problem:'Use a valid date in YYYY-MM-DD format.'};
 if(isos.length>2||(/\b(today|yesterday|tomorrow)\b/u.test(q)&&isos.length))return {problem:'Ask about one date or one date range at a time.'};
 if(isos.length){
  if(isos.length===2&&!/\b(to|through|until|between)\b/u.test(q))return {problem:'For a date range, use “YYYY-MM-DD to YYYY-MM-DD”.'};
  const start=isos[0],end=isos.at(-1);
  if(start>end||end>now)return {problem:'Use dates in order, from today or earlier.'};
  if(delta(end,start)>89)return {problem:'Choose a date range of 90 days or fewer.'};
  return start===end?{single:start}:{start,end};
 }
 if(/\d[./]\d|\b\d{1,2}-\d{1,2}\b|\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\s+\d|\b\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/u.test(q))return {problem:'Please use YYYY-MM-DD so I use the exact date you mean.'};
 if(/\b(tomorrow|next (week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/u.test(q))return {problem:'I can look up saved records, not future dates.'};
 if(/\btoday\b/u.test(q))return /\byesterday\b/u.test(q)?{problem:'Ask about one date or date range at a time.'}:{single:now};
 if(/\byesterday\b/u.test(q))return {single:shift(now,-1)};
 const n=Number(q.match(/\b(?:last|past)\s+(\d+)\s+days?\b/u)?.[1]);
 if(Number.isFinite(n))return n>0&&n<=90?{start:shift(now,1-n),end:now}:{problem:'Choose between 1 and 90 days.'};
 if(/\blast week\b/u.test(q))return {start:shift(week(now)[0],-7),end:shift(week(now)[0],-1)};
 if(/\bthis week\b/u.test(q))return {start:week(now)[0],end:now};
 if(/\b(?:last|this)\s+(?:month|year|spring|summer|autumn|fall|winter)\b|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d+ days? ago|the other day|last night|this morning)\b/u.test(q))return {problem:'Use today, yesterday or a date in YYYY-MM-DD format.'};
 if(/\b(last|latest|most recent|recent|history)\b/u.test(q))return {recent:true,last:/\b(last|latest|most recent)\b/u.test(q)};
 return {};
}
function periodValue(p){
 const type=p.kind==='period'?'Period':'Bleeding, not logged as a period';
 const duration=p.ongoing?' (marked ongoing)':(' ('+(delta(p.end,p.start)+1)+' days recorded)');
 return type+': '+p.start+(p.end!==p.start?' through '+p.end:'')+duration+'.';
}
function recorded(data,key,d,single,q){
 if(key==='period'){
  const p=periodOn(data,d);
  return p?item(key,periodValue(p),p.start):single?item(key,'No bleeding date is logged for this day.',d):null;
 }
 if(key==='pill'){
  const v=data.pills[d];
  if(v==='taken'||v==='skipped')return item(key,'Marked '+v+'.',d);
  if(!single)return null;
  const p=packDay(data,d);
  return item(key,p&&!p.scheduled?'No pill scheduled in your saved pack.':p?'No pill status logged.':'No pill status logged; no saved pack covers this date.',d);
 }
 const v=(key==='flow'?periodOn(data,d)?.flow:null)??data.entries[d]?.[key==='journal'?'notes':key];
 if(key==='symptoms'){
  const names=symptoms.filter(x=>new RegExp('\\b'+x.toLowerCase()+'\\b','u').test(q));
  if(!Array.isArray(v)||!v.length)return single?item(key,'No symptoms logged.',d):null;
  if(names.length===1){const name=names[0];return v.includes(name)?item(key,name+' was logged.',d):single?item(key,name+' was not recorded in that check-in.',d):null;}
  return item(key,v.join(', ')+'.',d);
 }
 if(typeof v==='string'&&v.trim())return item(key,v,d);
 return single?item(key,'No '+categories[key][0].toLowerCase()+' logged.',d):null;
}
function preferenceRows(data,key,q){
 const rows=[],p=normalizeProfile(data.settings.profile),memory=normalizeMemory(data.settings.memory);
 if(key==='memory'){
  if(/\b(notes?|remember|memory)\b/u.test(q)&&!/\bname\b/u.test(q)&&/\b(notes?|wrote|writ\w*)\b/u.test(q))
   return [item(key,memory.notes||'No memory note saved.',null,'Saved memory note')];
  if(memory.name)rows.push(item(key,memory.name,null,'Name saved for Loom'));
  if(memory.topics.length)rows.push(item(key,memory.topics.map(t=>labels[t]).join(', '),null,'Memory topics'));
  return rows.length?rows:[item(key,'No name or topics saved. To look up a memory note, ask “What is my saved memory note?”')];
 }
 if(/\b(context|setup answers?|pcos|hormonal contraception)\b/u.test(q)){
  if(p.context.length)rows.push(item(key,p.context.map(t=>contexts[t]).join('; '),null,'Things you selected in setup'));
  else rows.push(item(key,'No health context selected in setup. That does not establish whether anything applies.',null,'Things you selected in setup'));
  return rows;
 }
 if(p.goals.length)rows.push(item(key,p.goals.map(t=>labels[t]).join(', '),null,'Setup interests'));
 if(data.goals.length)rows.push(item(key,data.goals.join(', '),null,'Guide topics'));
 if(memory.topics.length)rows.push(item('memory',memory.topics.map(t=>labels[t]).join(', '),null,'Memory topics'));
 rows.push(item(key,data.settings.mode==='pill'?'Pills':'Cycle',null,'Tracking view'));
 if(p.pillTracking!==null)rows.push(item(key,p.pillTracking?'Show pill tracking':'Not right now',null,'Pill preference selected in setup'));
 rows.push(item(key,data.settings.theme==='dark'?'Dark':data.settings.theme==='light'?'Light':'Use device setting',null,'Appearance'));
 return rows;
}
export function answerLocalQuestion(question,data,{now=dateKey(),revealed=false}={}){
 if(data?.settings?.discreet&&!revealed)return {...response('Discreet Home is on. Choose Show records for this session to read your saved information here.'),locked:true};
 if(!data||!validDate(now))return response('No journal is available right now.');
 const q=clean(question);
 if(!q)return response('What would you like to look up?',[],examples);
 if(/\b(should i|what (?:medicine|medication|dose)|diagnos\w*|predict\w*|pregnan\w*|ovulat\w*|fertil\w*|why (?:am|did|is|was)|what causes|dosage|side effects?|double (?:my|up)|make up a dose|when (?:is|will) my next)\b/u.test(q)
    &&!/\b(?:saved|setup)\s+(?:diagnosis|answers|context)\b/u.test(q))
  return response('I can show what you recorded. I can’t give a diagnosis, make a prediction, or tell you what medicine to take. For general information, open Guides.',[],examples);
 const scope=timeScope(q,now);
 if(scope.problem)return response(scope.problem,[],dateExamples);
 let keys=domainTests.filter(([,pattern])=>pattern.test(q)).map(([key])=>key);
 if(!keys.includes('symptoms')&&symptoms.some(x=>new RegExp('\\b'+x.toLowerCase()+'\\b','u').test(q)))keys.push('symptoms');
 if(keys.includes('preferences')||keys.includes('memory')){
  const key=keys.includes('memory')?'memory':'preferences';
  if(scope.single||scope.start)return response('Settings and Loom memory only show what is currently saved, not past versions.',[],['What are my saved preferences?','What do you remember about me?']);
  return response('Currently saved on this device.',preferenceRows(data,key,q));
 }
 if(!keys.length&&/\b(logs?|logg\w*|record\w*|check.in|tracked|track)\b/u.test(q)&&scope.single)keys=['period','pill',...fields];
 if(!keys.length)return response('I’m not sure which saved information you mean. Pick a record type and, if relevant, a date.',[],examples);
 if(!scope.single&&!scope.start&&!scope.recent)
  return response('Which date should I check? You can also ask for your latest entry.',[],dateExamples);
 if(keys.includes('journal')&&keys.length>1&&!/\b(?:journal|diary|notes?|wrote)\b/u.test(q))keys=keys.filter(key=>key!=='journal');
 if(scope.single){
  if(keys.length>2){
   const matches=keys.map(key=>recorded(data,key,scope.single,false,q)).filter(Boolean);
   return response(matches.length?'Records for '+scope.single+'.':'No matching records for '+scope.single+'.',matches);
  }
  return response('Records for '+scope.single+'.',keys.map(key=>recorded(data,key,scope.single,true,q)));
 }
 const match=d=>validDate(d)&&d<=now&&(!scope.start||(d>=scope.start&&d<=scope.end));
 const items=[];
 for(const key of keys){
  const limit=scope.last?1:7;
  if(key==='period'){
   const rows=data.periods.filter(p=>p.start<=now&&(scope.start?p.start<=scope.end&&p.end>=scope.start:true)
    &&(!/\bperiods?\b/u.test(q)||p.kind==='period')).sort((a,b)=>b.start.localeCompare(a.start));
   if(/\bhow many\b/u.test(q)){items.push(item(key,rows.length+' matching records.'));continue;}
   items.push(...rows.slice(0,limit).map(p=>item(key,periodValue(p),p.start)));continue;
  }
  const dates=key==='pill'?Object.keys(data.pills):Object.keys(data.entries);
  if(key==='flow')for(const p of data.periods)if(p.flow)dates.push(scope.start&&p.start<scope.start&&p.end>=scope.start?scope.start:p.start);
  const available=[...new Set(dates)].filter(match).sort().reverse();
  const rows=[];
  let count=0;
  for(const date of available){
   const found=recorded(data,key,date,false,q);
   if(!found)continue;
   if(key==='pill'&&/\b(taken|take|took)\b/u.test(q)&&data.pills[date]!=='taken')continue;
   if(key==='pill'&&/\b(skipped?|missed)\b/u.test(q)&&data.pills[date]!=='skipped')continue;
   count++;
   if(rows.length<limit)rows.push(found);
   if(!/\bhow many\b/u.test(q)&&rows.length>=limit)break;
  }
  if(/\bhow many\b/u.test(q))items.push(item(key,count+' matching saved entries.'));
  else items.push(...rows);
 }
 const where=scope.start?scope.start+' through '+scope.end:'your saved history';
 if(!items.length)return response('No matching records in '+where+'.');
 const caption=/\bhow many\b/u.test(q)?'Count of saved entries':scope.last?'Latest matching entry per category':'Up to seven matching entries per category';
 return response(caption+' in '+where+'.',items.sort((a,b)=>(b.date||'').localeCompare(a.date||'')));
}

const logChoices={mood:moods,energy:['Low','Medium','High'],desire:desireLevels,pill:['taken','skipped']};
const commandTopic={mood:'mood',energy:'energy',desire:'desire',pill:'pill',period:'dates',journal:'journal'};
const entryKey=key=>key==='journal'?'notes':key;
const commandPattern=/^(?:please\s+)?(?:log|record|save|add)\s+(?:my\s+|a\s+|an\s+)?(mood|energy|sexual desire|sex drive|desire|pill|period|journal(?: note)?|note)\b/iu;

/** Parse only explicit writes. This does not mutate data, run a model, or use the network. */
export function previewLocalLog(command,data,{now=dateKey(),revealed=false}={}){
 const raw=String(command??'').trim().replace(/^(?:please\s+)?(?:log|record) that my (mood|energy) was ([a-z ]+?) (today|yesterday|\d{4}-\d\d-\d\d)[.!]?$/iu,(_,k,v,d)=>'Log '+k+' '+d+': '+v).replace(/^(?:please\s+)?(?:log|record) that i (took|skipped) (?:my|the) pill (today|yesterday|\d{4}-\d\d-\d\d)[.!]?$/iu,(_,v,d)=>'Log pill '+d+': '+(v.toLowerCase()==='took'?'taken':'skipped')).replace(/^(?:please\s+)?(?:log|record) (?:my )?(mood|energy) as ([a-z ]+?) (today|yesterday|\d{4}-\d\d-\d\d)[.!]?$/iu,(_,k,v,d)=>'Log '+k+' '+d+': '+v);
 const found=raw.match(commandPattern);
 if(raw.length>500)return {kind:'none'};
 if(!found){
  if(!/^(?:please\s+)?(?:log|record|save|add)\s+(?!(?:of|about)\b)/iu.test(raw))return {kind:'none'};
  if(data.settings.discreet&&!revealed)return {kind:'locked'};
  const q=clean(raw);
  return {kind:'guided',date:timeScope(q,now).single||now,topic:/\bsymptoms?\b/u.test(q)?'symptoms':/\bflow\b/u.test(q)?'flow':undefined,
   message:'Use the guided logger so you can choose exactly what to save.'};
 }
 if(data.settings.discreet&&!revealed)return {kind:'locked'};
 const topic=found[1].toLowerCase();
 const key=topic.includes('journal')||topic==='note'?'journal':topic.includes('sex')?'desire':topic;
 const tail=raw.slice(found[0].length).trim();
 const i=tail.indexOf(':');
 const time=i>=0?tail.slice(0,i).trim():tail;
 const savedValue=i>=0?tail.slice(i+1).trim():'';
 const explicitTime=/^(?:(?:for|on)\s+)?(?:today|yesterday|\d{4}-\d\d-\d\d)(?:(?:\s+(?:to|through)\s+)(?:today|yesterday|\d{4}-\d\d-\d\d))?[.!]?$/iu.test(time);
 const when=explicitTime?timeScope(clean(time),now):{};
 const date=when.single||when.start;
 const route={kind:'guided',date:date||now,topic:commandTopic[key]};
 const guide=message=>({...route,message});
 if(!date)return guide(when.problem||'Tell me the day first, such as today, yesterday or YYYY-MM-DD. Or open the guided logger.');
 if(key==='period'){
  const end=when.end||date;
  if(savedValue||cycleDateKind(data,date,end,now)!=='period'||data.periods.some(p=>p.start<=end&&p.end>=date))
   return guide('Use the guided logger to review overlapping dates or distinguish a period from other bleeding.');
  return {kind:'preview',key,date,end,label:'Period dates',value:date===end?date:date+' through '+end};
 }
 if(!when.single)return guide('Use one date for each check-in.');
 if(key==='pill'&&!packDay(data,date)?.scheduled)return guide('No scheduled pill is saved for that date. Check the saved schedule first.');
 if(key==='desire'&&!normalizeProfile(data.settings.profile).goals.includes('desire'))return guide('Enable sexual desire in setup preferences before logging it.');
 const val=key==='journal'?savedValue:logChoices[key].find(v=>v.toLowerCase()===savedValue.toLowerCase());
 if(!val)return guide(key==='journal'?'Add a colon after the date, then your note.':key==='pill'?'After the date, add a colon and either taken or skipped.':'After the date, add a colon and choose '+logChoices[key].join(', ')+'.');
 const previous=key==='pill'?data.pills[date]:data.entries[date]?.[entryKey(key)];
 return {kind:'preview',key,date,label:categories[key][0],value:val,replace:previous!==undefined,previous};
}

// Call this only after the person confirms the visible preview.
export function applyLocalLog(data,log,{now=dateKey(),id=()=>crypto.randomUUID()}={}){
 if(log?.kind!=='preview'||!validDate(log.date)||log.date>now)throw Error('Please review a valid date before saving.');
 if(log.key==='period'){
  if(cycleDateKind(data,log.date,log.end,now)!=='period')throw Error('Open the guided logger to choose the recorded bleeding type.');
  return periodRecord(data,{id:id(),start:log.date,end:log.end,kind:'period'},now);
 }
 if(!Object.hasOwn(commandTopic,log.key))throw Error('This record type is not supported.');
 const previous=log.key==='pill'?data.pills[log.date]:data.entries[log.date]?.[entryKey(log.key)];
 if(previous!==log.previous)throw Error('This entry changed. Make a new preview before saving.');
 if(log.key==='pill')return dose(data,log.date,log.value,now);
 if(log.key==='journal'?typeof log.value!=='string'||!log.value.trim()||log.value.length>500:!logChoices[log.key].includes(log.value))throw Error('Choose a valid entry before saving.');
 if(log.key==='desire'&&!normalizeProfile(data.settings.profile).goals.includes('desire'))throw Error('Enable sexual desire in setup preferences first.');
 data.entries[log.date]={...data.entries[log.date],[entryKey(log.key)]:log.value};
}
