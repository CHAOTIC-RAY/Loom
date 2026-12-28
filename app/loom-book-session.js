import {decorateTypewriter} from './loom-typewriter.js';
import {books,templates,bookName,splitWriting} from './loom-book-templates.js';
import {emptyPage,hasContent,pagesOf,bundlePages,prompts} from './loom-book-model.js';
import {pickPhoto,notebookPhoto} from './loom-photo-input.js';

export function writingSession({initial,requested,el,action,change,report,live,question,starter,customBooks}){
 const pages=pagesOf(initial),root=el('div',null,'session-pages');
 const add=el('select'),options=el('div',null,'book-inserts');
 const total=el('small','','muted');
 add.setAttribute('aria-label','Add another template');
 add.append(new Option('+ Add another template',''),new Option('Custom heading…','custom'),new Option('Free writing','free'));
 for(const book of books){
  const group=Object.assign(el('optgroup'),{label:book.title});
  for(const t of templates.filter(t=>t.book===book.title))group.append(new Option(t.title,t.id));
  add.append(group);
 }
 options.append(add,total);
 const names=()=>new Set([...books.map(b=>b.title),...customBooks,...pages.map(bookName)]);
 function append(book,template){
  if(pages.flatMap(expand).filter(hasContent).length>=12){report(Error('You can write up to 12 pages per day.'));paint();return}
  if(pages.length===1&&!hasContent(pages[0])&&!pages[0].template)pages.pop();
  pages.push({...emptyPage(),book,...(template?{template:template.id}:{})});
  paint(pages.length-1);
 }
 add.onchange=()=>{
  const value=add.value;add.value='';
  if(!value)return;
  const template=templates.find(t=>t.id===value);
  append(value==='custom'?'':template?.book,template);
 };
 function expand(page){
  if(page.template||page.prompt||page.book!==undefined)return [page];
  const parts=splitWriting(page.text,customBooks);
  if(!parts)return [page];
  parts[0].photos=page.photos;
  return parts;
 }
 function update(){
  const count=pages.flatMap(expand).filter(hasContent).length;
  total.textContent=count+(count===1?' page':' pages')+' · '+pages.reduce((s,p)=>s+p.text.length,0)+' / 6000';
  add.disabled=pages.length>=12;
  starter.hidden=pages.length!==1||hasContent(pages[0])||!!pages[0].template||!!pages[0].prompt||pages[0].book!==undefined;
 }
 function paint(focus){
  root.replaceChildren();
  pages.forEach((page,i)=>{
   const section=el('section',null,'session-section');
   const template=templates.find(t=>t.id===page.template);
   const header=el('div',null,'session-heading');
   const label=el('label',null,'book-prompt'),select=el('select');
   label.append(el('span','Book for page '+(i+1)),select);
   for(const title of names())select.append(new Option(title,title));
   select.append(new Option('Custom heading…',''));
   select.value=page.book===''?'':bookName(page);
   const custom=Object.assign(el('input'),{placeholder:'Name your book',maxLength:48,hidden:!!select.value});
   custom.setAttribute('aria-label','Custom heading for page '+(i+1));
   label.append(custom);
   select.onchange=()=>{
    custom.hidden=!!select.value;
    page.book=select.value||custom.value.trim();
    if(!select.value)custom.focus();
    changed();
   };
   custom.oninput=()=>{page.book=custom.value.trim();changed()};
   header.append(label);
   if(pages.length>1)header.append(action('Remove',()=>{
    if(hasContent(page)&&!confirm('Remove this page from today’s writing? Your partner keeps the previous version until you share again.'))return;
    pages.splice(i,1);paint();changed();
   }));
   const picker=el('select');picker.setAttribute('aria-label',i?'Writing template '+(i+1):'Writing template');
   prompts.forEach((text,index)=>picker.append(new Option(text,index)));
   for(const book of books){
    const group=Object.assign(el('optgroup'),{label:book.title});
    for(const t of templates.filter(t=>t.book===book.title))group.append(new Option(t.title,t.id));
    picker.append(group);
   }
   picker.value=page.template||String(page.prompt);
   picker.onchange=()=>{
    const t=templates.find(t=>t.id===picker.value);
    delete page.template;page.prompt=t?0:Number(picker.value);
    if(t)page.template=t.id;
    if(books.some(b=>b.title===bookName(page))||page.book===undefined)page.book=t?.book||bookName({prompt:page.prompt});
    paint(i);changed();
   };
   const field=el('label',null,'book-prompt');field.append(el('span','Template'),picker);
   section.append(field,header);
   if(template)section.append(el('p',template.points.join('  ·  '),'session-hint'));
   if(page.prompt)section.append(el('p',prompts[page.prompt],'book-prompt-text'));
   if(!i)section.append(starter);
   const notes=Object.assign(el('textarea'),{rows:3,maxLength:1800,value:page.text,placeholder:template?'• '+template.points.join('…\n• ')+'…':'One moment I want to remember with you…'});
   notes.setAttribute('aria-label',i?'My note '+(i+1):'My daily note');
   const destinations=el('p','','session-destinations');
   destinations.setAttribute('role','status');
   const free=!template&&!page.prompt&&page.book===undefined;
   const hint=el('p','End each heading with a colon or start it with #. Your points go into that book.','session-hint');
   const quick=el('div',null,'book-inserts');
   if(free){
    notes.maxLength=6000;
    notes.placeholder='Gratitude:\n• You saved the last mango for me\n\nDreams:\n• Take the sunset ferry together';
    const heading=action('+ Heading',()=>{
     if(notes.value&&!splitWriting(notes.value,customBooks))notes.value='# Our days\n'+notes.value;
     notes.value+=(notes.value?'\n\n':'')+'# ';notes.oninput();notes.focus();
    });
    quick.append(heading);
    section.append(hint);
   }
   function showDestinations(){
    const parts=expand(page),split=parts[0]!==page;
    header.hidden=field.hidden=split;hint.hidden=split;
    destinations.hidden=!split;
    destinations.textContent=split?'Filing in '+parts.map(p=>p.book).join(' · '):'';
    notes.classList.toggle('session-bulk',free);
   }
   function changed(){showDestinations();update();change()}
   showDestinations();
   notes.oninput=()=>{page.text=notes.value;changed()};
   const point=()=>{
    const prefix=notes.value?'\n• ':'• ';
    if(notes.value.length+prefix.length<=1800){notes.value+=prefix;notes.oninput()}
    notes.focus();notes.setSelectionRange(notes.value.length,notes.value.length);
   };
   notes.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey&&notes.selectionStart===notes.value.length&&/(^|\n)• .+$/u.test(notes.value)){e.preventDefault();point()}
   };
   if(!i)starter.querySelector('button').onclick=()=>{
    if(!live()||notes.value)return;
    notes.value=question.textContent+'\n\n';notes.oninput();notes.focus();
   };
   const controls=el('div',null,'book-inserts'),photos=el('div',null,'book-photos');
   controls.append(...quick.children,action('+ Point',point),action('Add photo',()=>pickPhoto(source=>{
    if(!live()||!pages.includes(page))return;
    if(pages.reduce((n,p)=>n+p.photos.length,0)>=2){report(Error('Two photos per day. Remove one to add another.'));return}
    page.photos.push(notebookPhoto(source));paint();changed();
   },report)));
   page.photos.forEach((src,j)=>{
    const figure=el('figure');
    figure.append(Object.assign(el('img'),{src,alt:'Photo '+(j+1)}),action('Remove photo',()=>{page.photos.splice(j,1);paint();changed()}));
    photos.append(figure);
   });
   section.append(notes,destinations,photos,controls);decorateTypewriter(notes);root.append(section);
   if(i===focus)requestAnimationFrame(()=>{if(section.isConnected)(custom.hidden?notes:custom).focus()});
  });
  update();
 }
 if(requested&&requested.index===undefined)append(requested.book,requested.template);
 else paint(requested?.index);
 return {root,options,read(){
  if(pages.some(p=>p.book===''&&hasContent(p)))throw Error('Give your custom book a heading to save this page.');
  const filled=pages.flatMap(expand).filter(hasContent);
  return bundlePages(filled.length?filled:[emptyPage()]);
 },restore(draft){pages.splice(0,pages.length,...pagesOf(draft));paint();change()}};
}
