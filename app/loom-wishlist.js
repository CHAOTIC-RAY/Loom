import {startPartnerForegroundSync} from './loom-partner-sync.js';
import {wishCategories} from './loom-wishlist-model.js';
import {floralIcon} from './floral-icons.js';
const el=(tag,text='',className='')=>Object.assign(document.createElement(tag),{textContent:text,className});
const btn=(text,onclick,cls='quiet')=>Object.assign(el('button',text,cls),{type:'button',onclick});
let active;
export function wishlistBack(){if(!active)return false;active();return true}
export function showWishlist({role,client,onConnect,onPlan,previousWishes}){
 if(active)return;
 const host=el('dialog','','wish-dialog'),panel=el('section','','wish-panel');
 const trigger=document.activeElement;
 const heading=el('h1','Our wishlist');heading.id='wishlist-heading';
 host.setAttribute('aria-labelledby',heading.id);
 const close=btn('',back,'wish-close');close.setAttribute('aria-label','Close wishlist');close.append(floralIcon('close'));
 const hero=el('header','','wish-hero'),status=el('p','','wish-status'),content=el('div','','wish-content');
 const privacy=el('p',client.connected()?'Shared with your partner':'Connect to start a list together','wish-privacy');
 hero.append(el('p','FOR THE TWO OF US','eyebrow'),heading,privacy,close);
 status.setAttribute('role','status');panel.append(hero,status,content);host.append(panel);
 document.body.append(host);
 let items=[],category='',query='',filter='Open',busy=false,editing=false,dirty=false,loaded=false,reading=false,sync,revision=0;
 const token=crypto.randomUUID();
 function enter(){try{history.pushState({...history.state,loomWishes:token},'')}catch{}}
 function pop(){if(history.state?.loomWishes!==token){if(editing||busy){enter();back()}else leave()}}
 function leave(then){
  sync?.stop();window.removeEventListener('popstate',pop);
  host.close();host.remove();active=null;trigger?.focus({preventScroll:true});
  if(history.state?.loomWishes===token){if(then)window.addEventListener('popstate',then,{once:true});history.back()}
  else then?.();
 }
 function back(){
  if(busy)return;
  if(!editing){leave();return}
  if(!dirty){draw();return}
  const confirm=el('div','','wish-confirm');
  confirm.append(el('p','Discard your changes?'),btn('Keep writing',()=>{confirm.remove();content.querySelector('input')?.focus()}),btn('Discard',()=>draw(),'danger'));
  content.querySelector('.wish-confirm')?.remove();content.prepend(confirm);confirm.querySelector('button').focus();
 }
 function report(message){
  status.textContent=message;
  if(!editing&&!busy&&client.connected())status.append(btn('Refresh',()=>read().catch(()=>{}),'wish-retry'));
 }
 async function read(){
  if(busy||reading||editing)return;
  reading=true;const current=revision;
  try{
   const next=await client.read();
   if(!host.isConnected||current!==revision||editing)return;
   if(!client.connected()){leave();return}
   const changed=!loaded||JSON.stringify(items)!==JSON.stringify(next);
   loaded=true;items=next;status.textContent='';
   if(changed)draw();
  }catch(e){if(current===revision&&!editing&&host.isConnected){if(e.code==='expired'||!client.connected())content.replaceChildren();report(e.message)}throw e}
  finally{reading=false}
 }
 async function change(run,message,target){
  if(busy)return;
  busy=true;revision++;status.textContent='Saving…';content.inert=true;
  try{
   items=await run();filter=target||filter;query='';category='';draw();status.textContent=message;
  }catch(e){busy=false;report(e.message)}
  finally{busy=false;content.inert=false;sync?.wake()}
 }
 function editor(item){
  editing=true;dirty=false;revision++;status.textContent='';
  const form=el('form','','wish-form');
  form.append(el('h2',item?'Edit your wish':'What would you love?'));
  function field(title,key,example,max,type='text'){
   const control=Object.assign(el(type==='textarea'?'textarea':'input'),{placeholder:example,value:item?.[key]||'',name:key,maxLength:max});
   if(type!=='textarea')control.type=type;
   control.autocomplete='off';control.dir='auto';
   const label=el('label',title,'field');label.append(control);form.append(label);return control;
  }
  const title=field('Wish','title','A picnic by the lagoon',100);title.required=true;
  const group=el('select'),groupLabel=el('label','Category','field');
  group.name='category';for(const kind of wishCategories)group.append(new Option(kind,kind));
  group.value=item?.category||category||'Date';groupLabel.append(group);form.append(groupLabel);
  if(!item){
   const examples={Date:'Follow the sunset to a new café',Food:'Bake a cardamom cake',Home:'Start a windowsill herb garden',Gift:'A photo album of our first year',Travel:'An island weekend without a schedule',Place:'Visit a new beach at low tide',Someday:'Write letters to open in five years',Other:'Make a tiny book of our inside jokes'};
   const idea=btn('Suggest an idea',()=>{
    if(!title.value.trim()){title.value=examples[group.value];dirty=true;title.focus()}
    else {title.focus();report('Clear the title first to try an idea.')}
   },'wish-idea');
   groupLabel.append(idea);
  }
  const note=field('Note (optional)','note','What would make it special?',500,'textarea');
  const link=field('Link (optional)','link','https://…',1000,'url');
  const actions=el('div','','wish-actions'),save=el('button',item?'Save changes':'Share wish','primary');
  actions.append(btn('Cancel',back),save);
  form.append(el('p','Your partner can see this once you save it. Either of you can mark it done.','muted'),actions);
  form.oninput=()=>{dirty=true;status.textContent=''};
  form.onsubmit=e=>{
   e.preventDefault();const draft={category:group.value,title:title.value.trim(),note:note.value.trim(),link:link.value.trim()};
   if(!draft.title){title.focus();report('Give your wish a title.');return}
   if(draft.link){
    try{const url=new URL(draft.link);if(url.protocol!=='https:'||url.username||url.password)throw Error()}
    catch{link.focus();report('Use a public HTTPS link without sign-in details.');return}
   }
   change(()=>item?client.edit(item,draft):client.add(draft),item?'Wish updated.':'Shared with your partner.',item?filter:'Open');
  };
  if(item){
   const remove=btn('Delete wish',()=>{
    const warning=el('div','','wish-confirm');
    warning.append(el('p','Remove this wish for both of you?'),btn('Keep',()=>warning.replaceWith(remove)),btn('Delete',()=>change(()=>client.remove(item),'Wish deleted.'),'danger'));
    remove.replaceWith(warning);warning.querySelector('button').focus();
   },'wish-delete');form.append(remove);
  }
  content.replaceChildren(form);host.scrollTop=0;title.focus({preventScroll:true});
 }
 function draw(){
  dirty=false;editing=false;status.textContent='';content.replaceChildren();sync?.wake();
  const bar=el('div','','wish-bar'),add=btn('+ Add wish',()=>editor(null),'primary');
  for(const tab of ['Open','Done']){
   const b=btn(tab+' '+items.filter(item=>item.done===(tab==='Done')).length,()=>{filter=tab;query='';category='';draw();content.querySelector('[aria-pressed=true]').focus({preventScroll:true})},'wish-tab');
   b.setAttribute('aria-pressed',String(tab===filter));bar.append(b);
  }
  bar.append(add);content.append(bar);
  const list=el('ul','','wish-list');
  const visible=items.filter(i=>i.done===(filter==='Done'));
  const find=Object.assign(el('input'),{type:'search',placeholder:'Find a wish',value:query,autocomplete:'off',maxLength:100});
  find.setAttribute('aria-label','Search this wishlist');
  const kinds=el('select');kinds.setAttribute('aria-label','Filter wishes by category');
  kinds.append(new Option('All categories',''));
  for(const name of wishCategories)if(visible.some(i=>(i.category||'Other')===name))kinds.append(new Option(name,name));
  kinds.value=category;if(!kinds.value)category='';
  const tools=el('div','','wish-search');tools.append(find,kinds);
  const none=el('p','No wishes match these filters.','muted');
  const apply=()=>{
   let count=0;for(const [i,row] of Array.from(list.children).entries()){
    const item=visible[i];
    row.hidden=!!(category&&(item.category||'Other')!==category)||![item.title,item.note,item.link].join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
    if(!row.hidden)count++;
   }
   none.hidden=count>0;
  };
  find.oninput=()=>{query=find.value;apply()};kinds.onchange=()=>{category=kinds.value;apply()};
  if(visible.length>2||category||query)content.append(tools,none);
  for(const item of visible){
   const row=el('li','','wish-item'),copy=el('div','','wish-copy'),mine=item.author===role;
   const toggle=btn(item.done?'✓':'',()=>change(()=>client.toggle(item),item.done?'Moved back to Open.':'Moved to Done.'),'wish-check');
   toggle.setAttribute('aria-label',(item.done?'Reopen ':'Mark done: ')+item.title);
   toggle.setAttribute('aria-pressed',String(item.done));
   copy.append(el('span',(mine?'You':'Partner')+' · '+(item.category||'Other'),'eyebrow'),el('h2',item.title));
   if(item.note)copy.append(el('p',item.note,'muted'));
   if(item.link){
    const url=new URL(item.link);
    if(url.protocol==='https:'&&!url.username&&!url.password){
     const a=Object.assign(el('a',url.hostname+' ↗'),{href:url.href,target:'_blank',rel:'noopener noreferrer'});
     if(window.LoomAndroid)a.onclick=e=>{e.preventDefault();window.LoomAndroid.openSource(url.href)};
     copy.append(a);
    }
   }
   if(onPlan&&!item.done&&['Date','Place','Food','Travel'].includes(item.category)){
    copy.append(btn('Plan a date →',()=>leave(()=>onPlan({title:Array.from(item.title).slice(0,80).join('')})),'wish-plan'));
   }
   row.append(toggle,copy);
   if(mine){const edit=btn('Edit',()=>editor(item),'wish-edit');edit.setAttribute('aria-label','Edit '+item.title);row.append(edit)}
   list.append(row);
  }
  apply();if(list.children.length)content.append(list);
  else content.append(el('h2',filter==='Open'?'What should we do together?':'A place for wishes you’ve made happen.','wish-empty'),el('p',filter==='Open'?'Add a date idea, a place to visit or a little gift.':'Mark an open wish done to see it here.','muted'));
  if(previousWishes){
   const archive=el('details','','wish-archive');
   archive.append(el('summary','Before reconnecting'),el('p','Saved on this device. Only you can see this copy.','muted'));
   previousWishes().then(rows=>{
    if(!bar.isConnected||!rows.length||!client.connected())return;
    for(const row of rows){
     const card=el('div','','wish-copy');
     card.append(el('span',row.done?'Done':'Open','eyebrow'),el('h2',row.title));
     if(row.note)card.append(el('p',row.note));
     archive.append(card);
    }
    content.append(archive);
   }).catch(()=>{});
  }
  content.append(el('p','After expiry, reconnect with the same partner to see saved wishes on this device. Disconnecting clears the saved copy.','muted wish-retention'));
 }
 active=back;host.oncancel=e=>{e.preventDefault();back()};
 host.showModal();enter();window.addEventListener('popstate',pop);
 if(!client.connected()){
  content.append(el('h2','Start a list together'),el('p','Save date ideas, little gifts and places to visit. Both of you can add wishes and check them off.','muted'),
   el('p','Review what linking shares before connecting. Your private notebook stays separate.','muted'),btn('Review partner connection',()=>leave(onConnect),'primary'));
 }else{
  status.textContent='Opening your wishes…';
  sync=startPartnerForegroundSync(read,{canRun:()=>host.isConnected&&!editing&&!busy,minMs:15000});
  if(navigator.onLine===false)report('Connect to the internet to see shared wishes.');
 }
}
