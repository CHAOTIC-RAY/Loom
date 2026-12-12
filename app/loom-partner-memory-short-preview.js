// Only an explicit Send shares the clip. Playback never auto-starts.
export function mountShortClipPreview({root,doc,el,button,send,back,say,item}){
 const panel=el('section',null,'loom-memory-clip-preview'),heading=el('h3','Review clip');
 const video=el('video',null,'loom-memory-clip-player');
 video.muted=true;video.playsInline=true;video.preload='metadata';video.controls=true;
 video.setAttribute('aria-label','Preview your silent clip');
 const urls=[URL.createObjectURL(item.clip),URL.createObjectURL(item.blob)];
 video.src=urls[0];video.poster=urls[1];
 const discard=button('Retake',()=>back()),go=button('Send to partner',async()=>{
  if(go.disabled)return;
  go.disabled=discard.disabled=true;say('Sending clip…');
  try{await send(item)}
  catch(err){
   if(destroyed)return;
   say(err.message||'Could not send this clip.');go.disabled=discard.disabled=false;
  }
 },'primary loom-memory-send');
 let destroyed=false;
 const actions=el('div',null,'loom-memory-actions');actions.append(discard,go);
 panel.append(heading,video,el('p','Silent · '+(item.durationMs/1000).toFixed(1)+'s','muted'),actions);
 root.append(panel);discard.focus({preventScroll:true});
 return ()=>{destroyed=true;video.pause();video.removeAttribute('src');video.removeAttribute('poster');video.load();urls.forEach(URL.revokeObjectURL);panel.remove()};
}
