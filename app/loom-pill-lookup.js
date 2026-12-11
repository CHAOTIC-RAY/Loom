import {findPillLabels,pillLabel,suggestPillLabel} from './loom-pill-catalog.js';

export function renderPillLookup({node,add,button,sourceLink,state,onSelect}){
 const panel=node('div',null,'loom-pill-lookup');
 const input=Object.assign(node('input'),{type:'search',id:'loom-setup-pill-search',maxLength:90,autocomplete:'off',placeholder:'e.g. Yaz or desogestrel',value:state.query});
 const label=node('label','Name or active ingredient','loom-pill-search-label');label.htmlFor=input.id;
 const list=node('div',null,'loom-pill-results');
 const status=node('p','','muted');status.setAttribute('role','status');
 const find=node('div',null,'loom-pill-fallback');
 let seq=0,aiPossible=false;
 function select(id){state.id=id;onSelect(id);draw();const target=list.querySelector(id?'.loom-pill-remove':'.loom-pill-confirm');(target||input).focus({preventScroll:true});}
 function draw(suggestion=null){
  list.replaceChildren();find.replaceChildren();
  const saved=pillLabel(state.id),q=input.value.trim(),direct=findPillLabels(q);
  const matches=suggestion?[suggestion]:q.length>=2?direct:saved?[saved]:[];
  for(const p of matches){
   const selected=p.id===state.id;
   const title=node('strong',p.name+' · '+p.market+' label');
   const ingredients=node('p',p.ingredients,'loom-pill-ingredients');
   const choice=button(selected?'Remove match':'Confirm this matches my pack',()=>select(selected?null:p.id),selected?'quiet loom-pill-remove':'quiet loom-pill-confirm');
   choice.setAttribute('aria-label',(selected?'Remove ':'Confirm this pack matches ')+p.name+' '+p.ingredients+' from the '+p.market+' label');
   const details=node('details',null,'loom-pill-effects');
   details.append(node('summary','Side effects listed on the label'),
    node('p',p.effects.join(', ')+'. These are examples, not what Loom expects you to feel.','muted'),
    sourceLink('Open the official product label',p.source));
   list.append(add(node('article',null,'loom-pill-product'),title,node('p',p.type,'muted'),ingredients,choice,details));
  }
  if(saved&&q.length>=2&&!matches.some(p=>p.id===saved.id))list.prepend(add(node('p',null,'muted'),
   node('span','Saved: '+saved.name+' '),button('Remove',()=>select(null),'quiet')));
  status.textContent=suggestion?'Possible match. Check the name and ingredients on your pack.':
   q.length>=2?(matches.length?'Compare the name and strength with your own pack.':'No verified match in Loom. If this is a hormone medicine that can affect your cycle, tell Loom on the next screen. You can still track your pills.'):
   saved?'Pack match saved in this draft.':'Check the name and strength printed on your pack.';
  if(!matches.length&&q.length>=2){
   if(aiPossible&&/^[a-z]{3,32}$/i.test(q)) {
    const help=button('Try an on-device AI match',async()=>{
     const attempt=++seq;help.disabled=true;status.textContent='Checking for a possible spelling match…';
     const candidate=await suggestPillLabel(q).catch(()=>null);
     if(attempt!==seq||!panel.isConnected)return;
     draw(candidate);
     if(!candidate)status.textContent='No verified match. Check your leaflet or ask a pharmacist.';
    },'quiet');
    find.append(help);
   }
   find.append(sourceLink('Search US product labels (DailyMed)','https://dailymed.nlm.nih.gov/dailymed/'),
    sourceLink('Search UK product labels (emc)','https://www.medicines.org.uk/emc/'));
  }
 }
 input.addEventListener('input',()=>{seq++;state.query=input.value;draw()});
 add(panel,label,input,status,list,find,node('p','Search stays on this device. Loom does not choose a dose or predict side effects.','muted'));
 draw();
 if(globalThis.LanguageModel?.availability)globalThis.LanguageModel.availability().then(value=>{
  if(value==='available'&&panel.isConnected){aiPossible=true;draw()}
 }).catch(()=>{});
 return panel;
}
