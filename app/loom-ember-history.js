/** A bounded, device-only history of Ember's own check-ins. Never sent to a partner. */
const prefix='loom-ember-checkins-v1:';
export function recentCheckIns(slot,storage=globalThis.localStorage){
 if(!slot)return [];
 try{
  const rows=JSON.parse(storage.getItem(prefix+slot)||'[]');
  return rows.filter(row=>/^\d{4}-\d\d-\d\d$/.test(row?.day)&&['mood','energy'].every(k=>row[k]==null||typeof row[k]==='string')).slice(0,30);
 }catch{return []}
}
export function rememberCheckIn(slot,day,field,value,storage=globalThis.localStorage){
 if(!slot||!day||!['mood','energy'].includes(field))return;
 const rows=recentCheckIns(slot,storage),entry=rows.find(row=>row.day===day)||{day};
 if(value)entry[field]=value;else delete entry[field];
 const next=rows.filter(row=>row.day!==day);
 if(entry.mood||entry.energy)next.push(entry);
 next.sort((a,b)=>b.day.localeCompare(a.day));
 storage.setItem(prefix+slot,JSON.stringify(next.slice(0,30)));
}
export function clearCheckIns(slot,storage=globalThis.localStorage){
 storage.removeItem(prefix+slot);
}
export function transferCheckIns(from,to,storage=globalThis.localStorage){
 if(!from||!to||from===to)return;
 const rows=recentCheckIns(from,storage);
 if(rows.length&&!storage.getItem(prefix+to)){
  storage.setItem(prefix+to,JSON.stringify(rows));clearCheckIns(from,storage);
 }
}
