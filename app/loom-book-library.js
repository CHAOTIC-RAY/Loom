import {books,templates,bookName} from './loom-book-templates.js';
import {dateKey,pretty} from './model.js';
import {bookStorage} from './storage.js';
import {pagesOf,hasContent,linkedBookScopes} from './loom-book-model.js';

export function libraryView({role,scope,content,el,action,sticker,pageView,live,write,customBooks}){
 let book='',query='',author='',generation=0;
 const custom=customBooks;
 const titleFor=page=>templates.find(t=>t.id===page.template)?.title;
 const input=Object.assign(el('input'),{type:'search',placeholder:'Search your pages'});
 input.setAttribute('aria-label',input.placeholder);
 const menu=el('select');menu.setAttribute('aria-label','Written by');
 menu.append(new Option('Both of us',''),new Option('Me',role),new Option('Partner',role==='owner'?'partner':'owner'));
 const canvas=el('div',null,'shelf-body');
 const filters=el('div',null,'book-filters');filters.append(input,menu);
 const add=el('form',null,'shelf-add');
 const name=Object.assign(el('input'),{maxLength:48,placeholder:'Book title',required:true});
 name.setAttribute('aria-label','Book title');
 const create=el('button','Start book','primary');
 add.append(name,create);
 const toggle=action('+ New book',()=>{add.hidden=!add.hidden;if(!add.hidden)name.focus()});
 const head=el('div',null,'shelf-head');
 const heading=el('h2','Our books');
 head.append(heading,toggle);
 const back=action('All books',()=>open(''));
 let entries=[];
 function open(title){
  book=title;query=input.value='';author=menu.value='';add.hidden=true;
  render();content.closest('.daily-book').scrollTop=0;heading.focus({preventScroll:true});
 }
 add.onsubmit=e=>{
  e.preventDefault();const value=name.value.trim();if(!value)return;
  const title=[...titles()].find(t=>t.toLowerCase()===value.toLowerCase())||value;
  custom.add(title);name.value='';open(title);
 };
 input.oninput=()=>{query=input.value.trim().toLowerCase();render()};
 menu.onchange=()=>{author=menu.value;render()};
 const titles=()=>new Set([...custom,...entries.map(e=>bookName(e.page)),...books.map(b=>b.title)]);
 function render(){
  heading.textContent=book||'Our books';heading.tabIndex=-1;
  head.replaceChildren(heading,book?back:toggle);
  canvas.replaceChildren();
  if(!book&&!query&&!author){
   const grid=el('div',null,'shelf-grid');
   for(const title of titles()){
    const items=entries.filter(e=>bookName(e.page)===title);
    const cover=books.find(b=>b.title===title)||{color:'#eadff6',sticker:'together-love-note'};
    const button=action('',()=>open(title),'shelf-cover');
    button.style.setProperty('--cover',cover.color);
    button.append(el('strong',title),sticker(cover.sticker),el('span',items.length===1?'1 page':items.length+' pages'));
    grid.append(button);
   }
   canvas.append(grid);return;
  }
  if(book){
   const controls=el('div',null,'shelf-writing');
   controls.append(action('+ Write a page',()=>write(book),'primary'));
   const start=el('details',null,'shelf-templates');
   start.append(el('summary','Choose a template'));
   for(const t of templates.filter(t=>t.book===book||!books.some(b=>b.title===book))){
    const choice=action(t.title,()=>write(book,t));
    choice.append(el('small',t.points.join(' · ')));start.append(choice);
   }
   controls.append(start);canvas.append(controls);
  }
  const results=entries.filter(({page,by})=>(!book||bookName(page)===book)&&(!author||by===author)&&
    [bookName(page),titleFor(page),page.text].join(' ').toLowerCase().includes(query));
  if(!results.length){
   canvas.append(el('p',query||author?'No pages match. Try a different search or author.':'Your first page will start this book. Add a template or write freely.','muted'));return;
  }
  let month;
  for(const {page,date,by,link,index,dirty} of results){
   if(month!==date.slice(0,7)){
    month=date.slice(0,7);canvas.append(el('h3',pretty(date,{month:'long',year:'numeric'}),'book-month'));
   }
   const mine=by===role,article=pageView((mine?'Me':'Partner')+' · '+pretty(date,{weekday:'short',day:'numeric',month:'short'}),page,by,dirty);
   if(link!==scope)article.prepend(el('small','Before reconnecting · Read only','muted'));
   if(mine&&link===scope&&date===dateKey())article.append(action('Edit page',()=>write(bookName(page),null,index)));
   canvas.append(article);
  }
 }
 async function refresh(reset=false){
  const token=++generation;
  if(reset){entries=[];content.replaceChildren(head,add,filters,canvas);open('')}
  const scopes=await linkedBookScopes(bookStorage,role,scope);
  const ids=await bookStorage(role),rows=[];
  for(const id of ids.sort((a,b)=>b.split(':')[1].localeCompare(a.split(':')[1]))){
   const [link,key]=id.split(':'),date=key.slice(0,10),by=key.slice(11);
   if(!scopes.has(link)||date>dateKey())continue;
   const row=await bookStorage(role,id);
   if(!live()||token!==generation)return;
   if(row)pagesOf(row.page).forEach((page,index)=>{
    if(link===scope&&!books.some(b=>b.title===bookName(page)))custom.add(bookName(page));
    if(hasContent(page))rows.push({page,date,by,link,index,dirty:row.dirty});
   });
  }
  if(!live()||token!==generation)return;
  entries=rows;render();
 }
 return {refresh,open};
}
