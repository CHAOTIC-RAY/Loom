export const levelCap=Number.MAX_SAFE_INTEGER-1;
export const safeRound=n=>Number.isSafeInteger(n)&&n>=0?Math.min(n,levelCap):0;
export const nextRound=n=>Math.min(safeRound(n)+1,levelCap);
export function gameRandom(round,salt=0){
 let state=(safeRound(round)^Math.floor(safeRound(round)/4294967296)^salt)>>>0;
 return ()=>{
  state=(state+0x9e3779b9)>>>0;
  let x=state;x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);
  return ((x^(x>>>15))>>>0)/4294967296;
 };
}
const pick=(values,random)=>values[Math.floor(random()*values.length)];
const neighbors=Array.from({length:16},(_,i)=>[i>=4?i-4:-1,i%4<3?i+1:-1,i<12?i+4:-1,i%4?i-1:-1].filter(n=>n>=0));
let trails;
export function gardenTrail(round){
 if(!trails){
  trails=new Map();
  function walk(path,seen){
   const i=path.at(-1);
   if(i===15){
    if(!trails.has(path.length))trails.set(path.length,[]);
    trails.get(path.length).push(path);return;
   }
   for(const to of neighbors[i])if(!(seen&(1<<to)))walk([...path,to],seen|(1<<to));
  }
  walk([0],1);
 }
 const rng=gameRandom(round,0x22613);
 const lengths=round<8?[9,11]:round<24?[9,11,13]:[9,11,13,15];
 return pick(trails.get(pick(lengths,rng)),rng);
}
let covers;
export function loopCover(round){
 if(!covers){
  covers=[];
  const board=[];
  const moves=[3,5,6,9,10,12];
  function fit(i){
   if(i===16){covers.push(board.slice());return}
   const x=i%4,y=i>>2;
   for(const mask of moves){
    const north=y?Boolean(board[i-4]&4):false,west=x?Boolean(board[i-1]&2):false;
    if(Boolean(mask&1)!==north||Boolean(mask&8)!==west||x===3&&(mask&2)||y===3&&(mask&4))continue;
    board[i]=mask;fit(i+1);
   }
  }
  fit(0);
 }
 return pick(covers,gameRandom(round,0xbf98));
}
export function pairsForRound(round){
 const count=round<2?4:round<5?6:round<10?8:10;
 const rng=gameRandom(round,0xd766),pool=Array.from({length:10},(_,i)=>i);
 function shuffle(items){
  for(let i=items.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[items[i],items[j]]=[items[j],items[i]]}
  return items;
 }
 const faces=shuffle(pool).slice(0,count);
 return shuffle([...faces,...faces]);
}
export function readPuzzleRound(game){
 try{return safeRound(Number(globalThis.localStorage?.getItem('loom-puzzle-level-v1:'+game)??0))}catch{return 0}
}
export function rememberPuzzleWin(game,round){
 try{
  const next=nextRound(round);
  if(next>readPuzzleRound(game))globalThis.localStorage?.setItem('loom-puzzle-level-v1:'+game,String(next));
 }catch{} // A storage failure must not stop the player continuing this session.
}
