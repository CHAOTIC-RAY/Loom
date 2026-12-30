import {shoppingClient,lastBuy,totals,parsePrice,itemKey} from './loom-shopping-model.js';
import {startPartnerForegroundSync} from './loom-partner-sync.js';
import {floralIcon} from './floral-icons.js';
const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const button=(name,onclick,cls='quiet')=>Object.assign(el('button',name,cls),{type:'button',onclick});
const group=(cls,...nodes)=>{const box=el('div','',cls);box.append(...nodes);return box};
let closeShop;
export function shoppingBack(){if(!closeShop)return false;closeShop();return true}
export function showShopping(options){
 if(closeShop)return;
 const trigger=document.activeElement,host=el('dialog','','shop-dialog'),panel=el('section','','shop-panel');
 const heading=el('h1','Shopping list'),caption=el('p','','muted'),main=el('div','','shop-body'),notice=el('p','','shop-status');
 const back=button('',exit,'shop-close');back.setAttribute('aria-label','Close shopping list');back.append(floralIcon('close'));
 heading.id='shop-title';host.setAttribute('aria-labelledby',heading.id);notice.setAttribute('role','status');
 const client=shoppingClient(options);
 const top=group('shop-head',group('',el('p','ERRANDS','eyebrow'),heading,caption),back);
 panel.append(top,notice,main);host.append(panel);document.body.append(host);
 let view,epoch=0,busy=false,editing=false,history=false,sync;
 function exit(){
  if(busy)return;
  if(editing||history){editing=history=false;draw();return}
  sync?.stop();epoch++;host.close();host.remove();closeShop=null;trigger?.focus({preventScroll:true});
 }
 closeShop=exit;host.oncancel=e=>{e.preventDefault();exit()};host.showModal();
 const money=c=>view.cart.currency+' '+(c/100).toFixed(2);
 function start(){
  caption.textContent=client.shared?'Items, prices and stores are shared.':'Private · Saved on this device';
  main.replaceChildren();notice.textContent='Opening list…';refresh();
  if(client.shared)sync=startPartnerForegroundSync(refresh,{initialDelayMs:9000,canRun:()=>!editing&&!busy&&host.open});
 }
 async function refresh(){
  const token=++epoch;
  try{
   const next=await client.read();
   if(token!==epoch||busy||editing)return;
   notice.textContent='';
   if(!view||next.revision!==view.revision){view=next;draw()}
  }catch(error){
   if(token!==epoch)return;
   if(error.code==='expired'){editing=history=false;main.replaceChildren();view=null;sync?.stop()}
   notice.textContent=error.message;notice.append(button('Retry',refresh));
  }
 }
 async function change(action){
  if(busy)return;
  busy=true;epoch++;main.inert=true;notice.textContent='Saving…';
  try{
   view=await client.save(view,action);draw();
  }catch(error){
   notice.textContent=error.message;
   if(error.code==='expired'){editing=history=false;main.replaceChildren();view=null;sync?.stop()}
   if(error.code==='conflict'){
    try{view=await client.read();draw();notice.textContent=error.message}catch{notice.append(button('Reload',()=>{editing=false;refresh()}))}
   }
  }finally{busy=false;main.inert=false;}
 }
 function field(form,label,value='',max=80){
  const input=Object.assign(el('input'),{value,maxLength:max,autocomplete:'off'});
  const wrap=el('label',label,'field');wrap.append(input);form.append(wrap);return input;
 }
 function editor(type,row){
  epoch++;editing=true;notice.textContent='';
  const form=el('form','','shop-form'),buy=type==='buy',currency=type==='currency',adding=type==='add';
  const title=currency?'List currency':buy?row.name:adding?'Add an item':'Edit item';
  form.append(el('h2',title));let first,submit;
  if(currency){
   const code=field(form,'Currency code',view.cart.currency,3);code.required=true;first=code;
   form.append(el('p','Use a three-letter code such as MVR, USD or EUR. Saved prices keep this currency.','muted'));
   submit=()=>({type,currency:code.value.toUpperCase()});
  }else if(buy){
   const last=lastBuy(view.cart,row.name);
   form.append(el('p','Quantity '+row.qty+' · Both details are optional.','muted'));
   const price=field(form,'Price each ('+view.cart.currency+')',row.price===null?'':(row.price/100).toFixed(2),10);
   price.inputMode='decimal';price.placeholder='0.00';first=price;
   const store=field(form,'Store or location',row.store);store.placeholder='Where did you buy it?';
   const line=el('p','','shop-line-total');
   price.oninput=()=>{try{const c=parsePrice(price.value);line.textContent=c===null?'':'Item total · '+money(c*row.qty)}catch{line.textContent=''}};
   price.oninput();form.append(line);
   if(last.price!==null||last.store)form.append(button('Use last purchase · '+[last.price!==null?money(last.price):'',last.store].filter(Boolean).join(' · '),()=>{
    if(last.price!==null)price.value=(last.price/100).toFixed(2);store.value=last.store;price.oninput();
   }));
   submit=()=>({type,id:row.id,price:parsePrice(price.value),store:store.value});
  }else{
   const name=field(form,'Item',row?.name);name.required=true;name.placeholder='e.g. Milk 1 L';first=name;
   const qty=field(form,'Quantity',row?.qty??1,3);qty.type='number';qty.min=1;qty.max=999;qty.required=true;
   const hints=el('div','','shop-hints');form.append(hints);
   function suggest(){
    hints.replaceChildren();
    const key=itemKey(name.value),used=new Set();
    for(const old of view.cart.past){
     const id=itemKey(old.name);
     if(!id.includes(key)||used.has(id))continue;
     used.add(id);const last=lastBuy(view.cart,old.name);
     if(id===key){
      hints.prepend(el('p',[last.price!==null?'Estimated '+money(last.price*(Number(qty.value)||1)):'',last.store].filter(Boolean).join(' · ')));
     }else if(used.size<=5){
      hints.append(button(old.name,()=>{name.value=old.name;suggest();qty.focus()}));
     }
    }
   }
   name.oninput=qty.oninput=suggest;suggest();
   submit=()=>({type,id:row?.id,name:name.value,qty:Number(qty.value)});
  }
  const save=el('button',buy?(row.bought?'Save purchase':'Mark bought'):adding?'Add item':'Save','primary');save.type='submit';
  const error=el('p','','error');error.setAttribute('role','alert');
  form.onsubmit=e=>{e.preventDefault();try{change(submit())}catch(err){error.textContent=err.message}};
  form.append(error,group('shop-actions',button('Cancel',draw),save));

  if(buy&&row.bought)form.append(button('Move back to list',()=>change({type:'undo',id:row.id})));
  if(type==='edit')form.append(button('Remove item',()=>change({type:'remove',id:row.id}),'danger'));
  main.replaceChildren(form);panel.scrollTop=0;first.focus();
 }
 function line(row,old=false){
  const last=row.bought?row:lastBuy(view.cart,row.name);
  const copy=el('span','','shop-copy');
  copy.append(el('strong',row.name+(row.qty>1?' × '+row.qty:'')));
  const details=[old?new Date(row.bought).toLocaleDateString():null,last.store,last.price!==null?(row.bought?'':'Last paid ')+money(last.price)+' each':null].filter(Boolean);
  copy.append(el('small',details.join(' · ')||(row.bought?'No price recorded':'No price yet')));
  const amount=el('strong',last.price===null?'—':(last.price*row.qty/100).toFixed(2),'shop-amount');
  if(old)return group('shop-item',copy,amount);
  const tick=button(row.bought?'✓':'',()=>row.bought?change({type:'undo',id:row.id}):editor('buy',row),'shop-tick');
  tick.setAttribute('aria-label',(row.bought?'Uncheck ':'Buy ')+row.name);tick.setAttribute('aria-pressed',String(!!row.bought));
  const edit=button('',()=>editor(row.bought?'buy':'edit',row),'shop-edit');edit.append(copy,amount);
  return group('shop-item',tick,edit);
 }
 function draw(){
  editing=false;notice.textContent='';main.replaceChildren();
  const cart=view.cart,{items,past}=cart;
  if(history){
   main.append(group('shop-row',el('h2','Purchases'),button('Back to list',()=>{history=false;draw()})));
   const saved=el('section','','shop-archive');
   options.previous?.().then(archives=>{
    if(!saved.isConnected)return;
    for(const prior of archives){
     const rows=[...prior.items,...prior.past];
     if(!rows.length)continue;
     saved.append(el('h2','Earlier shared list'),el('p','Saved on this device · Read only','muted'));
     for(const r of rows)saved.append(group('shop-item',group('shop-copy',el('strong',r.name+' × '+r.qty),el('small',[r.bought?'Bought':'To buy',r.store].filter(Boolean).join(' · '))),el('span',r.price===null?'—':prior.currency+' '+(r.qty*r.price/100).toFixed(2))));
    }
   }).catch(()=>{saved.textContent='Earlier purchases could not be loaded.'});
   if(!past.length)main.append(el('p','Finish a trip to see prices and stores here.','muted'));
   for(const item of past)main.append(line(item,true));
   if(past.length)main.append(button('Clear purchase history',()=>{
    if(confirm(client.shared?'Clear purchase history and estimates for both partners?':'Clear your purchase history and estimates?'))change({type:'clear-history'});
   },'danger'));
   main.append(saved);return;
  }
  const open=items.filter(i=>!i.bought),done=items.filter(i=>i.bought),sum=totals(cart);
  const bill=group('shop-bill',el('p','ESTIMATED REMAINING','shop-label'),el('h2',sum.unknown===open.length&&sum.unknown?'—':money(sum.remaining)));
  bill.append(el('p',open.length+' to buy'+(sum.unknown?' · '+sum.unknown+' without a price':'')+(open.length&&!sum.unknown?' · Based on last prices':'')));
  if(done.length)bill.append(el('p','Spent '+money(sum.spent)+(sum.unpriced?' · '+sum.unpriced+' unpriced':''),'shop-spent'));
  if(done.length&&open.length)bill.append(el('p','Estimated trip total · '+money(sum.spent+sum.remaining)+(sum.unknown+sum.unpriced?' + unpriced items':'')));
  if(!past.length&&!done.some(i=>i.price!==null))bill.append(button(cart.currency,()=>editor('currency'),'shop-currency'));
  main.append(bill,group('shop-row',button('History',()=>{history=true;draw()}),button('+ Add item',()=>editor('add'),'primary')));
  if(!items.length)main.append(el('h2',past.length?'Ready for the next trip?':'What do you need?'),el('p','Tick items as you shop. Add a price and store to estimate your next trip.','muted'));
  for(const row of open)main.append(line(row));
  if(done.length){
   main.append(el('h2','Bought · '+done.length));
   for(const row of done)main.append(line(row));
   main.append(button('Finish trip',()=>{if(confirm('Move bought items to purchase history? Unchecked items stay on the list.'))change({type:'finish'})},'primary shop-finish'));
  }
  if(past.length){
   const seen=new Set(items.map(i=>itemKey(i.name))),picks=group('shop-hints');
   for(const i of past){
    const k=itemKey(i.name);
    if(seen.has(k))continue;
    seen.add(k);
    picks.append(button('+ '+i.name,()=>change({type:'add',name:i.name,qty:i.qty})));
    if(picks.childElementCount===6)break;
   }
   if(picks.childElementCount)main.append(el('h2','Buy again'),picks);
  }
 }
 start();
}
