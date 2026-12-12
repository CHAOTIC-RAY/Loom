import {isInviteArt,isInviteTheme} from './loom-date-card-style.js';

export function parsePartnerDateRequest(input,today){
 const text=String(input??'').trim();
 const m=/^(?:please\s+)?(plan|log|add|save)\s+(?:a\s+|our\s+|my\s+)?(?:partner\s+)?date(?:\s+night)?\b[\s:,-]*(.*)$/iu.exec(text);
 if(!m)return null;
 const planning=m[1].toLowerCase()==='plan';
 const date=m[2].match(/(?:\bon\s+)?\b(\d{4}-\d{2}-\d{2}|today|tomorrow|yesterday)[.!]?$/iu);
 let day=today;
 if(date){
  const token=date[1].toLowerCase(),base=utcDay(today);
  if(utcDay(token))day=token;
  else if(base&&['yesterday','tomorrow'].includes(token)){
   base.setUTCDate(base.getUTCDate()+(token==='tomorrow'?1:-1));day=base.toISOString().slice(0,10);
  }
 }
 return {title:(date?m[2].slice(0,date.index):m[2]).trim().slice(0,80),day,kind:'date',planning};
}
const labels={date:'Date plan',anniversary:'Anniversary',milestone:'Milestone'};
export const partnerDateKinds=Object.freeze(labels);
export const partnerDateRepeatLabels=Object.freeze({none:'Does not repeat',weekly:'Every week',monthly:'Every month',yearly:'Every year'});
export const partnerDatesVisible=(settings,sample)=>sample===undefined&&!settings?.demo&&!settings?.discreet;
export const partnerDatesLimit=30;
const dayMs=86_400_000;
const isoDay=d=>d.toISOString().slice(0,10);
function utcDay(value){
 if(typeof value!=='string'||!/^(19\d{2}|[2-9]\d{3})-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+'T00:00:00Z');
 return Number.isFinite(+d)&&isoDay(d)===value?d:null;
}
export function partnerDateRepeat(item){
 return Object.hasOwn(partnerDateRepeatLabels,item?.repeat)?item.repeat:item?.yearly===true?'yearly':'none';
}
export function makePartnerDate(value){
 const title=typeof value?.title==='string'?value.title.trim():'', day=value?.day,
  kind=value?.kind, note=typeof value?.note==='string'?value.note.trim():'';
 if(!title||title.length>80)throw Error('Enter a title of 1 to 80 characters.');
 if(!utcDay(day))throw Error('Choose a valid date.');
 if(!Object.hasOwn(labels,kind))throw Error('Choose a date type.');
 if(note.length>240)throw Error('Keep the note to 240 characters or less.');
 if(value.repeat!==undefined&&!Object.hasOwn(partnerDateRepeatLabels,value.repeat))throw Error('Choose a repeat schedule.');
 const time=typeof value?.time==='string'?value.time.trim():'';
 const place=typeof value?.place==='string'?value.place.trim():'';
 if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/u.test(time))throw Error('Choose a valid time.');
 if(place.length>120||/[\u0000-\u001f\u007f]/u.test(place))throw Error('Keep the place to 120 characters on one line.');
 const inviteArt=isInviteArt(value?.inviteArt)?value.inviteArt:'';
 const inviteTheme=isInviteTheme(value?.inviteTheme)?value.inviteTheme:'';
 const repeat=partnerDateRepeat(value);
 // Keep the legacy flag for older versions reading yearly plans.
 return {title,day,kind,note,repeat,yearly:repeat==='yearly',...(time?{time}:{}),...(place?{place}:{}),...(inviteArt?{inviteArt}:{}),...(inviteTheme?{inviteTheme}:{})};
}
export function updatePartnerDates(entries,record,id,makeId){
 const index=id===undefined?-1:entries.findIndex(item=>item.id===id);
 if(id!==undefined&&index<0)throw Error('This date is no longer saved.');
 if(index<0&&entries.length>=partnerDatesLimit)throw Error('Remove an older date before saving another.');
 const value={...makePartnerDate(record),id:id??makeId()};
 return index<0?[...entries,value]:entries.map((item,i)=>i===index?value:item);
}
function monthOccurrence(anchor,offset){
 const index=anchor.getUTCFullYear()*12+anchor.getUTCMonth()+offset;
 const year=Math.floor(index/12),month=index%12;
 if(year>9999)return null;
 // Recalculate from the original day each time: Jan 31 -> Feb 28 -> Mar 31.
 // The same rule observes a Feb 29 anniversary on Feb 28 in other years.
 const day=Math.min(anchor.getUTCDate(),new Date(Date.UTC(year,month+1,0)).getUTCDate());
 return new Date(Date.UTC(year,month,day));
}
function nextOccurrence(anchor,repeat,now){
 if(anchor>=now||repeat==='none')return anchor;
 if(repeat==='weekly'){
  const weeks=Math.ceil((now-anchor)/(7*dayMs)), next=new Date(+anchor+weeks*7*dayMs);
  return next.getUTCFullYear()<=9999?next:new Date(+next-7*dayMs);
 }
 const cadence=repeat==='monthly'?1:12;
 const months=(now.getUTCFullYear()-anchor.getUTCFullYear())*12+now.getUTCMonth()-anchor.getUTCMonth();
 const offset=Math.floor(months/cadence)*cadence;
 const candidate=monthOccurrence(anchor,offset);
 return candidate<now?monthOccurrence(anchor,offset+cadence)||candidate:candidate;
}
export function groupPartnerDates(entries,today){
 const now=utcDay(today),upcoming=[],past=[];
 if(!now)return {upcoming,past};
 for(const item of entries){
  const anchor=utcDay(item?.day);
  if(!anchor)continue;
  const actual=nextOccurrence(anchor,partnerDateRepeat(item),now);
  const row={...item,occurrence:isoDay(actual),days:(actual-now)/dayMs};
  (row.days>=0?upcoming:past).push(row);
 }
 upcoming.sort((a,b)=>a.days-b.days||a.title.localeCompare(b.title));
 past.sort((a,b)=>b.days-a.days||a.title.localeCompare(b.title));
 return {upcoming,past};
}
function occursOn(rule,day,when){
 const {start,anchor,repeat}=rule;
 if(day<=start)return day===start;
 if(repeat==='none')return false;
 if(repeat==='weekly')return (when-anchor)%(7*dayMs)===0;
 if(repeat==='yearly'&&when.getUTCMonth()!==anchor.getUTCMonth())return false;
 const offset=(when.getUTCFullYear()-anchor.getUTCFullYear())*12+when.getUTCMonth()-anchor.getUTCMonth();
 return +monthOccurrence(anchor,offset)===+when;
}
export function partnerDateCalendar(entries){
 // Hold only date-only scheduling rules, never shared titles or notes.
 const byKey=new Map();
 for(const item of entries){
  const start=item?.day,anchor=utcDay(start);
  if(!anchor)continue;
  const repeat=partnerDateRepeat(item);
  byKey.set(start+':'+repeat,{start,anchor,repeat});
 }
 const rules=[...byKey.values()];
 const has=day=>{
  const when=utcDay(day);
  return !!when&&rules.some(rule=>occursOn(rule,day,when));
 };
 function between(start,end){
  const first=utcDay(start),last=utcDay(end);
  if(!first||!last||last<first||last-first>=366*dayMs)throw RangeError('Choose a calendar range of up to 366 days.');
  const set=new Set();
  for(let value=+first;value<=+last;value+=dayMs){
   const when=new Date(value),day=isoDay(when);
   if(rules.some(rule=>occursOn(rule,day,when)))set.add(day);
  }
  return set;
 }
 return Object.freeze({size:rules.length,signature:[...byKey.keys()].sort().join('|'),has,between});
}
export function formatPartnerDate(day,locale){
 return new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:'UTC'}).format(utcDay(day));
}
