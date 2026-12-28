import {backArrow} from './floral-icons.js';
import {readingEstimate} from './loom-guide-progress.js';

let textScale='1';
function readingSize({article,node,add}){
 const select=node('select');select.setAttribute('aria-label','Reading text size');
 for(const [label,scale] of [['Default','1'],['Large','1.18'],['Larger','1.36']])
  select.append(Object.assign(node('option',label),{value:scale}));
 select.value=textScale;
 const label=node('span','Aa');label.setAttribute('aria-hidden','true');
 const apply=()=>{
  textScale=select.value;
  article.style.setProperty('--guide-scale',textScale);
  label.style.fontSize=Number(textScale)*1.12+'rem';
 };
 select.addEventListener('change',apply);apply();
 return add(node('label',null,'guide-size-select'),label,select);
}

// These headings organize the original bundled paragraphs without changing any clinical wording.
const chapters={
 'cycle-days':['How cycle days are counted','If you edit a date'],
 flow:['Describe the flow in your own words','What to note for a clinical conversation'],
 products:['How period products differ','Using your chosen product'],
 changes:['What your recorded dates can tell you','When to bring changes up'],
 cramps:['What to record about pain','When to get advice'],
 comfort:['Options to consider','When discomfort keeps interrupting your day'],
 heavy:['What to record about heavier flow','What to discuss with a clinician'],
 combined:['What the combined pill is','Finding instructions for your own pack'],
 mini:['What the mini pill is','Finding instructions for your own pack'],
 'pill-record':['What your saved pill record means','Where to find dosing advice'],
 bleeding:['How Loom records bleeding in pill mode','Where to look for advice'],
 journal:['Start with one observation','Review or edit your journal'],
 questions:['Preparing for the conversation','Choosing what to share'],
 intimacy:['Talking about comfort','Finding support'],
 fertility:['What a period record can and cannot show','Where to learn more']
};

/** Render the guide as a reading page, never as a dialog. */
export function renderGuideReader({main,node,add,button,sourceLink,guide:g,back,bookmark,finish,reason,diagram,depth}){
 const heading=Object.assign(node('h1',g.title,'loom-guide-reader-title'),{id:'loom-guide-title',tabIndex:-1});
 const backButton=backArrow(button,back,'Back from guide','loom-guide-reader-back');
 const header=add(node('header',null,'loom-guide-reader-bar'),
  add(node('div',null,'loom-guide-reader-bar-inner'),backButton,node('span','Loom Guides','eyebrow loom-guide-reader-brand'),bookmark));
 const article=node('article',null,'loom-guide-reader');article.setAttribute('aria-labelledby',heading.id);
 bookmark.before(readingSize({article,node,add}));
 article.dataset.readingGuide=g.id;
 const kind=g.kind==='research'?'Research explainer':g.kind==='book'?'Book summary':g.topic;
 const intro=add(node('div',null,'loom-guide-reader-intro'),add(node('div',null,'guide-intro-meta'),node('p',kind,'eyebrow'),node('span',readingEstimate(g),'muted')),heading,node('p',g.short,'loom-guide-reader-lead'),
  g.bookAuthor&&node('p',[g.bookAuthor,g.bookYear,g.edition].filter(Boolean).join(' \u00b7 '),'loom-guide-reader-author'),
  // References live in the Sources panel rather than the guide introduction.
  reason&&node('p',reason,'loom-guide-reader-reason muted'));
 const art=diagram?.(g);
 const hero=add(node('section',null,'loom-guide-reader-hero'+(art?' has-diagram':'')),intro,art);
 const body=node('section',null,'loom-guide-reader-main');
 const keyHeading=Object.assign(node('h2','Key points'),{id:'loom-guide-key-points'});
 body.setAttribute('aria-labelledby',keyHeading.id);
 const points=node('ul',null,'loom-guide-reader-points');points.setAttribute('role','list');
 const paragraphs=[];
 for(const [i,text] of g.body.entries()){
  const paragraph=node('p',text,'loom-guide-core-paragraph');
  paragraph.dataset.guideParagraph=String(i);
  paragraphs.push(paragraph);
  const label=g.headings?.[i]||chapters[g.id]?.[i]||(i===0?'Overview':'Reading note '+(i+1));
  const number=node('span',String(i+1).padStart(2,'0'),'loom-guide-reader-number');number.setAttribute('aria-hidden','true');
  points.append(add(node('li',null,'loom-guide-reader-point'),number,
   add(node('div',null,'loom-guide-reader-point-body'),node('h3',label),paragraph)));
 }
 add(body,keyHeading,points);
 const extra=depth?.(g.id);
 if(extra?.sections?.length){
  const further=Object.assign(node('h2','A closer look'),{id:'loom-guide-depth'});
  const group=add(node('section',null,'loom-guide-reader-depth'),further);
  const contents=node('nav',null,'loom-guide-reader-contents');contents.setAttribute('aria-label','In this guide');
  const items=node('ul');
  group.setAttribute('aria-labelledby',further.id);
  for(const [i,s] of extra.sections.entries()){
   const chapter=Object.assign(node('h3',s.title),{id:'guide-chapter-'+(i+1),tabIndex:-1});
   const detail=add(node('section',null,'loom-guide-reader-deep-section'),chapter,
    ...(s.paragraphs||[]).map(p=>node('p',p)),
    s.bullets?.length&&add(node('ul',null,'loom-guide-reader-deep-list'),...s.bullets.map(b=>node('li',b))));
   detail.dataset.guideParagraph=String(paragraphs.length);paragraphs.push(detail);
   const jump=button(s.title,()=>{chapter.focus({preventScroll:true});chapter.scrollIntoView({block:'start'})},'quiet');
   jump.setAttribute('aria-controls',chapter.id);items.append(add(node('li'),jump));
   group.append(detail);
  }
  body.prepend(add(contents,node('strong','In this guide'),items));
  body.append(group);
 }
 const status=node('p',g.status||'Not clinically reviewed','muted loom-guide-reader-review');
 const publisher=g.publisher||'Official reference';
 const primary={label:g.kind==='book'?'Book and publisher details':g.kind==='research'?'Read the original publication':'Read the '+publisher+' source',url:g.source};
 const links=new Map([primary,...(g.sources||[]),...(extra?.sources||[])].filter(entry=>entry.url).map(entry=>[entry.url,entry.label]));
 const sources=add(node('details',null,'loom-guide-reader-sources'),
  node('summary','Sources and review','loom-guide-reader-sources-title'),
  add(node('div',null,'loom-guide-reader-sources-body'),status,
   node('p','Educational information, not clinical advice.','muted'),
   g.sourceChecked&&add(node('p',null,'muted'),node('span','Source checked: '),Object.assign(node('time',g.sourceChecked),{dateTime:g.sourceChecked})),
   add(node('div',null,'loom-guide-reader-source-links'),...[...links].map(([url,label])=>sourceLink(label,url)))));
 const footer=add(node('footer',null,'loom-guide-reader-end'),finish);
 add(article,hero,body,sources,finish&&footer);
 add(main,header,article);
 return {paragraphs,heading,header};
}
