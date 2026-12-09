import {floralIcon} from './floral-icons.js';
import {guides,topics,guide} from './guides.js';
import {messageCards,profilePreferences} from './model.js';
import {catalogGuides,knowledgeGuide,suggestedGuideIds} from './knowledge-library.js';
const allGuides=()=>[...guides,...catalogGuides()];

let query='',savedOnly=false,expanded='';
export function mountGuideLibrary({main,getData,today,node,add,button,field,article,openSheet}){
 const shell=node('div',null,'guides-library'),head=node('header',null,'guide-library-head');
 const list=node('div',null,'guide-library-list');list.id='guide-library-results';
 const input=field('search','search',query,{placeholder:'Search guides',id:'guide-search',autocomplete:'off'});
 input.setAttribute('aria-label','Search guides');input.setAttribute('aria-controls',list.id);
 const saved=button('Saved guides',()=>{savedOnly=!savedOnly;draw()},'quiet guide-library-saved');
 saved.setAttribute('aria-controls',list.id);
 const status=node('span','','guide-library-sr');status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
 const chevron=()=>floralIcon('next','guide-library-chevron');
 const row=g=>{
  const b=add(button('',()=>article(g.id),'guide-card guide-library-row'),node('span',g.title,'guide-row-title'),chevron());
  b.dataset.guideId=g.id;
  return b;
 };
 function paths(){
  const data=getData();
  const options=messageCards(data,today()).map(path=>button(path.title,()=>{
   const related=path.guides.map(guide).filter(Boolean);
   openSheet('READING PATH',path.title,node('p',path.text,'muted'),add(node('div',null,'stack'),...related.map(g=>button(g.title,()=>article(g.id),'row-button'))));
  },'row-button'));
  openSheet('GUIDES','Reading paths',add(node('div',null,'stack'),...options));
 }
 const path=add(button('',paths,'guide-library-path reading-path'),floralIcon('guides'),node('span','Reading paths'),chevron());
 const featured=()=>{
  const data=getData();
  const selected=suggestedGuideIds(profilePreferences(data)).map(id=>guide(id)||knowledgeGuide(id)).find(Boolean)||data.goals.map(topic=>guides.find(g=>g.topic===topic)).find(Boolean)
   ||guide(data.settings.mode==='pill'?'pill-record':'cycle-days')||guides[0];
  return add(button('',()=>article(selected.id),'guide-library-feature'),
   add(node('span',null,'guide-feature-glyph'),floralIcon('guides')),
   add(node('span',null,'guide-feature-copy'),node('span','START HERE','eyebrow'),node('strong',selected.title)),
   chevron());
 };
 function draw(){
  const data=getData();
  const q=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const focus=document.activeElement?.dataset?.guideId;
  saved.setAttribute('aria-pressed',String(savedOnly));
  saved.textContent=savedOnly?'Show all guides':'Saved guides';
  list.replaceChildren();
  if(q.length||savedOnly){
   const matches=allGuides().filter(g=>(!savedOnly||data.bookmarks.includes(g.id))
    &&q.every(term=>[g.title,g.topic,g.short,...g.body].join(' ').toLowerCase().includes(term)));
   const heading=savedOnly?(q.length?'Search saved guides':'Saved guides'):'Search results';
   list.append(node('h2',heading,'guide-library-section-title'));
   if(matches.length)list.append(add(node('div',null,'guide-library-book'),...matches.map(row)));
   else list.append(node('p',q.length?'No matching guides. Try a shorter search.':'No saved guides yet. Open any guide to bookmark it.','guide-library-empty'));
   status.textContent=q.length?matches.length+(matches.length===1?' guide found.':' guides found.'):'';
  }else{
   status.textContent='';
   const groups=node('div',null,'guide-library-book');
   const personalTopics=suggestedGuideIds(profilePreferences(data)).map(id=>(guide(id)||knowledgeGuide(id))?.topic).filter(Boolean);
   const ordered=[...new Set([...personalTopics,...data.goals,...topics,...catalogGuides().map(g=>g.topic)])];
   for(const t of ordered){
    const entries=allGuides().filter(g=>g.topic===t);
    if(!entries.length)continue;
    const group=node('details',null,'guide-topic');group.name='loom-guide-topics';group.open=t===expanded;
    const summary=add(node('summary',null,'guide-topic-summary'),node('span',t),chevron());
    summary.addEventListener('click',()=>{expanded=group.open?'':t});
    group.append(summary,add(node('div',null,'guide-topic-guides'),...entries.map(row)));
    groups.append(group);
   }
   list.append(featured(),node('h2','Browse topics','guide-library-section-title'),groups,path);
  }
  if(focus){const match=[...list.querySelectorAll('[data-guide-id]')].find(el=>el.dataset.guideId===focus);(match||saved).focus({preventScroll:true})}
 }
 input.addEventListener('input',()=>{query=input.value;draw()});
 shell.addEventListener('loom:bookmarks',draw);shell.addEventListener('loom:readings',()=>{if(catalogGuides().length)draw()});
 add(head,node('h1','Guides'));
 add(shell,head,add(node('div',null,'guide-library-toolbar'),input,saved),status,list);
 main.append(shell);
 draw();
}
