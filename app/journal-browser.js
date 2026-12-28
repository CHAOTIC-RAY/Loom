import {pretty,shift,week} from './model.js';

// Search the current record set in memory. Search terms never enter storage.
export function journalBrowser({node,add,button,entries,list,now,filters}){
 const search=Object.assign(node('input'),{type:'search',placeholder:'Find a note, mood or symptom',autocomplete:'off',maxLength:120});
 search.setAttribute('aria-label','Search journal');search.spellcheck=false;
 const limit=Object.assign(node('input'),{type:'date',max:now});
 limit.setAttribute('aria-label','Filter by date');
 const monthView=button('Calendar',()=>{
  calendar.hidden=!calendar.hidden;draw();
  if(!calendar.hidden)monthView.scrollIntoView({block:'start'});
 });
 const reset=button('Clear',()=>{search.value='';limit.value='';month=now.slice(0,7)+'-01';draw();search.focus()});
 const summary=node('p','','muted');summary.setAttribute('role','status');
 const calendar=node('section',null,'journal-calendar');calendar.hidden=true;
 let month=now.slice(0,7)+'-01';
 const rows=Array.from(list.querySelectorAll('.journal-day'),el=>({
  el,day:el.querySelector('time').dateTime,text:el.textContent.toLocaleLowerCase()
 }));
 const controls=add(node('section',null,'journal-browser'),search,add(node('div',null,'journal-dates'),limit,monthView,reset),calendar,summary);
 const empty=list.querySelector('.journal-empty');
 function draw(focus){
  const query=search.value.trim().toLocaleLowerCase();
  const matches=new Set();
  let count=0;
  for(const {el,day,text} of rows){
   if(!query||text.includes(query))matches.add(day);
   el.hidden=!matches.has(day)||Boolean(limit.value&&limit.value!==day);
   if(!el.hidden)count++;
  }
  reset.hidden=!(limit.value||search.value);
  if(empty)empty.hidden=!reset.hidden;
  summary.textContent=reset.hidden?'':count?count+(count===1?' day':' days')+' found':'No matching entries. Try another date or search.';
  monthView.setAttribute('aria-expanded',String(!calendar.hidden));
  monthView.textContent=calendar.hidden?'Calendar':'Hide calendar';
  if(calendar.hidden)return;
  const go=offset=>{month=shift(month,offset<0?-1:32).slice(0,7)+'-01';limit.value='';draw(offset)};
  const prev=button('‹',()=>go(-1)),next=button('›',()=>go(1));
  prev.setAttribute('aria-label','Previous month');next.setAttribute('aria-label','Next month');
  next.disabled=month.slice(0,7)>=now.slice(0,7);prev.disabled=month<='1900-01-01';
  const days=node('div',null,'journal-month');
  for(const d of ['Mo','Tu','We','Th','Fr','Sa','Su'])days.append(node('span',d));
  for(let i=0;i<42;i++){
   const day=shift(week(month)[0],i);
   if(day<month){days.append(node('span'));continue}
   if(day.slice(0,7)!==month.slice(0,7))break;
   const b=button(String(+day.slice(-2)),()=>{limit.value=limit.value===day?'':day;draw(day)},'journal-cell');
   b.disabled=!matches.has(day);b.setAttribute('aria-label',pretty(day,{month:'long',day:'numeric'})+(b.disabled?'':' · recorded'));
   b.dataset.date=day;b.setAttribute('aria-pressed',String(limit.value===day));days.append(b);
  }
  calendar.replaceChildren(add(node('div',null,'journal-month-head'),prev,node('h2',pretty(month,{month:'long',year:'numeric'})),next),days);
  if(focus)(focus===1?(next.disabled?prev:next):focus===-1?prev:days.querySelector('[data-date="'+focus+'"]'))?.focus({preventScroll:true});
 }
 search.oninput=()=>draw();limit.onchange=()=>{if(limit.value)month=limit.value.slice(0,7)+'-01';draw()};
 // Retain the current filters during a category change only.
 for(const b of filters.children)b.addEventListener('click',()=>{
  const updated=document.querySelector('.journal-browser');
  if(!updated)return;
  const s=updated.querySelector('[type=search]'),d=updated.querySelector('[type=date]');
  s.value=search.value;d.value=limit.value;d.dispatchEvent(new Event('change'));
  if(!calendar.hidden)updated.querySelector('button').click();
 });
 draw();return controls;
}
