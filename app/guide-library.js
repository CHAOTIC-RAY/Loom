import {readingSearchIcon} from './loom-reading-dock.js';
import {floralIcon} from './floral-icons.js';
import {guideTopicArtwork} from './guide-topic-art.js';
import {guides,topics,guide} from './guides.js';
import {messageCards,memoryGuidePrefs} from './model.js';
import {catalogGuides,knowledgeGuide,suggestedGuideIds} from './knowledge-library.js';
import {motionAllowed} from './motion.js';
import {getReadingHistory,readingEstimate} from './loom-guide-progress.js';
import {guideDepth} from './loom-guide-depth.js';

const allGuides=()=>[...guides,...catalogGuides().filter(item=>!guide(item.id))];
const readableKind=g=>g.kind==='research'?'Research explainer':g.kind==='book'?'Book summary':'';
const topicSlug=topic=>topic.toLowerCase().replace(/[^a-z0-9]+/gu,'-').replace(/^-|-$/gu,'');
const coverScenes=Object.freeze({
 flow:'hormones',products:'products',changes:'journal',cramps:'cramps',heavy:'hormones','recording-period-symptoms':'journal',
 'combined-pill-basics':'capsule',mini:'capsule','pill-record':'journal',bleeding:'hormones',
 questions:'intimacy','mood-and-cycle':'cycle','changes-in-sex-drive':'hormones',fertility:'cycle',
 'research-pcos-pmos':'hormones','research-endometriosis':'cramps','research-cycle-mood':'intimacy','research-heavy-bleeding':'hormones',
 'vagina-bible-book':'intimacy','come-as-you-are-book':'intimacy','blood-menstruation-book':'hormones','menopause-manifesto-book':'cycle',
 'perimenopause-book':'cycle','endometriosis-book':'cramps','marriage-communication-book':'journal','emotional-intimacy-book':'intimacy',
});
const guideMotifs=Object.freeze({
 'cycle-days':'dates','cycle-basics':'cycle',flow:'flow',products:'personal',changes:'patterns',
 cramps:'symptoms',comfort:'mood',heavy:'flow','recording-period-symptoms':'notes',combined:'pill',
 'combined-pill-basics':'pill',mini:'personal','pill-record':'notes',bleeding:'flow',journal:'journal',
 questions:'guides','mood-and-cycle':'mood','pcos-pmos-basics':'insights','changes-in-sex-drive':'personal',
 intimacy:'mood',fertility:'cycle',
});
const ownerViewState={query:'',collection:'all',activeReadingPath:'',shelfOffsets:new Map()};

export function mountGuideLibrary({main,getData,today,node,add,button,field,article,viewState=ownerViewState,pathsFor=messageCards,readingStorage}){
 const {demo,discreet}=getData().settings;
 // Never let a partner shell fall back to the owner's local reading history.
 const historyAllowed=!demo&&!discreet&&(viewState===ownerViewState||!!readingStorage);
 const history=historyAllowed?getReadingHistory(readingStorage):[];
 const recent=new Map(history.map(entry=>[entry.id,entry]));
 const scope=[!!demo,!!discreet,historyAllowed].join('/');
 if(viewState.scope!==scope){
  viewState.scope=scope;viewState.query='';viewState.collection='all';viewState.shelfOffsets?.clear();
 }
 let {query='',collection='all',activeReadingPath='',shelfOffsets=new Map()}=viewState;
 viewState.shelfOffsets=shelfOffsets;
 const shell=node('div',null,'guides-library'),head=node('header',null,'guide-library-head');
 const list=node('div',null,'guide-library-list');list.id='guide-library-results';
 const input=field('search','search',query,{placeholder:'Search guides',id:'guide-search',autocomplete:'off',dir:'auto',enterKeyHint:'search',maxLength:160});
 input.setAttribute('aria-label','Search guides');input.setAttribute('aria-controls',list.id);
 const searchIcon=add(node('label'),readingSearchIcon());searchIcon.htmlFor=input.id;
 const clear=button('x',()=>{input.value='';searchChanged();input.focus({preventScroll:true})},'loom-reading-search-clear');
 clear.setAttribute('aria-label','Clear guide search');
 const search=add(node('div',null,'loom-reading-search-pill'),searchIcon,input,clear);
 search.setAttribute('role','search');search.setAttribute('aria-label','Find in Guides');
 search.addEventListener('click',event=>{if(event.target===search)input.focus({preventScroll:true})});
 const filters=node('div',null,'guide-collections');
 filters.setAttribute('role','group');filters.setAttribute('aria-label','Your library');
 for(const [id,title] of [['all','Browse'],['saved','Saved'],['recent','Recent']]){
  if(id==='recent'&&!historyAllowed)continue;
  const choice=button(title,()=>{
   viewState.collection=collection=collection===id?'all':id;draw();scrollResults();
  },id==='saved'?'guide-library-saved':'quiet');
  if(id==='saved')choice.setAttribute('aria-label','Saved guides');
  choice.dataset.collection=id;choice.setAttribute('aria-controls',list.id);filters.append(choice);
 }
 const pathsJump=button('Paths',()=>{
  const target=list.querySelector('#guide-reading-paths-title');
  target?.focus({preventScroll:true});target?.scrollIntoView({block:'start',behavior:motionAllowed()?'smooth':'instant'});
 },'quiet guide-path-jump');
 pathsJump.setAttribute('aria-label','Jump to reading paths');filters.append(pathsJump);
 const status=node('span','','guide-library-sr');status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
 const arrow=(name='next')=>{
  const icon=floralIcon(name,'guide-library-chevron');
  icon.setAttribute('aria-hidden','true');
  return icon;
 };
 let shelfViews=[],frame=0,lastCatalog;
 function queueShelfSync(){
  if(frame)return;
  frame=requestAnimationFrame(()=>{
   frame=0;if(!shell.isConnected)return;
   // Read each track before changing any controls to avoid repeated layout flushes.
   const geometry=shelfViews.map(view=>view.measure());
   shelfViews.forEach((view,i)=>view.paint(geometry[i]));
  });
 }

 function metadata(g){
  return node('small',[readableKind(g),readingEstimate(g,recent.get(g.id))].filter(Boolean).join(' · '),'guide-result-kind');
 }
 function row(g){
  const b=add(button('',event=>{
   event.currentTarget.focus({preventScroll:true});article(g.id,null,{resume:recent.get(g.id)});
  },'guide-card guide-library-row'),add(node('span',null,'guide-result-copy'),node('span',g.title,'guide-row-title'),metadata(g)),arrow());
  b.dataset.guideId=g.id;
  return b;
 }

 function featured(){
  const data=getData();
  const resume=history.find(entry=>!entry.finished);
  const selected=resume?guide(resume.id):(!discreet&&suggestedGuideIds(memoryGuidePrefs(data)).map(id=>guide(id)||knowledgeGuide(id)).find(Boolean))||
   (!discreet&&data.goals.map(topic=>guides.find(g=>g.topic===topic)).find(Boolean))||
   guide(data.settings.mode==='pill'?'pill-record':'cycle-days')||guides[0];
  const b=add(button('',event=>{
   event.currentTarget.focus({preventScroll:true});article(selected.id,null,{resume});
  },'guide-library-feature'),cover(selected.topic,0,guideMotifs[selected.id]||'guides',selected.id),
   add(node('span',null,'guide-feature-copy'),node('span',resume?'Continue reading':'Start here','eyebrow'),node('strong',selected.title),metadata(selected)),arrow());
  b.dataset.featuredGuide=selected.id;
  return b;
 }

 function readingPaths(){
  const paths=pathsFor(getData(),today());
  const area=node('section',null,'guide-reading-paths');
  const heading=node('h2','Reading paths','guide-library-section-title');heading.id='guide-reading-paths-title';heading.tabIndex=-1;
  area.setAttribute('aria-labelledby',heading.id);
  const picker=node('div',null,'guide-reading-path-picker');
  picker.setAttribute('role','group');picker.setAttribute('aria-label','Choose a reading path');
  const details=node('section',null,'guide-reading-path-detail');details.id='guide-reading-path-detail';
  function select(path){
   viewState.activeReadingPath=activeReadingPath=path.id;
   for(const choice of picker.children)choice.setAttribute('aria-pressed',String(choice.dataset.readingPath===path.id));
   const title=node('h3',path.title);title.id='guide-active-path-title';
   details.setAttribute('aria-labelledby',title.id);
   details.replaceChildren(title,node('p',path.text,'muted'),add(node('div',null,'guide-library-book'),
    ...path.guides.map(guide).filter(Boolean).map(row)));
  }
  for(const path of paths){
   const choice=button(path.title,()=>select(path),'quiet');choice.dataset.readingPath=path.id;
   choice.setAttribute('aria-controls',details.id);picker.append(choice);
  }
  const chosen=paths.find(path=>path.id===activeReadingPath)||paths[0];
  if(chosen)select(chosen);
  return add(area,heading,picker,details);
 }

 function cover(topic,index,motif,id){
  const {svg,category}=guideTopicArtwork(topic,coverScenes[id]);
  const sticker=floralIcon(motif,'guide-shelf-cover-sticker');sticker.setAttribute('aria-hidden','true');
  const area=add(node('span',null,'guide-shelf-cover guide-topic-tile'),
   add(node('span',null,'guide-topic-art'),svg,sticker));
  area.dataset.category=category;area.dataset.pose=String(index%4);area.dataset.art=coverScenes[id]||category;
  area.setAttribute('aria-hidden','true');
  return area;
 }
 function shelfCard(g,track,index){
  const b=button('',event=>{
   shelfOffsets.set(track.dataset.guideShelf,track.scrollLeft);
   event.currentTarget.focus({preventScroll:true});
   article(g.id,null,{resume:recent.get(g.id)});
  },'guide-shelf-card guide-card');
  b.dataset.guideId=g.id;
  const motif=guideMotifs[g.id]||['guides','personal','notes','insights'][index%4];
  return add(b,cover(g.topic,index,motif,g.id),add(node('span',null,'guide-shelf-title-zone'),add(node('span',null,'guide-shelf-card-copy'),node('strong',g.title),metadata(g)),arrow()));
 }
 function shelf(topic,entries){
  const slug=topicSlug(topic),section=node('section',null,'guide-shelf');section.id='guide-shelf-'+slug;
  const heading=node('h3',topic);heading.id=section.id+'-title';heading.tabIndex=-1;
  section.setAttribute('aria-labelledby',heading.id);
  const track=node('div',null,'guide-shelf-track');track.id=section.id+'-track';track.dataset.guideShelf=topic;track.tabIndex=0;
  track.setAttribute('role','group');track.setAttribute('aria-labelledby',heading.id);
  const first=button('',()=>move(-1),'quiet guide-shelf-step'),last=button('',()=>move(1),'quiet guide-shelf-step');
  first.append(arrow('previous'));last.append(arrow());
  first.setAttribute('aria-label','Previous '+topic+' cards');last.setAttribute('aria-label','Next '+topic+' cards');
  first.setAttribute('aria-controls',track.id);last.setAttribute('aria-controls',track.id);
  const buttons=add(node('div',null,'guide-shelf-steps'),first,last);
  const description=entries.length+(entries.length===1?' guide':' guides');
  buttons.setAttribute('role','group');buttons.setAttribute('aria-label',topic+' card navigation');
  add(section,add(node('div',null,'guide-shelf-head'),
   add(node('div',null,'guide-shelf-intro'),heading,node('p',description,'muted')),buttons),track);
  add(track,...entries.map((g,i)=>shelfCard(g,track,i)));

  function measure(){return {limit:track.scrollWidth-track.clientWidth,position:Math.abs(track.scrollLeft)}}
  function paint({limit,position}){
   buttons.hidden=limit<3;
   first.setAttribute('aria-disabled',String(position<3));
   last.setAttribute('aria-disabled',String(limit-position<3));
  }
  function move(direction){
   if((direction<0?first:last).getAttribute('aria-disabled')==='true')return;
   const rtl=getComputedStyle(track).direction==='rtl'?-1:1;
   const cardWidth=track.firstElementChild?.getBoundingClientRect().width||150;
   const gap=parseFloat(getComputedStyle(track).columnGap)||0;
   track.scrollBy({left:rtl*direction*(cardWidth+gap),behavior:motionAllowed()?'smooth':'instant'});
  }
  track.addEventListener('scroll',()=>{
   if(track.isConnected){shelfOffsets.set(topic,track.scrollLeft);queueShelfSync()}
  },{passive:true});
  track.addEventListener('keydown',event=>{
   if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
   event.preventDefault();
   move((event.key==='ArrowRight'?1:-1)*(getComputedStyle(track).direction==='rtl'?-1:1));
  });
  shelfViews.push({track,measure,paint});
  return {section,heading};
 }

 function draw(){
  lastCatalog=catalogGuides();
  const data=getData(),q=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const active=document.activeElement;
  const focusId=active?.dataset?.guideId,focusTopic=active?.dataset?.guideTopic;
  clear.hidden=!query;
  for(const choice of filters.querySelectorAll('[data-collection]'))choice.setAttribute('aria-pressed',String(choice.dataset.collection===collection));
  pathsJump.hidden=Boolean(q.length||collection!=='all');
  for(const {track} of shelfViews){if(track.isConnected)shelfOffsets.set(track.dataset.guideShelf,track.scrollLeft)}
  shelfViews=[];list.replaceChildren();
  if(q.length||collection!=='all'){
   const available=collection==='recent'?history.map(entry=>guide(entry.id)):allGuides();
   const matches=available.filter(g=>{
    if(!g||collection==='saved'&&!data.bookmarks.includes(g.id))return false;
    if(!q.length)return true;
    const sections=guideDepth(g.id)?.sections||[];
    const copy=[g.title,g.topic,g.short,g.bookAuthor,g.publisher,...(g.keywords||[]),...g.body,
     ...sections.flatMap(s=>[s.title,...(s.paragraphs||[]),...(s.bullets||[])])].join(' ').toLowerCase();
    return q.every(term=>copy.includes(term));
   });
   const heading=collection==='saved'?(q.length?'Search saved guides':'Saved guides'):collection==='recent'?'Recently read':'Search results';
   list.append(Object.assign(node('h2',heading,'guide-library-section-title'),{tabIndex:-1}));
   if(matches.length)list.append(add(node('div',null,'guide-library-book'),...matches.map(row)));
   else list.append(node('p',q.length?'No matching guides. Try a shorter search or choose Browse.':collection==='recent'?'Open a Loom guide to pick up where you left off.':'No saved guides yet. Open any guide to bookmark it.','guide-library-empty'));
   status.textContent=matches.length+(matches.length===1?' guide found.':' guides found.');
  }else{
   status.textContent='';
   const browse=node('h2','Browse topics','guide-library-section-title');browse.id='guide-browse-title';
   const jumps=node('div',null,'guide-shelf-jumps');jumps.setAttribute('role','group');jumps.setAttribute('aria-label','Jump to a topic');
   const shelves=node('div',null,'guide-shelves');
   const available=allGuides();
   const formats=['Research','Book summaries'];
   const ordered=[...new Set([...topics.filter(topic=>!formats.includes(topic)),...available.map(g=>g.topic).filter(topic=>!formats.includes(topic)),...formats])];
   for(const topic of ordered){
    const entries=available.filter(g=>g.topic===topic);
    if(!entries.length)continue;
    const {section,heading}=shelf(topic,entries);
    const jump=button(topic,()=>{
     heading.focus({preventScroll:true});section.scrollIntoView({block:'start',behavior:motionAllowed()?'smooth':'instant'});
    },'quiet');
    jump.dataset.guideTopic=topic;jump.setAttribute('aria-controls',section.id);
    jump.prepend(floralIcon(guideMotifs[entries[0]?.id]||'guides'));
    jumps.append(jump);shelves.append(section);
   }
   list.append(featured(),browse,jumps,shelves,readingPaths());
   for(const {track} of shelfViews){const offset=shelfOffsets.get(track.dataset.guideShelf);if(offset)track.scrollLeft=offset}
   queueShelfSync();
  }
  if(focusId){
   const match=[...list.querySelectorAll('[data-guide-id]')].find(el=>el.dataset.guideId===focusId);
   (match||filters.firstChild).focus({preventScroll:true});
  }else if(focusTopic){
   [...list.querySelectorAll('[data-guide-topic]')].find(el=>el.dataset.guideTopic===focusTopic)?.focus({preventScroll:true});
  }
 }

 function scrollResults(focus=false){
  if(focus)list.querySelector('h2')?.focus({preventScroll:true});
  const top=list.getBoundingClientRect().top;
  if(top<80)
   list.scrollIntoView({block:'start',behavior:'instant'});
 }
 function searchChanged(){
  const start=!query.trim();viewState.query=query=input.value;draw();
  if(start&&query.trim())scrollResults();
 }
 input.addEventListener('input',searchChanged);
 input.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&query.trim()){event.preventDefault();scrollResults(true)}
  if(event.key==='Escape'&&query){event.preventDefault();event.stopPropagation();input.value='';searchChanged()}
 });
 shell.addEventListener('loom:bookmarks',()=>{if(collection==='saved')draw()});
 shell.addEventListener('loom:readings',()=>{if(catalogGuides()!==lastCatalog)draw()});
 const size=new ResizeObserver(queueShelfSync);
 size.observe(shell);
 const lifetime=new MutationObserver(()=>{if(!shell.isConnected){size.disconnect();lifetime.disconnect();if(frame)cancelAnimationFrame(frame)}});
 lifetime.observe(main,{childList:true});
 add(head,node('h1','Guides'));add(shell,head,filters,status,list);main.append(shell);draw();
 return {shell,search,input};
}
