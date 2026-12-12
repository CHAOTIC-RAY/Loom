// Native 30×30 sprites for Home. Coat choice and breed select pixels, never a filtered photo.
export const TILE=30;
const tones={
 cat:['#ad687a','#dc929c','#f7b9af','#ffe6ca','#9d5f79','#633e56','#e38489'],
 dog:['#9a5946','#c4865e','#e5ad77','#ffe1b5','#834a3f','#503a3c','#c75d67'],
 duck:['#c38243','#e0a648','#f6ca69','#fff0ad','#b98140','#654448','#eb8c50'],
 cockatiel:['#7a637a','#aa929f','#d6bdba','#ffe5a0','#aa734f','#58414f','#e69559'],
 bunny:['#946c95','#be92b5','#e3b4cb','#f9ddd6','#ab6895','#58405b','#d77897'],
 frog:['#647548','#82a367','#add188','#efe6ac','#6d8b57','#49503e','#d4907e'],
 fox:['#9e5045','#d4754a','#f69563','#ffdfbb','#7f504c','#573c4b','#dd786b'],
 bear:['#9c623f','#bd8456','#dea573','#ffe0b0','#966042','#583f45','#d2856d'],
 otter:['#986453','#be8972','#dda989','#ffe5c1','#8c5b53','#543c49','#e29386'],
 axolotl:['#bd627e','#ea8eaa','#fac0bd','#ffe2d8','#cf6091','#634059','#ed7895'],
 penguin:['#5d5a75','#79758e','#aaa5b5','#fff1d7','#72687c','#42394f','#dd9654'],
 turtle:['#63754f','#82a16e','#acbd80','#f0d8a1','#92654d','#504636','#d89565'],
 hedgehog:['#8b6358','#ae896b','#c7ab86','#f8d8af','#785848','#5a4146','#d69273'],
 raccoon:['#766177','#9b8191','#baa7a8','#eedbcc','#63536c','#48364a','#df8a87'],
 fawn:['#995a4c','#c28062','#e6ab80','#ffe1ba','#a05e54','#5c3d47','#d98d88'],
 parakeet:['#456d75','#689f9c','#99c1aa','#f9dfad','#507981','#433d54','#e2a468'],
 alpaca:['#ad805d','#cb9f75','#ecc49a','#ffebc8','#af7860','#6a4b51','#d99989'],
 squirrel:['#99553f','#c87d53','#e6a768','#ffe0af','#965640','#60404a','#e48a72'],
 'red-panda':['#9c4c48','#c36455','#e68864','#ffe1c7','#76494c','#503749','#dd8879'],
 hamster:['#b36f49','#d99a58','#f6bd80','#ffe7c3','#a8644f','#65434b','#e89993']
};
const tabby=['#9f687d','#dc929e','#f2afa9','#ffe7ce','#965875','#674054','#de7d8c'];
const petal=['#b57485','#e69d9d','#f4bcae','#ffe6ca','#aa657c','#70475c','#db8192'];
const oat=['#b18d83','#d8b69a','#efd0a9','#fff0ce','#9b82a7','#605270','#d1959b'];
const looks={
 tabby:{tone:tabby,pattern:'stripes'},
 tuxedo:{tone:['#554753','#736373','#94858b','#fff1da','#5f4e5f','#362c46','#db8c99'],pattern:'tuxedo'},
 calico:{tone:['#975e5e','#d29676','#f4bc83','#ffe9cb','#755366','#57404e','#de8595'],pattern:'calico'},
 'petal-stripes':{tone:petal,pattern:'stripes'},'petal-spots':{tone:petal,pattern:'spots'},'petal-points':{tone:petal,pattern:'points'},
 'oat-stripes':{tone:oat,pattern:'stripes'},'oat-spots':{tone:oat,pattern:'spots'},'oat-points':{tone:oat,pattern:'points'},
 spaniel:{shape:'spaniel',tone:['#a47654','#cb925d','#f2bd82','#ffe9bd','#a67550','#604454','#db826f']},
 poodle:{shape:'poodle',tone:['#665064','#846b78','#ae8d93','#ead1a9','#594863','#46354c','#d18b9e']},
 corgi:{shape:'corgi',tone:['#955b3f','#d89256','#f1bb70','#ffe7b7','#665367','#4b3749','#e58a79']},
 butter:{tone:['#c6944b','#eab657','#ffda7a','#fff0ad','#b58a4d','#72534b','#e48447']},
 lavender:{tone:['#786885','#ae98b5','#d5c3d4','#fff0d1','#81748d','#5b425f','#d289a1']},
 sage:{tone:['#758564','#a4b286','#c7cc9d','#fff0bf','#7f946d','#56533e','#db9a56']},
 crested:{tone:['#8e7586','#b59aab','#e1bdb3','#ffe784','#a87451','#604455','#e58845']},
 budgie:{shape:'budgie',tone:['#557290','#78a3c3','#acc8dc','#fff1df','#4f6789','#4b4664','#dbac65']},
 lovebird:{shape:'lovebird',tone:['#6f7d52','#9fad73','#c3c991','#ffc095','#d28275','#543d50','#e4986e']}
};
// Palette slots: shaded, main, lit, cream, markings, outline/eyes, accent.
const shades={cat:1,dog:1,bunny:1,fawn:1,fox:1,'red-panda':1};
function painter(){
 const grid=new Int8Array(TILE*TILE);grid.fill(-1);
 const put=(x,y,c)=>{if(x>=1&&x<TILE-1&&y>=1&&y<TILE-1)grid[y*TILE+x]=c;};
 function box(x,y,w,h,c){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)put(i,j,c)}
 function oval(cx,cy,rx,ry,c){
  for(let y=Math.max(1,Math.floor(cy-ry));y<=cy+ry;y++)for(let x=Math.max(1,Math.floor(cx-rx));x<=cx+rx;x++){
   if(((x-cx)/rx)**2+((y-cy)/ry)**2<=1)put(x,y,c)
  }
 }
 function poly(pts,c){
  for(let y=1;y<TILE-1;y++)for(let x=1;x<TILE-1;x++){
   let on=false;
   for(let n=0,k=pts.length-1;n<pts.length;k=n++){
    const [xx,yy]=pts[n],[ax,ay]=pts[k];
    if((yy>y)!==(ay>y)&&x<(ax-xx)*(y-yy)/(ay-yy)+xx)on=!on;
   }
   if(on)put(x,y,c);
  }
 }
 function line(x0,y0,x1,y1,c,w=1){
  const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let err=dx+dy;
  for(;;){box(x0,y0,w,w,c);if(x0===x1&&y0===y1)break;const e=2*err;if(e>=dy){err+=dy;x0+=sx}if(e<=dx){err+=dx;y0+=sy}}
 }
 const eye=(x,y)=>{box(x,y,2,3,5);put(x,y,3);};
 const face=(x,y,nose=6)=>{eye(x-4,y);eye(x+3,y);put(x,y+3,nose);put(x+1,y+3,nose);put(x+1,y+4,5);};
 const neck=(x,y)=>{line(x-5,y,x+3,y+1,4,2);put(x+2,y+2,6);};
 const ear=(x,y,flip=false)=>poly(flip?[[x-3,y+7],[x,y],[x+5,y+8]]:[[x-4,y+8],[x,y],[x+4,y+7]],1);
 const earInner=(x,y)=>poly([[x-2,y+5],[x,y+1],[x+3,y+5]],6);
 const toe=(x,y,c=3)=>{oval(x,y,3,2,c);put(x+1,y,0);};
 const body=(x=16,y=22)=>{oval(x,y,7,6,0);oval(x,y-1,6,5,1);oval(x+2,y+1,4,4,3);};
 const pointed=(x,y)=>{ear(x-5,y-9);ear(x+5,y-9,true);earInner(x-5,y-8);earInner(x+5,y-8);oval(x,y,8,6,1);oval(x-2,y-3,6,3,2);};
 const curves=(x,y,pattern)=>{
  if(pattern==='stripes'){line(x-3,y-4,x-2,y-2,4);line(x,y-5,x,y-2,4);line(x+3,y-4,x+3,y-2,4);line(x-7,y+1,x-4,y+2,4);line(x+5,y+2,x+7,y+1,4)}
  if(pattern==='spots'){oval(x-4,y-3,2,1.6,4);oval(x+4,y-4,1.7,1.5,4);oval(x+5,y+2,1.4,1.3,4);}
  if(pattern==='points'){oval(x-5,y-4,2.2,1.3,4);oval(x+5,y-4,2.5,1.5,4);oval(x,y+2,5.5,2.5,4);}
  if(pattern==='calico'){oval(x-5,y-1,3,3,4);oval(x+4,y-3,3,2,2);put(x+2,y-1,4);}
  if(pattern==='tuxedo'){oval(x,y+2,3,4,3);line(x,y-4,x,y,3);}
 };
 return {grid,put,box,oval,poly,line,eye,face,neck,ear,earInner,toe,body,pointed,curves};
}
export function petPixelSprite({id,look='original',stage=0}={}){
 if(typeof id!=='string'||!Object.hasOwn(tones,id))return null;
 const c=painter(),{grid,put,box,oval,poly,line,eye,face,neck,ear,earInner,toe,body,pointed,curves}=c;
 const spec=Object.hasOwn(looks,look)?looks[look]:{},palette=spec.tone||tones[id],type=spec.shape||id,pattern=spec.pattern||'stripes';
 switch(type){
  case 'cat':
   oval(8,23,5,5,0);oval(7,20,4,4,1);line(4,21,8,22,4);
   body(16,22);if(pattern==='spots'||pattern==='calico'){oval(11,22,2,1.5,4);oval(17,25,2,1.4,4)}else if(pattern==='stripes')line(10,23,12,23,4);
   pointed(17,13);curves(17,13,pattern);if(pattern!=='points')oval(17,16,4,2.8,3);
   face(17,13);neck(16,19);toe(14,26,pattern==='points'?4:3);toe(21,26,pattern==='points'?4:3);break;
  case 'dog':case 'spaniel':case 'corgi':case 'poodle':
   oval(7,23,5,3,1);oval(5,21,3,3,2);
   body(15,22);
   if(type==='corgi'){ear(12,5);ear(23,5,true);earInner(12,6);earInner(23,7);}
   if(type==='poodle'){for(const [x,y,z] of [[9,12,4],[12,8,3],[18,7,5],[23,10,4],[23,16,5],[13,24,4],[20,24,4]])oval(x,y,z,z,1);}
   else if(type!=='corgi'){oval(10,16,4,6,4);oval(23,16,4,type==='spaniel'?8:5,4);oval(10,15,3,5,1);}
   oval(17,13,7,type==='poodle'?5.4:6,1);oval(15,10,5,3,2);oval(18,16,5,3.7,3);if(type!=='poodle')line(16,8,18,14,3,2);
   if(type==='spaniel'){line(8,13,7,20,2);line(24,13,25,22,2)}
   if(type==='poodle'){oval(16,8,4,2,2);oval(22,8,3,2,1);oval(13,21,3,2,2);}
   face(18,13,5);toe(13,26);toe(20,26);
   line(12,19,21,20,6,2);poly([[18,21],[25,21],[23,25]],6);break;
  case 'duck':
   poly([[4,20],[9,16],[15,17],[18,22],[7,25]],2);oval(13,21,9,6,1);oval(13,19,6,4,2);
   oval(19,13,6.5,7,2);oval(18,10,4.5,3.5,3);if(look==='lavender'||look==='sage'){oval(19,11,6,4,1);put(20,7,2);}
   oval(11,20,5,3,3);line(10,20,14,22,0);
   eye(20,12);poly([[23,14],[28,15],[28,17],[23,18],[22,16]],6);line(24,16,27,16,0);toe(14,26,6);toe(19,26,6);break;
  case 'cockatiel':case 'budgie':case 'lovebird':
   poly([[11,17],[4,26],[13,26],[19,23]],0);
   oval(16,20,7,7,1);oval(19,20,5,5,2);oval(13,20,4,4,0);line(10,18,14,21,2);
   oval(19,13,6.5,6.5,type==='budgie'||type==='lovebird'?3:2);
   if(type==='cockatiel'){oval(20,12,5,5,3);poly([[16,9],[14,3],[16,6],[22,2],[20,7],[24,4],[22,9]],3);line(18,8,20,4,2);oval(17,15,2.2,2.1,6);}
   if(type==='budgie'){line(13,12,16,11,4);line(12,14,16,13,4);put(16,16,4);put(19,17,4);}
   if(type==='lovebird'){oval(20,13,5,5,3);oval(16,16,2,2,4);}
   eye(19,11);poly([[23,13],[27,14],[26,18],[23,17],[22,15]],6);toe(15,26,6);toe(20,26,6);break;
  case 'bunny':
   oval(15,22,8,5,1);oval(7,23,4,3,3);
   oval(12,8,3,7,1);oval(21,7,3.3,7,1);oval(12,8,1.6,5,6);oval(21,7,1.7,5,6);
   oval(17,16,8,6.5,1);oval(15,13,6,3,2);oval(18,19,5,3,3);face(18,15);toe(14,26);toe(21,26);break;
  case 'frog':
   oval(15,22,11,6,1);oval(15,22,7,5,3);toe(7,25,2);toe(23,25,2);
   oval(15,15,10,7,1);oval(9,11,4.8,5,2);oval(21,11,4.8,5,2);
   eye(8,9);eye(20,9);line(11,16,13,17,5);line(13,17,18,17,5);line(18,17,20,16,5);put(7,16,6);put(23,16,6);break;
  case 'fox':case 'red-panda':
   oval(8,23,6,4,0);oval(6,21,4,5,1);oval(5,18,3,2,type==='fox'?3:2);line(4,22,8,22,4);
   body(17,22);pointed(17,13);
   poly([[9,14],[15,12],[18,16],[22,12],[26,14],[22,19],[14,19]],3);
   if(type==='red-panda'){oval(12,12,3,1.4,3);oval(22,12,3,1.4,3);line(16,10,17,13,0);line(6,19,8,20,4)}
   else {line(14,9,17,11,2);line(21,9,20,11,2);}
   face(18,14,5);toe(14,26,0);toe(21,26,0);break;
  case 'bear':case 'hamster':
   oval(15,22,type==='hamster'?9:8,6,1);oval(16,23,6,4,3);
   oval(9,9,4.3,4.8,1);oval(22,9,4.3,4.8,1);oval(9,10,2,2,4);oval(22,10,2,2,4);
   oval(15.5,15,9,7,1);oval(14,11,7,3,2);oval(16,18,type==='hamster'?7:5,3,3);
   face(16,14,5);if(type==='hamster'){oval(10,18,2.5,1.5,6);oval(22,18,2.5,1.5,6);toe(15,22,6);toe(19,22,6);}
   toe(11,26,2);toe(21,26,2);break;
  case 'otter':
   oval(7,24,6,2,0);oval(15,22,8,6,1);oval(15,22,5,4,3);
   oval(10,11,3,3,0);oval(23,11,3,3,0);oval(17,15,9,7,1);oval(16,12,6,3,2);oval(18,18,7,3.5,3);
   face(18,14,5);line(16,18,18,19,4);line(22,18,20,19,4);toe(13,26,1);toe(22,26,1);break;
  case 'axolotl':
   poly([[5,19],[2,15],[3,22],[8,26],[15,25],[14,20]],1);oval(13,22,7,5,2);toe(10,25,2);toe(18,25,2);
   for(const [x,y,a,b] of [[13,12,10,6],[12,15,7,11],[12,17,7,17],[23,11,26,5],[24,14,28,9],[24,16,28,15]]){line(x,y,a,b,4,2);put(a+1,b,6);}
   oval(18,16,8.5,6.7,2);oval(18,13,6.5,3.1,3);eye(13,14);eye(21,14);line(17,18,20,18,5);put(14,18,6);put(23,18,6);break;
  case 'penguin':
   oval(15,19,8,8.5,1);oval(15,13,7,7,1);oval(16,20,5.6,6,3);oval(12.5,13,3.5,4,3);oval(18.5,13,3.5,4,3);
   poly([[7,17],[4,23],[8,25],[10,21]],0);poly([[22,17],[26,22],[23,25],[21,20]],0);
   eye(12,13);eye(18,13);poly([[14,15],[19,15],[16,19]],6);toe(11,26,6);toe(20,26,6);break;
  case 'turtle':
   toe(8,25,1);toe(18,25,1);toe(23,23,1);poly([[4,20],[2,19],[3,23],[8,23]],1);
   oval(12,18,9,7,4);oval(11,16,7,5,0);oval(11,14,4,2,2);line(7,15,10,18,3);line(15,14,12,18,3);line(5,19,17,19,4);
   oval(22,17,6,5,1);oval(21,15,4,2,2);eye(23,16);put(25,19,6);break;
  case 'hedgehog':
   oval(12,20,10,7,4);
   for(const [x,y] of [[4,17],[6,13],[10,11],[14,11],[18,13],[4,22],[10,18],[13,16],[14,21],[8,21]])poly([[x-2,y+2],[x,y-2],[x+2,y+2]],x%3===0?2:0);
   oval(18,20,7.6,5.9,3);oval(17,15,3,2.2,2);eye(19,17);put(25,21,5);put(24,22,5);toe(13,26,2);toe(20,26,2);break;
  case 'raccoon':
   oval(7,23,5.5,4,1);oval(6,19,4,3.9,1);line(4,19,8,21,4);line(4,23,8,24,4);
   body(17,22);oval(10,9,3.5,4,0);oval(23,9,3.5,4,0);oval(10,10,2,2,2);oval(23,10,2,2,2);oval(17,14,9,6.5,1);oval(17,15,7,5,3);
   oval(13,14,4,2.8,4);oval(21,14,4,2.8,4);face(17,13,5);toe(14,26,0);toe(21,26,0);break;
  case 'fawn':
   oval(10,22,8,5,1);oval(12,24,6,2.5,3);
   for(const [x,y] of [[6,19],[10,18],[12,20],[7,22],[14,22]])put(x,y,3);
   poly([[14,22],[15,14],[21,14],[23,24]],1);oval(19,16,7,6,1);oval(22,18,5,3.2,3);
   poly([[15,11],[7,7],[11,14],[15,15]],2);poly([[19,11],[25,5],[25,11],[22,14]],2);put(12,11,6);put(24,9,6);
   eye(20,14);put(26,17,5);toe(14,25,0);toe(20,26,0);break;
  case 'parakeet':
   poly([[13,17],[3,25],[15,25],[19,23]],0);oval(16,20,8,7,1);oval(14,21,6,4,0);
   for(let j=0;j<4;j++){line(11+j,18+j,14+j,19+j,2);}
   oval(20,13,6,6,3);oval(17,10,3,2.7,2);eye(20,12);poly([[24,13],[28,14],[27,17],[23,16]],6);put(17,15,4);toe(15,26,6);toe(21,26,6);break;
  case 'alpaca':
   oval(11,20,8,6.5,1);for(const [x,y] of [[6,19],[8,16],[14,16],[15,21],[6,23]])oval(x,y,2.7,2,2);
   box(7,23,3,5,0);box(15,23,3,5,0);oval(19,15,5,8,2);oval(19,11,6.8,5.5,2);oval(16,6,2,4,1);oval(21,6,2,4,1);oval(22,12,4,3,3);eye(19,9);put(25,12,4);line(16,15,21,16,6,2);break;
  case 'squirrel':
   oval(7,17,5.5,8,0);oval(8,15,5,7,1);oval(7,13,3.8,5,2);line(6,12,4,16,2);body(18,22);
   ear(16,5);ear(22,6,true);oval(20,13,7,6,1);oval(21,14,5,4,3);eye(20,11);put(25,14,5);
   oval(20,21,3.1,3.6,4);line(18,19,22,19,0);toe(16,26,2);toe(23,26,2);break;
 }
 // Growth preserves the underlying pixel design and coat. Clear one lower contour notch on the baby tail.
 if(stage===2&&shades[id])put(17,27,0);
 const base=grid.slice();
 for(let y=0;y<TILE;y++)for(let x=0;x<TILE;x++){
  const i=y*TILE+x;if(base[i]>=0)continue;
  if(x&&base[i-1]>=0||x<TILE-1&&base[i+1]>=0||y&&base[i-TILE]>=0||y<TILE-1&&base[i+TILE]>=0)grid[i]=5;
 }
 return {width:TILE,height:TILE,pixels:grid,palette};
}
