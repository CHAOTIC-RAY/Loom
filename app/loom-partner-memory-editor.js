import {
  charcoal,clamp,drawMemory,exportMemory,loadSticker,moveSticker,newLayer,resizeSticker,stickerHandle,stickerRect
} from './loom-partner-memory-canvas.js';
import {mountShortClipPreview} from './loom-partner-memory-short-preview.js';
import {createMemoryCamera} from './loom-partner-memory-camera.js';

const pens=[
  ['Charcoal','#28212b'],['Ivory','#fff8e8'],['Petal pink','#f48ab3'],
  ['Ember red','#dd4d52'],['Sage green','#7abb91'],['Golden amber','#f5b648'],['Lilac','#b497eb']
];
const MAX_STICKERS=20,MAX_STROKES=48,MAX_POINTS=400;

export function mountPartnerMemoryEditor({mount,stickers=[],onSend,onSendClip,onBack,takePhoto,replyTo=null,attachmentMode=null,attachmentLimit}={}) {
  if (!mount?.ownerDocument || typeof onSend!=='function') throw TypeError('The photo editor needs a mount and send callback.');
  const doc=mount.ownerDocument,win=doc.defaultView;
  const el=(tag,text,cls)=>{
    const n=doc.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;
  };
  const button=(label,action,cls='quiet',title=null)=>{
    const b=el('button',label,cls);b.type='button';b.addEventListener('click',action);
    if(title){b.setAttribute('aria-label',title);b.title=title;}
    return b;
  };
  const root=el('dialog',null,'loom-memory-editor');
  const header=el('header',null,'loom-memory-editor-header');
  const doodle=attachmentMode==='doodle';
  const cameraTitle=attachmentMode?'Prepare a sealed photo':'Shared moments';
  const draftTitle=attachmentMode?(doodle?'Draw a sealed doodle':'Make the sealed photo yours'):'Make it yours';
  const heading=el('h2',cameraTitle);heading.id='loom-memory-compose-title';root.setAttribute('aria-labelledby',heading.id);
  const eyebrow=el('p',attachmentMode?'LOOM · OPEN WHEN':replyTo?'LOOM · REPLY':'LOOM · MEMORIES','loom-memory-editor-kicker');
  const title=el('div',null,'loom-memory-editor-title');title.append(eyebrow,heading);
  root.dataset.phase='camera';
  heading.tabIndex=-1;
  const back=button('\u2039',()=>leaveCamera(),'quiet loom-memory-back','Back')
  header.append(back,title);root.append(header);
  root.addEventListener('cancel',e=>{e.preventDefault();if(!sending)leaveCamera();});
  const status=el('p',null,'loom-memory-status');status.setAttribute('role','status');
  const say=(text)=>{status.textContent=text;};
  let photo,ink,mode='none',live=null,strokes=[],placed=[],selected=null,gesture=null;
  let history=[],pen=0,brush=8,key=0,renderFrame=0,captureOpen=true,disposed=false,sending=false,loadToken=0;
  const canvas=el('canvas',null,'loom-memory-canvas');
  canvas.tabIndex=0;canvas.setAttribute('aria-label','Photo canvas');
  canvas.setAttribute('aria-describedby','loom-memory-edit-hint');
  let disposeClip=null,clipSending=false;
  const closeClip=()=>{
    if(clipSending)return;
    disposeClip?.();disposeClip=null;
    if(photo){leaveCamera();return;}
    root.dataset.phase='camera';heading.textContent=cameraTitle;
    camera.frame.hidden=false;void camera.open();
  };
  function prepareClip(item){
    if(disposed)return;
    root.dataset.phase='clip';heading.textContent='Review your clip';root.scrollTop=0;
    camera.frame.hidden=true;edit.hidden=true;say('');
    disposeClip?.();
    disposeClip=mountShortClipPreview({root,doc,el,button,send:async data=>{
      clipSending=true;
      try{await onSendClip(data);}finally{clipSending=false;}
    },say,item,back:closeClip});
  }
  const camera=createMemoryCamera({root,doc,el,button,takePhoto,ready:prepare,say,onMemories:()=>onBack?.(),onClip:onSendClip?prepareClip:null});
  if(attachmentMode)camera.frame.querySelector('.loom-memory-camera-gallery')?.setAttribute('hidden','');
  const stage=el('div',null,'loom-memory-stage');stage.append(canvas);
  const edit=el('section',null,'loom-memory-edit');edit.hidden=true;
  const actions=el('div',null,'loom-memory-actions');
  const penBtn=button('Charcoal',()=>chooseMode('pen'));
  const stickerBtn=button('Stickers',()=>chooseMode('stickers'));
  const undo=button('Undo',undoLast);
  const retake=button('Change photo',()=>{
    captureOpen=true;camera.frame.hidden=false;edit.hidden=true;root.dataset.phase='camera';
    heading.textContent=cameraTitle;root.scrollTop=0;retake.setAttribute('aria-expanded','true');
    heading.focus({preventScroll:true});void camera.open();
  });
  function enterDraft(){
    camera.stop();camera.frame.hidden=true;captureOpen=false;
    edit.hidden=false;root.dataset.phase='edit';heading.textContent=draftTitle;root.scrollTop=0;
  }
  function leaveCamera(){
    if(disposeClip){closeClip();return;}
    if(sending)return;
    if(photo&&captureOpen){enterDraft();sync();paint();heading.focus({preventScroll:true})}
    else onBack?.();
  }
  retake.setAttribute('aria-expanded','false');
  actions.append(penBtn,stickerBtn,undo,retake);
  const description=el('p',attachmentMode?'Add it to your note when you’re ready. Nothing sends yet.':'Send it as-is, or make it yours first.','loom-memory-edit-hint');
  description.id='loom-memory-edit-hint';
  const tray=el('div',null,'loom-memory-tray');
  const palette=el('div',null,'loom-memory-palette');palette.setAttribute('aria-label','Charcoal colors');
  const swatches=pens.map(([name,color],i)=>{
    const b=button(name,()=>{pen=i;sync();},'quiet loom-memory-swatch');
    const dot=el('span',null,'loom-memory-swatch-dot');dot.style.setProperty('--pen-color',color);dot.setAttribute('aria-hidden','true');
    b.prepend(dot);return b;
  });
  palette.append(...swatches);
  const range=(label,min,max,value)=>{
    const wrapper=el('label',label,'loom-memory-range'),input=el('input');
    input.type='range';input.min=min;input.max=max;input.value=value;wrapper.append(input);
    return [wrapper,input];
  };
  const [widthLabel,width]=range('Brush size',3,22,brush);
  width.addEventListener('input',()=>{brush=Number(width.value);});
  const penTools=el('div',null,'loom-memory-pen-tools');penTools.append(palette,widthLabel);
  const stickerTools=el('div',null,'loom-memory-sticker-tools');
  const groups=stickers.length&&stickers[0]?.stickers ? stickers : [{label:'Loom',stickers}];
  const groupRow=el('div',null,'loom-memory-sticker-groups');
  const collection=el('div',null,'loom-memory-sticker-list');collection.setAttribute('aria-label','Available stickers');
  const groupButtons=groups.map((group,i)=>button(group.label,()=>showGroup(i)));
  groupRow.append(...groupButtons);stickerTools.append(groupRow,collection);
  const [sizeLabel,size]=range('Sticker size',12,78,28);
  size.addEventListener('input',()=>{
    const s=findSelected();if(!s)return;
    if(!size.hasAttribute('data-adjusting')){checkpoint();size.setAttribute('data-adjusting','');}
    replaceSticker(moveSticker(resizeSticker(s,photo,Number(size.value)/100),photo,s.x,s.y));paint();
  });
  const doneSizing=()=>{size.removeAttribute('data-adjusting');sync();};
  size.addEventListener('change',doneSizing);size.addEventListener('blur',doneSizing);
  const nudge=(x,y)=>{
    const s=findSelected();if(!s)return;
    checkpoint();replaceSticker(moveSticker(s,photo,s.x+x,s.y+y));sync();paint();
  };
  const move=el('div',null,'loom-memory-actions loom-memory-nudge');
  const remove=button('Remove sticker',()=>{
    if(!findSelected())return;
    checkpoint();placed=placed.filter(s=>s.key!==selected);selected=null;sync();paint();
    collection.querySelector('button')?.focus({preventScroll:true});
  });
  move.append(button('←',()=>nudge(-10,0),'quiet','Move sticker left'),
    button('↑',()=>nudge(0,-10),'quiet','Move sticker up'),button('↓',()=>nudge(0,10),'quiet','Move sticker down'),
    button('→',()=>nudge(10,0),'quiet','Move sticker right'),remove);
  const active=el('div',null,'loom-memory-active-sticker');
  const placedPicker=el('select');placedPicker.setAttribute('aria-label','Select placed sticker');
  placedPicker.addEventListener('change',()=>{selected=Number(placedPicker.value)||null;sync();paint();});
  active.append(placedPicker,sizeLabel,move);
  stickerTools.append(active);tray.append(penTools,stickerTools);
  const sendLabel=attachmentMode?'Add to note':'Done & send';
  const send=button(sendLabel,()=>void sendPhoto(),'primary loom-memory-send');
  const footer=el('footer',null,'loom-memory-editor-footer');footer.append(send);
  edit.append(stage,actions,description,tray,footer);
  root.append(edit,status);(attachmentMode?mount:doc.body).append(root);root.showModal();
  showGroup(0);
  if(doodle){
    retake.hidden=true;camera.frame.hidden=true;
    const blank=doc.createElement('canvas');blank.width=blank.height=480;
    const ctx=blank.getContext('2d');ctx.fillStyle='#fff4e3';ctx.fillRect(0,0,480,480);
    prepare(blank);
  }else {heading.focus({preventScroll:true});if(!attachmentMode)void camera.open();}

  function showGroup(i){
    groupButtons.forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
    const group=groups[i], items=(group?.stickers||[]).slice(0,128);
    const buttons=items.map(item=>{
      const b=button(item.label,()=>void place(item),'quiet loom-memory-sticker');
      const image=el('img');image.alt='';image.loading='lazy';image.decoding='async';
      try{const u=new URL(item.src,doc.baseURI);if(u.origin===doc.location.origin&&/^https?:$/.test(u.protocol)&&/\.(png|webp|svg)$/i.test(u.pathname)&&!u.search&&!u.hash)image.src=u.href;}
      catch{/* Ignore malformed pack entries. */}
      b.prepend(image);return b;
    });
    collection.replaceChildren(...(buttons.length?buttons:[el('p','No stickers in this pack.','muted')]));
  }
  function prepare(next){
    if(disposed)return;
    disposeClip?.();disposeClip=null;
    loadToken++;
    photo=next;ink=newLayer(doc,next);canvas.width=photo.width;canvas.height=photo.height;
    canvas.style.setProperty('--photo-ratio',String(photo.width/photo.height));
    camera.frame.hidden=true;captureOpen=false;
    enterDraft();strokes=[];placed=[];selected=null;history=[];live=gesture=null;mode=doodle?'pen':'none';
    say('');sync();paint();heading.focus({preventScroll:true});
  }
  function findSelected(){return placed.find(s=>s.key===selected);}
  function replaceSticker(value){placed=placed.map(s=>s.key===value.key?value:s);}
  function chooseMode(next){
    if(sending)return;
    mode=next;if(mode==='pen')selected=null;
    sync();paint();
  }
  function checkpoint(){
    history.push({strokes:strokes.slice(),placed:placed.slice(),selected});
    if(history.length>55)history.shift();
  }
  function undoLast(){
    if(sending||gesture||!history.length)return;
    ({strokes,placed,selected}=history.pop());
    redrawInk();sync();paint();
  }
  function redrawInk(){
    const ctx=ink.getContext('2d');ctx.clearRect(0,0,ink.width,ink.height);
    for(const stroke of strokes)charcoal(ctx,stroke);
  }
  function sync(){
    penBtn.setAttribute('aria-pressed',String(mode==='pen'));stickerBtn.setAttribute('aria-pressed',String(mode==='stickers'));
    penTools.hidden=mode!=='pen';stickerTools.hidden=mode!=='stickers';
    description.textContent=mode==='pen'?'Draw on the photo. Choose a color and brush size.':mode==='stickers'?'Drag a sticker to move it. Drag its corner dot or use the size slider to resize.':'Send it as-is, or draw and add stickers first.';
    swatches.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===pen)));
    const s=findSelected(),values=['',...placed.map(x=>String(x.key))];
    if([...placedPicker.options].map(o=>o.value).join(',')!==values.join(',')){
      const none=el('option','Select a sticker');none.value='';
      const options=placed.map((x,i)=>{const o=el('option',String(i+1)+'. '+x.label);o.value=String(x.key);return o;});
      placedPicker.replaceChildren(none,...options);
    }
    placedPicker.value=s?String(s.key):'';
    active.hidden=!placed.length;sizeLabel.hidden=move.hidden=!s;
    if(s&&!size.hasAttribute('data-adjusting'))size.value=String(Math.round(Math.max(s.w,s.h)/Math.min(photo.width,photo.height)*100));
    undo.disabled=!history.length||sending;retake.disabled=sending;send.disabled=sending;
    send.textContent=sending?(attachmentMode?'Preparing…':'Sending…'):sendLabel;
    retake.setAttribute('aria-expanded',String(captureOpen));
  }
  function paint(){
    if(!photo||renderFrame||disposed)return;
    renderFrame=win.requestAnimationFrame(()=>{
      renderFrame=0;
      if(!disposed)drawMemory(canvas.getContext('2d'),{photo,ink,live,stickers:placed,selected});
    });
  }
  async function place(item){
    if(!photo||sending||placed.length>=MAX_STICKERS){if(!sending)say('You can use up to 20 stickers in one photo.');return;}
    const token=loadToken;
    try{
      const image=await loadSticker(doc,item.src);
      if(disposed||token!==loadToken||sending||placed.length>=MAX_STICKERS)return;
      checkpoint();
      const sticker=resizeSticker({key:++key,label:item.label,image,x:photo.width/2,y:photo.height/2},photo,.28);
      placed=[...placed,sticker];selected=sticker.key;mode='stickers';say('');sync();paint();
    }catch(e){if(!disposed&&token===loadToken)say(e.message);}
  }
  const point=(e)=>{
    const r=canvas.getBoundingClientRect();
    return {x:clamp((e.clientX-r.left)/r.width,0,1)*canvas.width,y:clamp((e.clientY-r.top)/r.height,0,1)*canvas.height};
  };
  canvas.addEventListener('pointerdown',e=>{
    if(!photo||sending||gesture||e.button>0||mode==='none')return;
    const p=point(e);
    if(mode==='pen'){
      if(strokes.length>=MAX_STROKES){say('Undo a stroke before drawing more.');return;}
      live={points:[p],color:pens[pen][1],size:brush,seed:++key};
      gesture={id:e.pointerId,kind:'ink'};
    }else{
      const activeSticker=findSelected(),handle=activeSticker&&stickerHandle(activeSticker,photo);
      const touchRadius=Math.max(14,13*photo.width/canvas.getBoundingClientRect().width);
      if(handle&&Math.hypot(p.x-handle.x,p.y-handle.y)<=touchRadius){
        gesture={id:e.pointerId,kind:'resize',before:activeSticker,distance:Math.max(1,Math.hypot(p.x-activeSticker.x,p.y-activeSticker.y)),changed:false};
        canvas.setPointerCapture?.(e.pointerId);return;
      }
      const hit=[...placed].reverse().find(s=>{
        const [x,y,w,h]=stickerRect(s);return p.x>=x&&p.x<=x+w&&p.y>=y&&p.y<=y+h;
      });
      selected=hit?.key??null;sync();paint();
      if(!hit)return;
      gesture={id:e.pointerId,kind:'move',before:hit,dx:p.x-hit.x,dy:p.y-hit.y,changed:false};
    }
    canvas.setPointerCapture?.(e.pointerId);paint();
  });
  canvas.addEventListener('pointermove',e=>{
    if(gesture?.id!==e.pointerId)return;
    const p=point(e);
    if(live){
      const t=live.points[live.points.length-1];
      if(Math.hypot(t.x-p.x,t.y-p.y)<1)return;
      if(live.points.length<MAX_POINTS)live.points.push(p);
      else live.points[MAX_POINTS-1]=p;
    }else{
      const s=findSelected();if(!s)return;
      if(!gesture.changed){checkpoint();gesture.changed=true;}
      if(gesture.kind==='resize'){
        const before=gesture.before, dist=Math.hypot(p.x-before.x,p.y-before.y);
        const base=Math.max(before.w,before.h)/Math.min(photo.width,photo.height);
        replaceSticker(resizeSticker(s,photo,base*dist/gesture.distance));
        const current=findSelected();size.value=String(Math.round(Math.max(current.w,current.h)/Math.min(photo.width,photo.height)*100));
      }else replaceSticker(moveSticker(s,photo,p.x-gesture.dx,p.y-gesture.dy));
    }
    paint();
  });
  const finish=(e,cancelled)=>{
    if(gesture?.id!==e.pointerId)return;
    if(live&&!cancelled){
      checkpoint();strokes=[...strokes,live];charcoal(ink.getContext('2d'),live);
    }else if(cancelled&&gesture.changed){
      replaceSticker(gesture.before);history.pop();
    }
    live=gesture=null;sync();paint();
  };
  canvas.addEventListener('pointerup',e=>finish(e,false));
  canvas.addEventListener('pointercancel',e=>finish(e,true));
  canvas.addEventListener('lostpointercapture',e=>finish(e,true));
  canvas.addEventListener('keydown',e=>{
    const v=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]})[e.key];
    if(!v||mode!=='stickers'||!findSelected()||sending)return;
    e.preventDefault();nudge(v[0]*(e.shiftKey?25:10),v[1]*(e.shiftKey?25:10));
  });
  async function sendPhoto(){
    if(sending||!photo||gesture)return;
    if(doodle&&!strokes.length&&!placed.length){say('Draw something or add a sticker first.');return;}
    camera.stop();camera.frame.hidden=true;captureOpen=false;
    sending=true;sync();tray.inert=actions.inert=true;
    say('Preparing your photo…');
    try{
      const blob=await exportMemory(doc,{photo,ink,stickers:placed},attachmentLimit?{limit:attachmentLimit}:undefined);
      if(disposed)return;
      await onSend(blob,{replyTo});
      if(!disposed)say(attachmentMode?'Added to your note.':'Sent to your partner.');
    }catch(e){if(!disposed)say(e?.message||'This photo could not be sent. Please try again.');}
    finally{if(!disposed){sending=false;tray.inert=actions.inert=false;sync();}}
  }
  function dispose(){
    disposed=true;loadToken++;disposeClip?.();disposeClip=null;camera.dispose();
    if(renderFrame)win.cancelAnimationFrame(renderFrame);
    root.close();root.remove();
  }
  dispose.handleBack=()=>{
    if(sending||clipSending)return true;
    if(disposeClip){closeClip();return true;}
    if(photo&&captureOpen){leaveCamera();return true;}
    return false;
  };
  return dispose;
}
