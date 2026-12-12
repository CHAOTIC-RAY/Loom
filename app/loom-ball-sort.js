import {bindQuickTouchTaps} from './loom-quick-touch.js';
import {gameRandom,nextRound,readPuzzleRound,rememberPuzzleWin,safeRound} from './loom-puzzle-levels.js';

export const tubeCapacity=4;
const colors=[
 ['Rose','♥'],['Mint','◆'],['Lilac','✦'],['Gold','▲'],['Ocean','✚'],['Berry','☾'],
 ['Peach','\u25b2'],['Teal','\u271a']
];

export function topBallStack(tube){
 const color=tube?.at(-1);
 if(color===undefined)return 0;
 let size=1;
 while(tube[tube.length-size-1]===color)size++;
 return size;
}

export function moveBall(board,from,to){
 if(from===to)return null;
 const source=board[from],target=board[to],color=source?.at(-1);
 if(color===undefined||!target||target.length>=tubeCapacity||(target.length&&target.at(-1)!==color))return null;
 const size=Math.min(topBallStack(source),tubeCapacity-target.length);
 const next=board.slice();
 next[from]=source.slice(0,-size);next[to]=[...target,...source.slice(-size)];
 return next;
}
const complete=tube=>tube.length===tubeCapacity&&tube.every(color=>color===tube[0]);
export const ballSortSolved=board=>board.every(tube=>!tube.length||complete(tube));

// Every original run above the bottom must move at least once; of the
// bottom runs, at most one per color can stay in its original tube.
export function ballSortMoveFloor(board){
 let runs=0;
 const bottom=new Set();
 for(const tube of board){
  if(!tube.length)continue;
  bottom.add(tube[0]);runs++;
  for(let i=1;i<tube.length;i++)if(tube[i]!==tube[i-1])runs++;
 }
 return runs-bottom.size;
}

export function makeBallSort(round=0){
 round=safeRound(round);
 const count=round===0?3:round===1?4:round<5?5:round<10?6:round<17?7:8;
 const random=gameRandom(round,0x51b8a11);
 if(round===0)return {board:[[0,0],[1,1,2],[2,2,2,1],[],[0,0,1]],solution:[[1,3],[4,1],[2,1],[4,0],[3,2]]};
 const target=count*2;
 let best=null,bestFloor=-1;
 for(let attempt=0;attempt<32;attempt++){
  const candidate=scramble(count,36,random);
  const floor=ballSortMoveFloor(candidate.board);
  if(floor>bestFloor){best=candidate;bestFloor=floor}
  if(floor>=target)return candidate;
 }
 return best;
}

function scramble(count,steps,random){
 let board=Array.from({length:count+2},(_,i)=>i<count?Array(tubeCapacity).fill(i):[]);
 const signature=tubes=>tubes.map(t=>t.join('')).sort().join('|');
 const visited=new Set([signature(board)]),solution=[];
 for(let i=0;i<steps;i++){
  const options=[];
  for(let from=0;from<board.length;from++){
   const source=board[from], color=source.at(-1);
   const run=topBallStack(source);
   if(!run)continue;
   for(let to=0;to<board.length;to++){
    const target=board[to];
    if(from===to||target.length===tubeCapacity)continue;
    for(let k=1;k<=Math.min(run,tubeCapacity-target.length);k++){
     // A reverse can only leave an empty or color-matching destination.
     if(k<source.length&&source[source.length-k-1]!==color)continue;
     // If the forward source has more matching balls, the destination
     // must fill after exactly k balls so the remainder stays in place.
     if(target.at(-1)===color&&source.length!==tubeCapacity)continue;
     if(!target.length&&k===source.length)continue; // Only renames a tube.
     const next=board.slice();
     next[from]=source.slice(0,-k);next[to]=[...target,...source.slice(-k)];
     const key=signature(next);
     if(visited.has(key))continue;
     const mixed=Number(target.length>0&&target.at(-1)!==color);
     options.push({next,key,from,to,weight:k===1?2+mixed*7:1+mixed*3});
    }
   }
  }
  if(!options.length)break;
  let pick=random()*options.reduce((sum,option)=>sum+option.weight,0);
  const step=options.find(option=>(pick-=option.weight)<0)??options.at(-1);
  board=step.next;visited.add(step.key);solution.unshift([step.to,step.from]);
 }
 return {board,solution};
}

export function mountBallSort({node,add,button,onPlay}){
 let round=readPuzzleRound('balls'),initial,board,history,selected=null,won=false,tubes=[],glasses=[],painted=[];
 const level=node('p','','quiet-games-level');
 const stage=node('div',null,'loom-ball-stage');
 let drag=null;
 stage.setAttribute('role','group');
 stage.setAttribute('aria-label','Ball Sort tubes');
 const status=node('p','','quiet-games-status loom-ball-status');
 status.setAttribute('role','status');
 const undo=button('Undo',()=>{
  if(!history.length)return;
  board=history.pop();selected=null;won=false;
  paint('Last move undone.');
 });
 const restart=button('Restart',()=>start(round,'Puzzle restarted.'));
 const next=button('Next level',()=>{if(won)start(nextRound(round),'New puzzle ready.')});
 next.classList.add('loom-ball-next');
 const actions=add(node('div',null,'loom-ball-actions'),restart,undo,next);
 const footer=add(node('div',null,'loom-ball-footer'),status,actions);
 const root=add(node('section',null,'quiet-games-play quiet-games-level-play loom-ball-sort'),level,stage,footer);
 function start(nextRoundNumber,message='Choose a tube to lift its top color.'){
  finishDrag();round=nextRoundNumber;initial=makeBallSort(round).board;board=initial;history=[];selected=null;won=false;
  glasses=[];painted=[];
  tubes=board.map((_,index)=>{
   const b=button('',()=>tap(index),'loom-ball-tube');b.dataset.tubeIndex=String(index);
   const glass=node('span',null,'loom-ball-glass');glass.setAttribute('aria-hidden','true');glasses.push(glass);
   const number=node('span',String(index+1),'loom-ball-tube-number');number.setAttribute('aria-hidden','true');
   b.append(glass,number);return b;
  });
  stage.dataset.tubes=String(board.length);
  stage.replaceChildren(...tubes);paint(message);
 }
 function tap(index){
  if(won)return;
  if(selected===index){selected=null;paint('Choose a tube to lift its top color.');return}
  if(selected===null){
   if(!board[index].length){paint('Choose a tube with a ball.');return}
   selected=index;paint(colors[board[index].at(-1)][0]+' selected. Choose another tube.');return;
  }
  const moved=moveBall(board,selected,index);
  if(!moved){
   paint(board[index].length===tubeCapacity?'That tube is full. Try another tube.':'Try an empty tube or one with the same color on top.');
   return;
  }
  if(!history.length)onPlay?.();
  const count=moved[index].length-board[index].length;
  history.push(board);board=moved;selected=null;won=ballSortSolved(board);
  if(won)rememberPuzzleWin('balls',round);
  paint(won?'Nicely sorted. Ready for the next level?':complete(board[index])?'One color sorted.':count>1?count+' matching balls moved.':'Choose the next ball.',index,count);
 }
 function paint(message,movedTo=-1,movedCount=0){
  level.textContent='Level '+(round+1);
  status.textContent=message;
  undo.disabled=!history.length;
  restart.disabled=!history.length&&selected===null;
  next.disabled=!won;
  for(const [index,tube] of board.entries()){
   const b=tubes[index];
   const sorted=complete(tube);
   b.setAttribute('aria-label','Tube '+(index+1)+(tube.length?': '+Array.from(tube).reverse().map(c=>colors[c][0]).join(', ')+', top to bottom':': empty')+(sorted?', sorted':''));
   b.setAttribute('aria-pressed',String(selected===index));
   b.dataset.sorted=String(sorted);
   b.dataset.occupied=String(Boolean(tube.length));
   b.disabled=won;

   const glass=glasses[index];
   if(tube!==painted[index]){
    glass.replaceChildren(...tube.map((color,i)=>{
     const ball=node('span',colors[color][1],'loom-sort-ball');
     ball.dataset.color=String(color);
     if(movedTo===index&&i>=tube.length-movedCount)ball.dataset.dropped='true';
     return ball;
    }));
    painted[index]=tube;
   }
   const stack=selected===index?topBallStack(tube):0;
   Array.from(glass.children).forEach((ball,i)=>{
    if(i>=tube.length-stack)ball.dataset.lifted='true';
    else delete ball.dataset.lifted;
   });
  }
  if(won)next.focus({preventScroll:true});
 }
 function finishDrag(){
  if(!drag)return null;
  const previous=drag.previous;
  delete glasses[drag.from]?.dataset.dragging;
  drag.ghost.remove();drag=null;
  return previous;
 }
 bindQuickTouchTaps(stage,'button[data-tube-index]',b=>tap(Number(b.dataset.tubeIndex)),{
  start(source){
   const from=Number(source.dataset.tubeIndex),tube=board[from];
   if(won||!tube?.length)return false;
   const stack=topBallStack(tube),ghost=node('span',null,'loom-ball-drag');
   ghost.setAttribute('aria-hidden','true');
   const original=glasses[from].children;
   const size=original[original.length-1].getBoundingClientRect().width;
   ghost.style.setProperty('--drag-ball-size',size+'px');
   for(const ball of tube.slice(-stack)){
    const piece=node('span',colors[ball][1],'loom-sort-ball');piece.dataset.color=String(ball);ghost.append(piece);
   }
   drag={from,previous:selected,ghost,bounds:stage.getBoundingClientRect()};
   selected=from;glasses[from].dataset.dragging='true';
   stage.append(ghost);paint('Drag the selected color to a matching or empty tube.');return true;
  },
  move(event){
   if(drag)drag.ghost.style.transform='translate3d('+(event.clientX-drag.bounds.left)+'px,'+(event.clientY-drag.bounds.top)+'px,0) translate(-50%,-64%)';
  },
  drop(source,target){finishDrag();if(selected===Number(source.dataset.tubeIndex))tap(Number(target.dataset.tubeIndex))},
  cancel(){
   if(!drag)return;
   selected=finishDrag();
   paint(selected===null?'Choose a tube to lift its top color.':'Selection kept. Choose a destination.');
  }
 });
 start(round);
 return {root,stop(){if(drag){selected=finishDrag();paint('Choose a tube to lift its top color.')}}};
}
