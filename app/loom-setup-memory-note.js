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

export const remainingSetupNoteSpace=(existing='')=>Math.max(0,maxLoomMemoryNote-(existing?existing.length+2:0));

export function renderSetupMemoryNote({node,add,previous,state}){
 const panel=node('section',null,'loom-setup-memory');
 const limit=remainingSetupNoteSpace(previous);
 if(!limit)return add(panel,node('p','Your private notes are full. You can edit them in Settings.','muted'));
 const text=Object.assign(node('textarea'),{
  id:'loom-setup-memory-text',rows:4,maxLength:limit,autocomplete:'off',
  value:state.text,placeholder:'Anything you’d like to track or keep in mind?',name:'setup-memory-note',dir:'auto'
 });
 const title=Object.assign(node('label','In your own words (optional)','loom-setup-memory-title'),{htmlFor:text.id});
 const info=Object.assign(node('p','Saved as a private note on this device when you finish setup.','muted'),{id:'loom-setup-memory-note-info'});
 text.setAttribute('aria-describedby',info.id);
 text.addEventListener('input',()=>{state.text=text.value});
 return add(panel,title,text,info);
}
