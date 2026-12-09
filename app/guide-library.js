import {floralIcon} from './floral-icons.js';
import {guideTopicArtwork} from './guide-topic-art.js';
import {guides,topics,guide} from './guides.js';
import {messageCards,memoryGuidePrefs} from './model.js';
import {catalogGuides,knowledgeGuide,suggestedGuideIds} from './knowledge-library.js';
import {sourceReferences} from './loom-source-references.js';
const allGuides=()=>[...guides,...catalogGuides()];

let query='',savedOnly=false,activeTopic='';
export function mountGuideLibrary({main,getData,today,node,add,button,field,article,openSheet}){
 const shell=node('div',null,'guides-library'),head=node('header',null,'guide-library-head');
 const list=node('div',null,'guide-library-list');list.id='guide-library-results';
 const input=field('search','search',query,{placeholder:'Search guides',id:'guide-search',autocomplete:'off'});
 input.setAttribute('aria-label','Search guides');input.setAttribute('aria-controls',list.id);
 const saved=button('Saved guides',()=>{savedOnly=!savedOnly;activeTopic='';draw()},'quiet guide-library-saved');
 saved.setAttribute('aria-controls',list.id);
 const status=node('span','','guide-library-sr');status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
 const chevron=()=>floralIcon('next','guide-library-chevron');
 const row=g=>{
  const b=add(button('',()=>article(g.id),'guide-card guide-library-row'),node('span',g.title,'guide-row-title'),chevron());
  b.dataset.guideId=g.id;
  return b;
 };
 function referenceRow(source){
  const link=add(node('a',null,'guide-library-row guide-topic-reference'),node('span',source.title,'guide-row-title'),chevron());
  link.href=source.source;link.target='_blank';link.rel='noopener noreferrer';
  return link;
 }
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
  const selected=suggestedGuideIds(memoryGuidePrefs(data)).map(id=>guide(id)||knowledgeGuide(id)).find(Boolean)||data.goals.map(topic=>guides.find(g=>g.topic===topic)).find(Boolean)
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
  const focusedTopic=document.activeElement?.dataset?.guideTopic;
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
  }else if(activeTopic){
   const heading=node('h2',activeTopic,'guide-library-section-title');
   heading.tabIndex=-1;
   const back=button('All topics',()=>{
    const previous=activeTopic;activeTopic='';draw();findTopic(previous)?.focus();
   },'quiet guide-topic-back');
   const entries=allGuides().filter(g=>g.topic===activeTopic);
   status.textContent=entries.length?entries.length+(entries.length===1?' guide in ':' guides in ')+activeTopic+'.':'Official references for '+activeTopic+'.';
   const refs=entries.length?[]:sourceReferences.filter(r=>r.topic===activeTopic);
   list.append(back,heading,entries.length?add(node('div',null,'guide-library-book'),...entries.map(row)):
    refs.length?add(node('div',null,'guide-library-book guide-topic-references'),node('p','Official references · Open original sources','muted'),...refs.map(referenceRow)):
    node('p','No guides are available in this topic right now.','guide-library-empty'));
  }else{
   status.textContent='';
   const grid=node('div',null,'guide-topic-grid');
   grid.setAttribute('role','group');grid.setAttribute('aria-labelledby','guide-browse-title');
   const personalTopics=suggestedGuideIds(memoryGuidePrefs(data)).map(id=>(guide(id)||knowledgeGuide(id))?.topic).filter(Boolean);
   const ordered=[...new Set([...personalTopics,...data.goals,...topics,...catalogGuides().map(g=>g.topic),...sourceReferences.map(g=>g.topic)])];
   const available=new Set([...allGuides(),...sourceReferences].map(g=>g.topic));
   for(const t of ordered){
    if(!available.has(t))continue;
    const {svg,category}=guideTopicArtwork(t);
    const tile=button('',()=>{activeTopic=t;draw();list.querySelector('h2')?.focus()},'guide-topic-tile');
    tile.dataset.guideTopic=t;tile.dataset.category=category;
    grid.append(add(tile,add(node('span',null,'guide-topic-art'),svg),
     add(node('span',null,'guide-topic-label'),node('strong',t),chevron())));
   }
   const browse=node('h2','Browse topics','guide-library-section-title');browse.id='guide-browse-title';
   list.append(featured(),browse,grid,path);
  }
  if(focus){const match=[...list.querySelectorAll('[data-guide-id]')].find(el=>el.dataset.guideId===focus);(match||saved).focus({preventScroll:true})}
  if(focusedTopic&&!activeTopic)findTopic(focusedTopic)?.focus({preventScroll:true});
 }
 const findTopic=t=>[...list.querySelectorAll('[data-guide-topic]')].find(el=>el.dataset.guideTopic===t);
 input.addEventListener('input',()=>{query=input.value;activeTopic='';draw()});
 shell.addEventListener('loom:bookmarks',()=>{if(savedOnly)draw()});shell.addEventListener('loom:readings',()=>{if(catalogGuides().length)draw()});
 add(head,node('h1','Guides'));
 add(shell,head,add(node('div',null,'guide-library-toolbar'),input,saved),status,list);
 main.append(shell);
 draw();
}
