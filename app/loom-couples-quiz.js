import {
 couplesQuestions,readQuizDraft,writeQuizDraft,previewQuizShare
} from './loom-couples-quiz-model.js';

function deviceStorage(doc){
 try{return doc.defaultView?.localStorage;}catch{return null;}
}

export function createCouplesQuiz({doc=document,role,scope,sample=false,storage=deviceStorage(doc)}={}){
 const identity={role,scope},win=doc.defaultView;
 let answers=sample?{}:readQuizDraft(storage,identity);
 let step=0,selected=new Set();
 const el=(tag,value,cls)=>{
  const n=doc.createElement(tag);
  if(value)n.textContent=value;
  if(cls)n.className=cls;
  return n;
 };
 const join=(p,...children)=>{p.append(...children);return p;};
 const btn=(label,cb,cls='quiet')=>{
  const b=el('button',label,cls);
  b.type='button';
  b.addEventListener('click',cb);
  return b;
 };
 const card=el('section',null,'loom-couples-quiz-card');
 const open=btn('Open quiz',()=>{step=0;selected.clear();if(sample)answers={};render(false);dialog.showModal();body.querySelector('h2')?.focus({preventScroll:true});});
 open.setAttribute('aria-haspopup','dialog');
 const dialog=el('dialog',null,'loom-couples-quiz');
 dialog.setAttribute('aria-label','Our little quiz');
 const body=el('div',null,'loom-quiz-body');
 const close=btn('Close',()=>dialog.close(),'quiet loom-quiz-close');
 dialog.addEventListener('close',()=>{if(dialog.open)return;selected.clear();body.replaceChildren();if(open.isConnected)open.focus();});
 join(dialog,close,body);
 join(card,el('h2','Our little quiz'),el('p','A few small questions to get to know each other.'),open,dialog);
 function save(){
  return sample||writeQuizDraft(storage,identity,answers);
 }
 function top(label,text){
  const h=el('h2',text);
  h.tabIndex=-1;
  join(body,el('p',label,'loom-quiz-eyebrow'),h);
  h.focus({preventScroll:true});
 }
 function controls(...buttons){return join(el('div',null,'loom-quiz-controls'),...buttons);}
 function render(focus=true){
  body.replaceChildren();
  if(step===couplesQuestions.length){renderReview();return;}
  const q=couplesQuestions[step];
  const h=el('h2',q.prompt);
  h.tabIndex=-1;
  join(body,el('p',`Question ${step+1} of ${couplesQuestions.length}`,'loom-quiz-eyebrow'),
   h,el('p',sample?'Sample answers are not saved or shared.':'Optional. Your answers stay on this device unless you choose to share.','loom-quiz-note'));
  const choices=el('fieldset',null,'loom-quiz-options');
  join(choices,el('legend',q.prompt,'loom-quiz-sr'));
  const status=el('p',null,'loom-quiz-status');
  status.setAttribute('role','status');
  let chosen=answers[q.id];
  const nav=controls();
  if(step>0)nav.append(btn('Back',()=>{step--;render();}));
  const advance=btn('Skip',()=>{
   step++;
   render();
  },'primary');
  if(chosen)advance.textContent=step+1===couplesQuestions.length?'Review':'Next';
  for(const [option,label] of Object.entries(q.options)){
   const input=el('input');
   input.type='radio';
   input.name=q.id;
   input.value=option;
   input.checked=chosen===option;
   input.addEventListener('change',()=>{
    chosen=option;
    clearAnswer.hidden=false;
    answers={...answers,[q.id]:option};
    status.textContent=save()?'':'Your answer could not be saved on this device.';
    advance.textContent=step+1===couplesQuestions.length?'Review':'Next';
   });
   choices.append(join(el('label'),input,el('span',label)));
  }
  const clearAnswer=btn('Clear answer',()=>{
   delete answers[q.id];
   const persisted=save();
   render();
   body.querySelector('[role=status]').textContent=persisted?'Answer cleared.':'Device storage is unavailable; the saved draft couldn’t be updated.';
  });
  clearAnswer.hidden=!chosen;
  nav.append(clearAnswer);
  join(body,choices,status,join(nav,advance));
  if(focus&&dialog.open)h.focus({preventScroll:true});
 }
 function renderReview(){
  top('All done','Keep or share?');
  const check=el('fieldset',null,'loom-quiz-options');
  const preview=el('textarea',null,'loom-quiz-preview');
  preview.readOnly=true;
  preview.rows=6;
  preview.setAttribute('aria-label','Preview of selected answers');
  const status=el('p',null,'loom-quiz-status');
  status.setAttribute('role','status');
  const change=()=>{
   preview.value=previewQuizShare(answers,[...selected]);
   preview.hidden=!preview.value;
   copy.hidden=nativeShare.hidden=!preview.value;
   nativeShare.hidden ||= typeof win?.LoomAndroid?.share!=='function'&&typeof win?.navigator?.share!=='function';
   status.textContent='';
  };
  const copy=btn('Copy selected answers',async()=>{
   const text=previewQuizShare(answers,[...selected]);
   if(!text||sample)return;
   try{
    if(typeof win?.navigator?.clipboard?.writeText!=='function')throw Error();
    await win.navigator.clipboard.writeText(text);
    status.textContent='Copied. Choose where to paste it.';
   }catch{
    preview.focus();
    preview.select();
    status.textContent='Copy the highlighted text to share it.';
   }
  });
  const nativeShare=btn('Share selected answers',async()=>{
   const text=previewQuizShare(answers,[...selected]);
   if(!text||sample)return;
   try{
    if(typeof win?.LoomAndroid?.share==='function')win.LoomAndroid.share(text);
    else if(typeof win?.navigator?.share==='function')await win.navigator.share({text});
   }catch(e){if(e?.name!=='AbortError')status.textContent='Sharing is unavailable. Try copying the preview.';}
  });
  const nav=controls(btn('Back',()=>{step=couplesQuestions.length-1;selected.clear();render();}));
  const rows=couplesQuestions.filter(q=>Object.hasOwn(answers,q.id));
  if(rows.length&&!sample){
   check.append(el('legend','Choose what to include. Nothing is selected for you.'));
   for(const q of rows){
    const input=el('input');
    input.type='checkbox';
    input.checked=selected.has(q.id);
    input.addEventListener('change',()=>{if(input.checked)selected.add(q.id);else selected.delete(q.id);change();});
    check.append(join(el('label'),input,join(el('span'),el('strong',q.options[answers[q.id]]),el('small',q.prompt))));
   }
   join(body,check,preview,controls(copy,nativeShare));
  }else body.append(el('p',sample?'Sample answers can’t be shared.':'You skipped every question. You can go back or just close the quiz.','loom-quiz-note'));
  if(rows.length){
   const clear=el('div',null,'loom-quiz-controls');
   const cancel=btn('Keep draft',()=>{clear.replaceChildren(askClear);askClear.focus();});
   const confirm=btn('Clear answers',()=>{
    if(!sample&&!writeQuizDraft(storage,identity,{})){status.textContent='Couldn’t clear the saved draft on this device.';return;}
    answers={};selected.clear();renderReview();
    body.querySelector('[role=status]').textContent='Your draft was cleared on this device.';
   });
   const askClear=btn('Clear draft',()=>{clear.replaceChildren(el('p','Clear your answers on this device?'),cancel,confirm);cancel.focus();});
   clear.append(askClear);
   nav.append(clear);
  }
  join(body,status,join(nav,btn('Done',()=>dialog.close(),'primary')));
  change();
 }
 return card;
}

export function closeOpenCouplesQuiz(root=document){
 const dialog=root.querySelector('.loom-couples-quiz[open]');
 if(!dialog)return false;
 dialog.close();
 return true;
}
