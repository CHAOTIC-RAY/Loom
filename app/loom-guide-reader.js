import {floralIcon} from './floral-icons.js';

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
 const backButton=add(button('',back,'quiet loom-guide-reader-back'),floralIcon('next'),node('span','Back'));
 backButton.setAttribute('aria-label','Back from guide');
 const header=add(node('header',null,'loom-guide-reader-bar'),
  add(node('div',null,'loom-guide-reader-bar-inner'),backButton,node('span','Loom Guides','eyebrow loom-guide-reader-brand'),bookmark));
 const article=node('article',null,'loom-guide-reader');article.setAttribute('aria-labelledby',heading.id);
 article.dataset.readingGuide=g.id;
 const intro=add(node('div',null,'loom-guide-reader-intro'),node('p',g.topic,'eyebrow'),heading,node('p',g.short,'loom-guide-reader-lead'),
  node('p','Source: '+(g.publisher||'Official reference')+' · '+(g.status||'Not clinically reviewed'),'loom-guide-reader-reason muted'),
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
  const label=chapters[g.id]?.[i]||(i===0?'Overview':'Reading note '+(i+1));
  const number=node('span',String(i+1).padStart(2,'0'),'loom-guide-reader-number');number.setAttribute('aria-hidden','true');
  points.append(add(node('li',null,'loom-guide-reader-point'),number,
   add(node('div',null,'loom-guide-reader-point-body'),node('h3',label),paragraph)));
 }
 add(body,keyHeading,points);
 const extra=depth?.(g.id);
 if(extra?.sections?.length){
  const further=Object.assign(node('h2','A closer look'),{id:'loom-guide-depth'});
  const group=add(node('section',null,'loom-guide-reader-depth'),further);
  group.setAttribute('aria-labelledby',further.id);
  add(group,...extra.sections.map(s=>add(node('section',null,'loom-guide-reader-deep-section'),
   node('h3',s.title),...(s.paragraphs||[]).map(p=>node('p',p)),
   s.bullets?.length&&add(node('ul',null,'loom-guide-reader-deep-list'),...s.bullets.map(b=>node('li',b))))));
  body.append(group);
 }
 const status=node('p',g.status||'Not clinically reviewed','muted loom-guide-reader-review');
 const publisher=g.publisher||'Official reference';
 const sources=add(node('section',null,'loom-guide-reader-sources'),node('h2','Sources and review'),status,
  node('p','Educational information, not clinical advice.','muted'),
  g.sourceChecked&&add(node('p',null,'muted'),node('span','Source checked: '),Object.assign(node('time',g.sourceChecked),{dateTime:g.sourceChecked})),
  add(node('div',null,'loom-guide-reader-source-links'),sourceLink('Read the '+publisher+' source',g.source),
   ...(extra?.sources||[]).filter(s=>s.url!==g.source).map(s=>sourceLink(s.label,s.url))));
 const footer=add(node('footer',null,'loom-guide-reader-end'),finish);
 add(article,hero,body,sources,finish&&footer);
 add(main,header,article);
 return {paragraphs,heading,header};
}
