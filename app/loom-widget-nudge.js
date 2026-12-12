const day=86_400_000;
export function recentPartnerNudge(rows,now=Date.now()){
 return (Array.isArray(rows)?rows:[]).find(row=>row?.kind==='nudge'&&row.direction==='received'&&
  Number.isSafeInteger(row.createdAt)&&row.createdAt>0&&now>=row.createdAt&&now-row.createdAt<day)||null;
}
export function nudgeCanSend({confirmed,current,online}){
 return confirmed===true&&current===true&&online!==false;
}
export function createNudgeReceiver({doc,role,animate}){
 const card=doc.createElement('div');card.className='loom-nudge-received';
 if(animate)card.dataset.wave='true';
 const avatar=doc.createElement('img');avatar.alt='';avatar.width=52;avatar.height=52;avatar.decoding='async';
 avatar.src=new URL(role==='partner'?'./assets/velvet-bud-forward.png':'./assets/peony.webp',import.meta.url).href;
 const hand=doc.createElement('span');hand.className='loom-nudge-wave';hand.textContent='👋';hand.setAttribute('aria-hidden','true');
 const avatarBox=doc.createElement('span');avatarBox.className='loom-nudge-avatar';avatarBox.setAttribute('aria-hidden','true');avatarBox.append(avatar,hand);
 const copy=doc.createElement('p');copy.textContent='Your partner is thinking of you.';
 card.append(avatarBox,copy);return card;
}

export function createNudgeSheet({doc,canSend,send,onSent,onClose}){
 let sending=false,ended=false;
 const button=(text,cls)=>{const b=doc.createElement('button');b.type='button';b.textContent=text;b.className=cls;return b;};
 const dialog=doc.createElement('dialog');dialog.className='loom-connected-envelope loom-nudge-sheet';
 dialog.setAttribute('aria-label','Thinking of you');
 const title=doc.createElement('h3');title.textContent='Thinking of you';
 const copy=doc.createElement('p');copy.textContent='Send a little wave. No read receipt and no need to reply.';
 const status=doc.createElement('p');status.className='muted loom-nudge-status';status.setAttribute('role','status');
 const actions=doc.createElement('div');actions.className='loom-nudge-actions';
 const cancel=button('Cancel','quiet'),confirm=button('Send nudge','primary');
 confirm.addEventListener('click',async event=>{
  if(sending||ended||!dialog.open)return;
  // A deep link can open this sheet; only a trusted tap or keyboard click can send.
  if(!event.isTrusted)return;
  const current=canSend();
  const online=doc.defaultView?.navigator?.onLine;
  if(!nudgeCanSend({confirmed:true,current,online})){
   status.textContent=current?'You’re offline. Nothing was sent.':'This connection is no longer ready. Nothing was sent.';
   return;
  }
  sending=true;cancel.disabled=confirm.disabled=true;status.textContent='Sending…';
  try{
   await send();
   if(!ended){sending=false;dialog.close();onSent?.('Nudge sent.');}
  }catch(error){
   if(!ended&&error?.momentSent){sending=false;dialog.close();onSent?.(error.message);}
   else if(!ended)status.textContent='Couldn’t confirm the nudge. Loom won’t retry automatically.';
  }finally{sending=false;cancel.disabled=confirm.disabled=false;}
 });
 const close=()=>{
  if(sending)return false;
  if(dialog.open)dialog.close();
  return true;
 };
 cancel.addEventListener('click',close);
 dialog.addEventListener('cancel',event=>{if(sending)event.preventDefault();});
 dialog.addEventListener('close',()=>{ended=true;dialog.remove();onClose?.();},{once:true});
 actions.append(cancel,confirm);
 dialog.append(title,copy,status,actions);
 return {dialog,open(){dialog.showModal();cancel.focus({preventScroll:true});},close,stop(){ended=true;if(dialog.open)dialog.close();dialog.remove();}};
}
