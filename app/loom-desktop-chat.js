const historyKey='loom-conversation-index-v1';
const capacity=20;
const kinds={guide:'Ask Loom',reflection:'Take a moment'};
const storage=()=>{try{return globalThis.localStorage}catch{return null}};
const idPattern=/^[a-z0-9-]{8,64}$/iu;
const safeRow=row=>row&&typeof row.id==='string'&&idPattern.test(row.id)&&Object.hasOwn(kinds,row.kind)&&
 Number.isSafeInteger(row.opened)&&row.opened>0&&row.opened<=8640000000000000
 ?{id:row.id,kind:row.kind,opened:row.opened}:null;

export function readLoomConversationHistory(local=storage()){
 try{
  const raw=local?.getItem(historyKey);
  if(!raw||raw.length>11000)return [];
  const data=JSON.parse(raw);
  if(data?.version!==1||!Array.isArray(data.items)||data.items.length>capacity)return [];
  return data.items.map(safeRow).filter(Boolean);
 }catch{return []}
}

export function recordLoomConversation({id,kind},{local=storage(),now=Date.now()}={}){
 const row=safeRow({id,kind,opened:now});
 if(!local||!row)return false;
 try{
  const prior=readLoomConversationHistory(local);
  const existing=prior.find(entry=>entry.id===id);
  if(existing)return true;
  local.setItem(historyKey,JSON.stringify({version:1,items:[row,...prior].slice(0,capacity)}));
  return true;
 }catch{return false}
}

export function clearLoomConversationHistory(local=storage()){
 try{local?.removeItem(historyKey);return !local?.getItem(historyKey)}catch{return false}
}

export function mountConversationHistory({node,add,button,state,getData,reopen,startNew,onClear,expanded}){
 const rail=node('aside',null,'loom-desktop-conversations');rail.id='loom-desktop-conversation-history';
 const heading=node('h2','Conversations');heading.id='loom-conversations-label';
 rail.setAttribute('aria-labelledby',heading.id);
 const content=node('div',null,'loom-conversation-list-content');
 const status=node('p','','muted loom-conversation-history-status');status.setAttribute('role','status');
 add(rail,heading,content,status);
 rail.hidden=!expanded&&!state.historyOpen;
 let confirming=false;
 const displayDate=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'});
 function draw(){
  content.replaceChildren();
  const {settings}=getData();
  if(settings.demo){
   content.append(node('p','Conversation history is not available in sample mode.','muted'));return;
  }
  if(settings.discreet&&!state.historyRevealed){
   add(content,node('p','Discreet Home is on. This list is hidden and new chats are not added.','muted'),
    button('Show conversation list for this visit',()=>{state.historyRevealed=true;draw();content.querySelector('button')?.focus()},'quiet'));
   return;
  }
  const items=readLoomConversationHistory();
  add(content,node('p','Only the date and type are kept here. Messages and replies are not saved.','muted'),
   button('New conversation',startNew,'quiet loom-conversation-start'));
  if(items.length===0){
   content.append(node('p','No past conversations on this device.','muted'));return;
  }
  const list=node('div',null,'loom-conversation-list');
  for(const entry of items){
   const title=kinds[entry.kind],date=displayDate.format(entry.opened);
   const action=button('',()=>reopen(entry),'quiet loom-conversation-item');
   action.dataset.conversationId=entry.id;
   if(entry.id===state.conversationId)action.setAttribute('aria-current','true');
   action.setAttribute('aria-label','Reopen '+title+', '+date);
   add(action,node('strong',title),node('span',date,'muted'));
   list.append(action);
  }
  content.append(list);
  if(!confirming){
   content.append(button('Clear conversation list',()=>{confirming=true;draw();content.querySelector('[data-history-confirm]')?.focus()},'quiet'));
   return;
  }
  const confirm=button('Clear on this device',()=>{
   if(clearLoomConversationHistory()){
    confirming=false;onClear?.();draw();status.textContent='Conversation list cleared.';
   }else status.textContent='Could not clear the conversation list on this device.';
  },'quiet');
  confirm.dataset.historyConfirm='';
  add(content,node('p','Clear these entries? Your journal, bookmarks, and reading progress will stay.','muted'),
   add(node('div',null,'toolbar'),confirm,button('Cancel',()=>{confirming=false;draw()},'quiet')));
 }
 draw();
 return rail;
}
