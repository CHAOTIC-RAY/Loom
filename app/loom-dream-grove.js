const side=5;
const variants={
 R:{name:'Rose',petals:5,color:'#ff9eb7'},
 L:{name:'Lilac',petals:4,color:'#c7a9f5'},
 S:{name:'Sage',petals:6,color:'#9de2cb'},
 G:{name:'Gold',petals:8,color:'#ffd991'}
};
export const GROVES=[
 {name:'First Light',rows:['RRLLL','RRLSL','SSSSR','GGSRR','GGGRR'],goals:{R:4,L:4,G:4}},
 {name:'Moonmist',rows:['SLRRR','SLRLG','SSLLG','GLSRG','GSSSR'],goals:{S:4,L:3,G:3}},
 {name:'Starfall',rows:['GGRSS','GLRLS','LLRLS','SRRLS','SSRRG'],goals:{L:6,R:6,G:3}},
 {name:'Quiet Canopy',rows:['LLGGR','LSGRR','SSGLR','RSLGG','RRLLG'],goals:{L:3,G:6,R:6}}
];
const neighbors=i=>[i>=side?i-side:null,i%side<side-1?i+1:null,i<side*(side-1)?i+side:null,i%side?i-1:null].filter(n=>n!==null);
export function createGrove(index=0){
 const chapter=(index%GROVES.length+GROVES.length)%GROVES.length,stage=GROVES[chapter];
 return {chapter,stage,tiles:stage.rows.join('').split(''),counts:{},path:[],history:[]};
}
export const isGroveComplete=state=>Object.entries(state.stage.goals).every(([tone,goal])=>(state.counts[tone]??0)>=goal);
export function selectGroveTile(state,i){
 if(!Number.isInteger(i)||!state.tiles[i]||isGroveComplete(state))return state;
 const path=state.path;
 if(!path.length)return {...state,path:[i]};
 const seen=path.indexOf(i);
 if(seen>=0)return {...state,path:seen===0&&path.length===1?[]:path.slice(0,seen+1)};
 const last=path.at(-1);
 if(state.tiles[last]!==state.tiles[i]||!neighbors(last).includes(i))return state;
 return {...state,path:[...path,i]};
}
export function lightGrovePath(state){
 if(state.path.length<3)return state;
 const tone=state.tiles[state.path[0]], tiles=state.tiles.slice();
 for(const i of state.path)tiles[i]=null;
 return {...state,tiles,path:[],counts:{...state.counts,[tone]:(state.counts[tone]??0)+state.path.length},
  history:[...state.history,{tiles:state.tiles,counts:state.counts}]};
}
export function undoGrovePath(state){
 const previous=state.history.at(-1);
 return previous?{...state,...previous,path:[],history:state.history.slice(0,-1)}:state;
}
export function hintGrovePath(state){
 function solve(tone,needed,used=0){
  if(needed<=0)return [];
  function extend(path,mask,limit){
   if(path.length===limit){
    const rest=solve(tone,needed-limit,mask);
    return rest===null?null:path;
   }
   for(const n of neighbors(path.at(-1))){
    if(!(mask&(1<<n))&&state.tiles[n]===tone){
     const match=extend([...path,n],mask|(1<<n),limit);if(match)return match;
    }
   }
   return null;
  }
  for(let n=Math.min(6,Math.max(3,needed));n>=3;n--){
   for(let i=0;i<state.tiles.length;i++){
    if(!(used&(1<<i))&&state.tiles[i]===tone){
     const path=extend([i],used|(1<<i),n);if(path)return path;
    }
   }
  }
  return null;
 }
 for(const [tone,goal] of Object.entries(state.stage.goals)){
  const remaining=goal-(state.counts[tone]??0);
  if(remaining<=0)continue;
  const path=solve(tone,remaining);
  if(path?.length)return path;
 }
 return [];
}
function svgElement(tag,attrs={}){
 const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [key,val] of Object.entries(attrs))e.setAttribute(key,val);
 return e;
}
function flower(tone){
 const variant=variants[tone], icon=svgElement('svg',{viewBox:'0 0 40 40','aria-hidden':'true',class:'grove-flower',focusable:'false'});
 icon.style.setProperty('--grove-bloom',variant.color);
 for(let j=0;j<variant.petals;j++){
  const angle=j*360/variant.petals+(tone==='L'?45:0);
  icon.append(svgElement('ellipse',{cx:20,cy:11,rx:tone==='G'?3.6:tone==='L'?6.3:5.1,ry:8,transform:'rotate('+angle+' 20 20)',class:'grove-petal'}));
 }
 icon.append(svgElement('circle',{cx:20,cy:20,r:variant.petals>5?4:3.65,class:'grove-flower-eye'}),
  svgElement('circle',{cx:19,cy:19,r:1.15,class:'grove-flower-core'}));
 return icon;
}
function lanternArt(){
 const svg=svgElement('svg',{viewBox:'0 0 320 80',class:'grove-lantern','aria-hidden':'true',focusable:'false'});
 svg.append(
  svgElement('path',{d:'M4 69C47 50 65 72 113 61C141 55 148 74 160 74C173 74 183 55 207 61C257 72 276 50 316 69V80H4Z',fill:'#2b214c'}),
  svgElement('path',{d:'M12 73C49 65 67 76 116 72M204 72C252 75 270 65 308 73',fill:'none',stroke:'#745f98','stroke-opacity':'.6','stroke-width':'1'}),
  svgElement('path',{d:'M160 56C143 43 139 24 161 9C180 25 176 44 160 56Z',fill:'#a07bd1',stroke:'#dab6f5','stroke-width':'1.25'}),
  svgElement('path',{d:'M160 61C139 59 123 44 125 27C145 25 159 39 160 61ZM160 61C180 59 197 44 195 27C175 25 161 39 160 61Z',fill:'#875aa8',stroke:'#d8a8ea','stroke-width':'1.25'}),
  svgElement('path',{d:'M160 62C144 62 137 54 143 42C148 32 152 30 160 22C170 31 173 34 177 42C184 55 176 63 160 62Z',class:'grove-lantern-center'}),
  svgElement('path',{d:'M160 32C160 39 164 43 170 44C164 45 160 50 160 57C159 50 155 45 149 44C155 43 159 39 160 32Z',class:'grove-lantern-spark'}),
  svgElement('path',{d:'M49 30v9m-4-4h8m46 11v7m-3-3h6m128-9v7m-3-3h6m40-16v10m-5-5h10M90 21h.01M232 25h.01M283 53h.01M35 53h.01M202 10h.01M119 9h.01',stroke:'#f5d6ed',fill:'none','stroke-linecap':'round','stroke-opacity':'.8'}));
 return svg;
}

export function mountDreamGrove({node,add,button,primary,onPlay}){
 let state=createGrove(),focusTile=0,activePointer=null,ignoreClick=false;
 const root=node('section',null,'loom-dream-grove');
 const chapter=node('p',null,'grove-chapter'),stage=node('h3',null,'grove-title');
 const goals=node('div',null,'grove-goals');goals.setAttribute('aria-label','Lantern goals');
 const message=node('p','Tap or trace three matching flowers that touch.','grove-note');
 message.setAttribute('role','status');message.setAttribute('aria-live','polite');
 const board=node('div',null,'grove-board');
 board.setAttribute('role','group');board.setAttribute('aria-label','Flower puzzle board');
 const link=svgElement('svg',{class:'grove-link',viewBox:'0 0 500 500',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false'});
 const line=svgElement('polyline',{fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});
 link.append(line);
 const cells=state.tiles.map((_,i)=>{
  const cell=button('',event=>{if(ignoreClick&&event?.detail)return;choose(i);},'grove-tile');
  cell.dataset.groveTile=String(i);cell.tabIndex=i===0?0:-1;return cell;
 });
 add(board,...cells,link);
 const glow=primary('Light path',commit);
 const undo=button('Undo',()=>{if(state.path.length){state={...state,path:[]};note('Path cleared.');}else{state=undoGrovePath(state);note('Last path restored.');}render();},'grove-action');
 const hint=button('Hint',()=>{const path=hintGrovePath(state);state={...state,path};note(path.length?'Try this path, or trace your own.':'No matching path remains for the unlit lanterns. Undo a move or try another grove.');render();},'grove-action');
 const skip=button('Next grove',next,'grove-action');
 const moves=add(node('div',null,'grove-actions'),undo,hint,skip);
 add(root,add(node('div',null,'grove-heading'),chapter,stage),lanternArt(),goals,board,message,
  add(node('div',null,'grove-footer'),glow,moves));
 function note(value){if(message.textContent!==value)message.textContent=value;}
 function next(){
  state=createGrove(state.chapter+1);focusTile=0;
  note('Tap or trace three matching flowers that touch.');render();
  // Let the next puzzle be immediately playable again with a keyboard.
  cells[0].focus({preventScroll:true});
 }
 function commit(){
  if(isGroveComplete(state)){next();return;}
  const current=state.path.length, tone=state.tiles[state.path[0]];
  if(current<3)return;
  state=lightGrovePath(state);onPlay?.();
  note(isGroveComplete(state)?'Every lantern is lit. Your grove is complete.':
   current+' '+variants[tone].name.toLowerCase()+' flowers gathered.');
  render();
 }
 function choose(i,quiet=false){
  if(state.tiles[i])focusTile=i;
  const updated=selectGroveTile(state,i);
  if(updated===state){
   if(!quiet&&state.path.length)note('Choose an adjacent '+variants[state.tiles[state.path[0]]].name.toLowerCase()+' flower.');
   return;
  }
  state=updated;
  if(!quiet)note(state.path.length>=3?state.path.length+' linked. Light this path or keep tracing.':state.path.length?'Keep linking flowers of the same kind.':'Path cleared.');
  render();
 }
 let shownChapter=-1,goalMarks={};
 function render(){
  if(shownChapter!==state.chapter){
   chapter.textContent='GROVE '+(state.chapter+1)+' OF '+GROVES.length;
   stage.textContent=state.stage.name;
   goals.replaceChildren();
   goalMarks={};
   for(const [tone,goal] of Object.entries(state.stage.goals)){
    const amount=node('span');
    const mark=add(node('span',null,'grove-goal'),flower(tone),amount);
    mark.dataset.goal=tone;goals.append(mark);goalMarks[tone]={mark,amount,goal};
   }
   shownChapter=state.chapter;
  }
  for(const [tone,{mark,amount,goal}] of Object.entries(goalMarks)){
   const count=Math.min(goal,state.counts[tone]??0);
   mark.dataset.lit=String(count>=goal);
   mark.setAttribute('aria-label',variants[tone].name+': '+count+' of '+goal);
   amount.textContent=count+'/'+goal;
  }
  const done=isGroveComplete(state);
  root.dataset.complete=String(done);
  if(focusTile>=0&&!state.tiles[focusTile]){
   const replacement=state.tiles.findIndex(Boolean);
   if(replacement>=0)focusTile=replacement;
  }
  for(const [i,cell] of cells.entries()){
   const tone=state.tiles[i];
   if(cell.dataset.tone!==(tone??'')){
    cell.dataset.tone=tone??'';
    cell.replaceChildren(tone?flower(tone):node('i',null,'grove-seed'));
    if(!tone)cell.firstChild.setAttribute('aria-hidden','true');
   }
   if(tone)cell.setAttribute('aria-label',variants[tone].name+', row '+(Math.floor(i/side)+1)+', column '+(i%side+1));
   else cell.setAttribute('aria-label','Clear tile, row '+(Math.floor(i/side)+1)+', column '+(i%side+1));
   cell.setAttribute('aria-pressed',String(state.path.includes(i)));
   cell.disabled=!tone;cell.tabIndex=tone&&i===focusTile?0:-1;
  }
  line.style.stroke=state.path.length?variants[state.tiles[state.path[0]]].color:'transparent';
  line.setAttribute('points',state.path.map(i=>(50+i%side*100)+','+(50+Math.floor(i/side)*100)).join(' '));
  glow.textContent=done?'Next grove':'Light path';glow.disabled=!done&&state.path.length<3;
  undo.textContent=state.path.length?'Clear path':'Undo';
  undo.disabled=!state.path.length&&!state.history.length;hint.disabled=done;skip.hidden=done;
 }
 function tileAt(x,y){
  const el=document.elementFromPoint(x,y)?.closest('[data-grove-tile]');
  return el&&board.contains(el)?Number(el.dataset.groveTile):-1;
 }
 board.addEventListener('keydown',event=>{
  const cell=event.target.closest('[data-grove-tile]');
  const key={ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3}[event.key];
  if(!cell||key===undefined)return;
  event.preventDefault();
  let i=Number(cell.dataset.groveTile);
  const step=[-side,1,side,-1][key];
  for(let j=0;j<side;j++){
   const candidate=i+step;
   if(!neighbors(i).includes(candidate))break;
   i=candidate;
   if(state.tiles[i]){focusTile=i;render();cells[i].focus();break;}
  }
 });
 board.addEventListener('pointerdown',event=>{
  ignoreClick=false;
  const target=event.target.closest('[data-grove-tile]');
  if(!target||target.disabled||!event.isPrimary||event.button!==0)return;
  activePointer={id:event.pointerId,i:Number(target.dataset.groveTile),x:event.clientX,y:event.clientY,previous:state,dragging:false};
 });
 board.addEventListener('pointermove',event=>{
  const p=activePointer;
  if(!p||p.id!==event.pointerId)return;
  const distance=Math.hypot(event.clientX-p.x,event.clientY-p.y);
  if(!p.dragging){
   if(distance<8)return;
   p.dragging=true;
   board.setPointerCapture?.(event.pointerId);
   state={...state,path:[]};choose(p.i,true);
  }
  const steps=Math.max(1,Math.ceil(distance/10));
  for(let k=1;k<=steps;k++){
   const i=tileAt(p.x+(event.clientX-p.x)*k/steps,p.y+(event.clientY-p.y)*k/steps);
   if(i>=0&&i!==state.path.at(-1))choose(i,true);
  }
  p.x=event.clientX;p.y=event.clientY;
 });
 function finishPointer(event,abort=false){
  const p=activePointer;
  if(!p||p.id!==event.pointerId)return;
  activePointer=null;
  if(!p.dragging)return;
  ignoreClick=true;
  if(abort){state=p.previous;render();return;}
  if(state.path.length>=3)commit();
  else note('Link at least three matching flowers to light a path.');
 }
 board.addEventListener('pointerup',finishPointer);
 board.addEventListener('pointercancel',event=>finishPointer(event,true));
 render();
 return root;
}
