import { guide } from './guides.js';
import { clearGuideReading, getReadingHistory } from './loom-guide-progress.js';
import { mountAskLoom } from './ask-loom-ui.js';

function readingPanel(H){
 const {node,add,button,getData,article}=H;
 const shelf=node('section',null,'stack insight-reader-history');
 shelf.setAttribute('aria-label','Your reading history');
 const discreet=getData().settings.discreet, sample=getData().settings.demo;
 let revealed=!discreet, confirming=false;
 function draw(){
  shelf.replaceChildren();
  if(sample){
   shelf.append(node('p','Sample mode does not record or show reading history.','muted'));
   return;
  }
  if(!revealed){
   add(shelf,node('p','Discreet Home is on. New reading progress is not saved.','muted'),
    button('Show reading history for this visit',()=>{revealed=true;draw()},'quiet row-button'));
   return;
  }
  const history=getReadingHistory();
  const bookmarks=[...new Set(getData().bookmarks)].map(guide).filter(Boolean);
  const resume=history.filter(entry=>!entry.finished).slice(0,2);
  const date=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'});
  const makeRow=(entry,continuing)=>{
   const item=guide(entry.id);
   if(!item)return null;
   const open=button('',()=>article(entry.id,null,continuing?{resume:entry}:undefined),'insight-reader-row quiet');
   const dateLabel='Opened '+date.format(entry.updatedAt);
   open.setAttribute('aria-label',(continuing?'Continue reading: ':'Open guide: ')+item.title);
   add(open,add(node('div',null,'insight-reader-row-copy'),node('strong',item.title),
    node('span',[item.topic,dateLabel,entry.finished?'Finished':null].filter(Boolean).join(' · '),'muted')),
    node('span',continuing?'Continue':'Read','insight-reader-row-action'));
   return open;
  };
  if(resume.length)add(shelf,node('h3','Continue reading'),...resume.map(entry=>makeRow(entry,true)));
  else if(history.length===0)add(shelf,node('h3','Your reading shelf'),
   node('p','Open a Loom guide and it will appear here. You can pick it up again or mark it finished.','muted'));
  if(bookmarks.length){
   const saved=add(node('details',null,'insight-reader-recent insight-reader-saved'),node('summary','Saved guides'),
    ...bookmarks.map(item=>{
     const open=button('',()=>article(item.id),'insight-reader-row quiet');
     open.setAttribute('aria-label','Open saved guide: '+item.title);
     add(open,add(node('div',null,'insight-reader-row-copy'),node('strong',item.title),
      node('span',item.topic,'muted')),node('span','Read','insight-reader-row-action'));
     return open;
    }));
   shelf.append(saved);
  }
  if(!history.length)return;
  const list=add(node('details',null,'insight-reader-recent'),node('summary','Recently read'),
   ...history.map(entry=>makeRow(entry,!entry.finished)));
  shelf.append(list);
  if(!confirming)shelf.append(button('Clear reading history',()=>{confirming=true;draw();shelf.querySelector('[data-clear-confirm]')?.focus()},'quiet insight-reader-clear'));
  else{
   const confirm=button('Clear on this device',()=>{
    if(clearGuideReading()){
     confirming=false;draw();
     const status=node('p','Reading history cleared. Your bookmarks are unchanged.','muted');
     status.setAttribute('role','status');shelf.append(status);
    }else{
     const detail=node('p','Reading history could not be cleared on this device.','error');
     detail.setAttribute('role','alert');shelf.append(detail);
    }
   },'quiet');
   confirm.dataset.clearConfirm='';
   add(shelf,node('p','Clear saved reading positions and recent reads? Your bookmarks stay.','muted'),
    add(node('div',null,'toolbar'),confirm,button('Cancel',()=>{confirming=false;draw();shelf.querySelector('.insight-reader-clear')?.focus()},'quiet')));
  }
 }
 draw();
 return shelf;
}

export function mountInsightReader(H){
 const {main,node,add,button,getAvatar}=H;
 const open=mountAskLoom({...H,container:main,showLauncher:false,mode:'insight-reading',online:false,
  renderReading:()=>readingPanel(H)});
 const dock=button('',()=>open(),'loom-insights-ask');
 dock.id='insights-ask-loom';dock.setAttribute('aria-haspopup','dialog');dock.setAttribute('aria-label','Ask Loom about guides');
 add(dock,Object.assign(node('img'),{src:getAvatar(),alt:'',width:54,height:54}),
  add(node('span',null,'insight-reader-dock-label'),node('strong','Ask Loom'),node('small','Find a guide')));
 main.append(dock);
}
