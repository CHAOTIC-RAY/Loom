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
export const partnerDatesVisible=(settings,sample)=>sample===undefined&&!settings?.demo&&!settings?.discreet;
export const partnerDatesLimit=30;
function utcDay(value){
 if(typeof value!=='string'||!/^(19\d{2}|[2-9]\d{3})-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+'T00:00:00Z');
 return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value?d:null;
}
export function makePartnerDate(value){
 const title=typeof value?.title==='string'?value.title.trim():'', day=value?.day,
  kind=value?.kind, note=typeof value?.note==='string'?value.note.trim():'';
 if(!title||title.length>80)throw Error('Enter a title of 1 to 80 characters.');
 if(!utcDay(day))throw Error('Choose a valid date.');
 if(!Object.hasOwn(labels,kind))throw Error('Choose a date type.');
 if(note.length>240)throw Error('Keep the note to 240 characters or less.');
 return {title,day,kind,note,yearly:Boolean(value.yearly)};
}
export function updatePartnerDates(entries,record,id,makeId){
 const index=id===undefined?-1:entries.findIndex(item=>item.id===id);
 if(id!==undefined&&index<0)throw Error('This date is no longer saved.');
 if(index<0&&entries.length>=partnerDatesLimit)throw Error('Remove an older date before saving another.');
 const value={...makePartnerDate(record),id:id??makeId()};
 return index<0?[...entries,value]:entries.map((item,i)=>i===index?value:item);
}
function annualDay(day,year){
 const suffix=day.slice(4), exact=year+suffix;
 // Observe a leap-day anniversary on Feb 28 in years without Feb 29.
 return suffix==='-02-29'&&!utcDay(exact)?year+'-02-28':exact;
}
export function groupPartnerDates(entries,today){
 const now=utcDay(today), year=now.getUTCFullYear(), upcoming=[],past=[];
 for(const item of entries){
  let day=item.day;
  if(item.yearly&&day<today){
   day=annualDay(day,year);
   if(day<today&&year<9999)day=annualDay(item.day,year+1);
  }
  const row={...item,occurrence:day,days:Math.round((utcDay(day)-now)/86400000)};
  (row.days>=0?upcoming:past).push(row);
 }
 upcoming.sort((a,b)=>a.days-b.days||a.title.localeCompare(b.title));
 past.sort((a,b)=>b.days-a.days||a.title.localeCompare(b.title));
 return {upcoming,past};
}
export function formatPartnerDate(day,locale){
 return new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:'UTC'}).format(utcDay(day));
}
