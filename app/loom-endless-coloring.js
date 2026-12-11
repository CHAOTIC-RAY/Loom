// Number + version is a permanent artwork identity: saved color edits address
// region indexes. Keep the v1 geometry and index order stable over app updates.
const version='endless-v1-',progressKey='loom-coloring-endless-level-v1';
const levelPattern=/^endless-v1-([1-9][0-9]{0,15})$/u;
const TAU=2*Math.PI;
const fmt=n=>Number(n.toFixed(2));
const xy=(x,y)=>fmt(x)+' '+fmt(y);
const at=(x,y,r,a)=>xy(x+r*Math.cos(a),y+r*Math.sin(a));
const valid=n=>Number.isSafeInteger(n)&&n>=1;
const inc=n=>Math.min(Number.MAX_SAFE_INTEGER,n+1);
export const nextEndlessColorLevel=inc;

function seedRng(level){
 let state=(level%4294967296 ^ Math.imul(Math.floor(level/4294967296),2654435761) ^ 0xa24baed5)>>>0;
 return (min,max)=>{
  state=(state+0x6d2b79f5)>>>0;
  let n=Math.imul(state^(state>>>15),1|state);
  n^=n+Math.imul(n^(n>>>7),61|n);n=(n^(n>>>14))>>>0;
  return min+Math.floor(n/4294967296*(max-min+1));
 };
}
const disk=(x,y,r)=>'M'+xy(x-r,y)+'a'+r+' '+r+' 0 1 0 '+(r*2)+' 0a'+r+' '+r+' 0 1 0 '+(-r*2)+' 0Z';
const family=[
 {name:'Petal mandala',hint:'A layered bloom with repeating petal rings.'},
 {name:'Wildflower posy',hint:'Three blossoms on long, curved stems.'},
 {name:'Leaf wreath',hint:'Leaves orbit a small central bloom.'},
 {name:'Night garden',hint:'A moon and little blossoms in a night sky.'},
];

export function endlessColoringPage(level){
 if(!valid(level))return null;
 const random=seedRng(level),regions=[],lines=[];
 const kind=(level-1)%family.length,{name,hint}=family[kind];
 const turn=random(0,355)*Math.PI/180;
 const add=(label,d)=>regions.push({label,d});
 const bloom=(label,x,y,min,max,count,phase,flare,vein=false)=>{
  const gap=TAU/count;
  for(let index=0;index<count;index++){
   const angle=phase+index*gap,edge=gap*.26,radius=max*(1-random(0,10)/100),middle=min+(max-min)*flare;
   const a=(r,offset=0)=>at(x,y,r,angle+offset);
   add(label+' '+(index+1),'M'+a(min,-edge*.42)+'C'+a(middle,-edge*1.4)+' '+a(radius,-edge*.9)+' '+a(radius)+
    'C'+a(radius,edge*.9)+' '+a(middle,edge*1.4)+' '+a(min,edge*.42)+'Q'+a(min*.93)+' '+a(min,-edge*.42)+'Z');
   if(vein)lines.push('M'+a(min+5)+'Q'+a(middle,edge*.2)+' '+a(min+(radius-min)*.65));
  }
 };
 const leaf=(label,x,y,length,width,angle)=>{
  const a=(along,across)=>xy(x+length*along*Math.cos(angle)-width*across*Math.sin(angle),y+length*along*Math.sin(angle)+width*across*Math.cos(angle));
  add(label,'M'+a(0,0)+'C'+a(.22,-1.15)+' '+a(.75,-1.1)+' '+a(1,0)+'C'+a(.67,1.16)+' '+a(.22,.94)+' '+a(0,0)+'Z');
  lines.push('M'+a(.13,0)+'Q'+a(.47,.12)+' '+a(.86,0));
 };
 const fern=(label,x,y,r,count)=>{
  for(let i=0;i<count;i++){
   const a=turn+i*TAU/count;
   leaf(label+' '+(i+1),x+r*Math.cos(a),y+r*Math.sin(a),random(20,32),random(7,12),a+random(22,46)*Math.PI/180);
  }
 };
 const dot=(label,x,y,r)=>add(label,disk(x,y,r));
 const flower=(label,x,y,r,n,a)=>{
  dot(label+' center',x,y,Math.max(5,Math.round(r*.24)));
  bloom(label+' petal',x,y,r*.3,r,n,a,.42,true);
 };
 const stem=(x,y,dx)=>lines.push('M'+xy(x,y)+'Q'+xy(x+dx,y+85)+' '+xy(160+dx*.1,283));
 if(kind===0){
  const n=random(7,11),r=random(101,111);
  dot('Medallion center',160,160,random(11,16));
  bloom('Inner petal',160,160,21,54,n,turn,.47,true);
  bloom('Outer petal',160,160,59,r,n,turn+Math.PI/n,.65,true);
  fern('Border leaf',160,160,110,random(6,8));
 }else if(kind===1){
  const x=random(139,178),y=random(74,91),leftY=random(126,151),rightY=random(127,158);
  stem(x,y+25,-28);stem(82,leftY+14,42);stem(238,rightY+13,-47);
  leaf('Left stem leaf',128,220,45,11,3.7);leaf('Right stem leaf',197,223,46,12,5.65);
  leaf('Lower leaf',158,253,40,10,2.75);
  flower('Tall blossom',x,y,random(43,54),random(7,10),turn);
  flower('Left blossom',82,leftY,random(28,36),random(5,7),turn);
  flower('Right blossom',238,rightY,random(26,34),random(5,7),-turn);
 }else if(kind===2){
  const n=random(8,12),r=random(85,98);
  flower('Center flower',160,160,random(39,47),random(5,9),turn);
  lines.push('M'+at(160,160,r,0)+'a'+r+' '+r+' 0 1 0 '+xy(-r*2,0)+'a'+r+' '+r+' 0 1 0 '+xy(r*2,0));
  fern('Wreath leaf',160,160,r,n);
  for(let i=0;i<5;i++){
   const angle=turn+(i+.5)*TAU/5;
   dot('Berry '+(i+1),160+(r+36)*Math.cos(angle),160+(r+36)*Math.sin(angle),random(4,7));
  }
 }else{
  const x=random(143,170),y=random(84,102),r=random(29,37);
  add('Crescent moon','M'+xy(x+r*.5,y-r*.84)+'A'+r+' '+r+' 0 1 0 '+xy(x+r*.55,y+r*.81)+'Q'+xy(x-r*.48,y)+' '+xy(x+r*.5,y-r*.84)+'Z');
  const stars=[[62,72],[240,75],[102,130],[220,131],[178,146],[284,118],[43,118]];
  for(const [i,[sx,sy]] of stars.entries()){
   const points=Array.from({length:8},(_,j)=>at(sx+random(-3,3),sy,j%2?3:random(7,10),j*TAU/8-Math.PI/2));
   add('Star '+(i+1),'M'+points.join('L')+'Z');
  }
  const a=random(182,202),b=random(209,232),c=random(175,202);
  stem(82,a+14,11);stem(163,b+15,-6);stem(243,c+10,-12);
  flower('Twilight blossom',82,a,random(26,33),random(5,8),turn);
  flower('Midnight blossom',163,b,random(24,29),random(6,9),turn);
  flower('Evening blossom',243,c,random(26,35),random(5,7),-turn);
  leaf('Night leaf',128,255,38,9,3.65);leaf('Evening leaf',201,237,35,9,5.63);
 }
 return {id:version+level,level,title:'Garden '+level,design:name,category:'endless',hint,regions,lines,vector:true};
}

export function readEndlessColorLevel(storage){
 try{const level=Number(storage.getItem(progressKey));return valid(level)?level:1;}catch{return 1;}
}
export function markEndlessColorLevel(storage,level){
 if(!valid(level))return false;
 try{if(level>readEndlessColorLevel(storage))storage.setItem(progressKey,String(level));return true;}catch{return false;}
}

// The small progression key can be rebuilt from the existing saved drawings.
// List only indexed keys; never walk/generate every level below the user's.
export function loadEndlessColorIndex(storage,baseKey){
 const prefix=baseKey+':';
 const rows=[];
 try{
  for(let i=0;i<storage.length;i++){
   const key=storage.key(i);
   if(!key?.startsWith(prefix))continue;
   const id=key.slice(prefix.length),level=Number(levelPattern.exec(id)?.[1]);
   if(!valid(level))continue;
   let record;try{record=JSON.parse(storage.getItem(key));}catch{continue;}
   if(!Array.isArray(record?.edits)||!record.edits.length)continue;
   const time=n=>Number.isSafeInteger(n)&&n>=0?n:0;
   rows.push({id,level,finished:record.finished===true,updatedAt:time(record.updatedAt),completedAt:time(record.completedAt)});
  }
 }catch{}
 return rows;
}
