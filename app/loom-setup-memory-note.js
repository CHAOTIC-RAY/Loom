export const maxLoomMemoryNote=600;

/** Append only something the person explicitly staged; never replace existing memory. */
export function appendSetupMemoryNote(existing='',addition=''){
 const prior=typeof existing==='string'?existing:'';
 const next=typeof addition==='string'?addition.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/gu,'').trim():'';
 if(!next)return prior;
 const combined=prior?prior+'\n\n'+next:next;
 if(combined.length>maxLoomMemoryNote)throw Error('Not enough space in Loom memory for this note. Write a shorter note or edit memory in Settings.');
 return combined;
}

export function renderSetupMemoryNote({node,add,button,previous,state}){
 const panel=node('section',null,'loom-setup-memory');
 const text=Object.assign(node('textarea'),{
  id:'loom-setup-memory-text',rows:3,maxLength:maxLoomMemoryNote,autocomplete:'off',spellcheck:false,
  value:state.text,placeholder:'Something you want Loom to keep for later'
 });
 text.setAttribute('name','setup-memory-note');
 text.setAttribute('autocorrect','off');
 const title=Object.assign(node('label','Write a private note','loom-setup-memory-title'),{htmlFor:text.id});
 const status=node('p',null,'loom-setup-memory-status muted');status.id='loom-setup-memory-status';status.setAttribute('role','status');
 const info=node('p',previous?'This adds to your existing note only if you choose Add note and finish. Your old note stays.':'Only added to Loom memory after you choose Add note and finish. It stays on this device.','muted');
 info.id='loom-setup-memory-note-info';text.setAttribute('aria-describedby',info.id+' '+status.id);
 const confirm=button('Add note to memory',()=>{
  const next=text.value.trim();
  if(!next){status.textContent='Write a note first.';return;}
  try{appendSetupMemoryNote(previous,next);}
  catch(error){status.textContent=error.message;return;}
  state.staged=next;update();
 },'quiet');
 const remove=button('Don’t add this note',()=>{state.staged=null;update();text.focus()},'quiet');
 function update(){
  remove.hidden=!state.staged;
  status.textContent=state.staged?'Ready to add when you finish setup.':'';
 }
 text.addEventListener('input',()=>{state.text=text.value;state.staged=null;update()});
 update();
 return add(panel,title,info,text,add(node('div',null,'loom-setup-memory-actions'),confirm,remove),status);
}
