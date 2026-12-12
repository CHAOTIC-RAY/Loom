import {W,H,homeFinish,homeThings} from './loom-home-model.js';

const C={
 line:'#765767',cream:'#fff1db',paper:'#fbded0',deep:'#674653',mint:'#e7ece0',grass:'#859e73',
 burgundy:'#a25973',pink:'#d39aa8',leaf:'#6e9567',warm:'#c78d71',oak:'#ad775f',sky:'#b8d9da'
};
const colors=['#f5baac','#f5d28f','#e8b8d6','#a9bfd2'];
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const dark=(a,t=.22)=>mix(a,'#51374e',t),light=(a,t=.43)=>mix(a,'#fff4dc',t);
function r(g,x,y,w,h,rr,c,stroke,lineWidth=1.4){g.beginPath();g.roundRect(x,y,w,h,rr);g.fillStyle=c;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=lineWidth;g.stroke()}}
function e(g,x,y,rx,ry,c,theta=0){g.beginPath();g.ellipse(x,y,rx,ry,theta,0,Math.PI*2);g.fillStyle=c;g.fill()}
function l(g,x1,y1,x2,y2,c,w=1){g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.lineCap='round';g.strokeStyle=c;g.lineWidth=w;g.stroke()}
function p(g,xy,c,stroke,w=1){g.beginPath();g.moveTo(...xy[0]);for(const pos of xy.slice(1))g.lineTo(...pos);g.closePath();g.fillStyle=c;g.fill();if(stroke){g.lineJoin='round';g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}}
function ramp(g,x,y,x2,y2,top,bottom){const grad=g.createLinearGradient(x,y,x2,y2);grad.addColorStop(0,top);grad.addColorStop(1,bottom);return grad}
const rand=i=>{const a=Math.sin(i*541.735+8.363)*43758.5453;return a-Math.floor(a)};
function fleck(g,x,y,w,h,n,shade,alpha=.28,seed=0){
 g.save();g.globalAlpha=alpha;
 for(let i=0;i<n;i++){
  const j=i+seed; e(g,x+rand(j*2)*w,y+rand(j*2+1)*h,.4+rand(j*8)*1.2,.4+rand(j*3)*.65,shade);
 }
 g.restore()
}
function clip(g,x,y,w,h){g.beginPath();g.rect(x,y,w,h);g.clip()}
function stitch(g,x,y,w,h,radius,color){
 g.save();g.setLineDash([2,4]);g.beginPath();g.roundRect(x,y,w,h,radius);g.strokeStyle=color;g.lineWidth=1.3;g.stroke();g.restore()
}
function fl(g,x,y,c,sz=1){
 for(let i=0;i<5;i++){const a=i*1.257-.3;e(g,x+Math.cos(a)*4.7*sz,y+Math.sin(a)*4.7*sz,3.3*sz,3.7*sz,c,a)}
 e(g,x,y,2.5*sz,2.4*sz,'#f8db98')
}
function leafy(g,x,y,x2,y2,c,w=7){
 l(g,x,y,x2,y2,dark(c),1.1);
 let a=Math.atan2(y2-y,x2-x);e(g,x2,y2,w,w*.45,c,a)
}
function windowFrame(g,x,y,w,h){
 r(g,x-3,y+3,w+9,h+11,8,'#a46d6f45');
 r(g,x,y,w,h,7,C.oak,dark(C.oak));
 r(g,x+6,y+6,w-12,h-12,4,ramp(g,x,y,x,y+h,'#abc9d0','#e9e4d1'));
 g.save();clip(g,x+6,y+6,w-12,h-12);
 e(g,x+20,y+h-9,32,13,'#a6b895');e(g,x+w-13,y+h-8,30,17,'#879f83');
 e(g,x+w-25,y+19,7,7,'#fff2ce');l(g,x+8,y+h-14,x+w-19,y+9,'#ffffff40',4);
 g.restore();
 l(g,x+w/2,y+6,x+w/2,y+h-5,C.oak,4);l(g,x+7,y+h/2,x+w-7,y+h/2,C.oak,4);
 r(g,x-7,y+h-2,w+14,5,2,'#c68f73',dark(C.oak),.8)
}
function room(g,s){
 const {color:trim}=homeFinish(s,'trim'),{color:wall,pattern}=homeFinish(s,'wall'),floor=homeFinish(s,'floor');
 r(g,0,0,W,H,0,ramp(g,0,0,0,H,'#f3daca','#e7bbb1'));
 fleck(g,0,0,W,H,460,'#9d6269',.14);
 e(g,300,315,270,14,'#71546327');
 r(g,30,19,540,304,12,dark(trim,.3),'#7d5465',2);
 r(g,42,29,516,122,4,ramp(g,0,30,0,150,light(wall,.18),wall));
 g.save();clip(g,43,30,514,120);
 if(pattern==='stripe'){for(let x=50;x<560;x+=16)r(g,x,30,6,120,0,light(wall,.4));}
 if(pattern==='dot'){for(let y=40;y<145;y+=14)for(let x=51;x<559;x+=14)e(g,x+(y%3),y,1.6,1.6,light(wall,.6));}
 fleck(g,42,31,515,119,630,dark(wall),.17);
 g.restore();
 windowFrame(g,87,52,84,69);windowFrame(g,430,52,84,69);
 // The little sewing print is part of the room shell, separate from draggable decor.
 r(g,274,51,52,48,5,dark(trim,.27));r(g,279,56,42,38,3,C.cream);fl(g,300,73,dark(wall,.32),1.3);l(g,300,79,298,88,C.leaf,1.2);
 r(g,39,142,522,12,2,light(trim,.24),dark(trim,.32),.8);
 g.save();clip(g,42,153,516,156);
 r(g,42,153,516,156,0,ramp(g,0,154,0,309,dark(floor.color,.12),light(floor.color,.12)));
 const groove=dark(floor.color,.18);
 if(floor.pattern==='wood'||floor.pattern==='tile'){
  const tile=floor.pattern==='tile',hh=tile?31:13.6,ww=tile?46:112;
  for(let j=0;j<13;j++){const y=153+j*hh;l(g,42,y,558,y,groove,.85);
   for(let i=-1;i<12;i++){const x=i*ww+42+((j%3)*ww/3)*(tile?0:1);l(g,x,y,x,y+hh,groove,.85);}}
 }else if(floor.pattern==='herringbone'){
  for(let x=12;x<W;x+=38)for(let y=123;y<323;y+=20){l(g,x,y,x+19,y+19,groove,.85);l(g,x+19,y+19,x+38,y,groove,.85);}
 }
 fleck(g,42,154,515,153,floor.pattern==='speckle'?1180:530,groove,.31,17);
 p(g,[[100,146],[164,146],[229,271],[149,292]],'#fff1c330');
 p(g,[[447,146],[503,146],[452,288],[381,266]],'#fff1c318');
 g.restore();
 r(g,41,308,518,7,2,trim);
 stitch(g,35,24,530,294,8,light(trim,.7)+'b0');
}
function tree(g,x,y,sz=.95){
 g.save();g.translate(x,y);g.scale(sz,sz);
 e(g,0,0,26,6,'#52674737');
 r(g,-5,-48,10,51,4,C.oak,dark(C.oak),1);
 l(g,0,-30,-16,-46,C.oak,4);l(g,0,-19,15,-45,C.oak,4);
 for(const [i,[xx,yy,rx]] of [[-16,-49,18],[17,-50,20],[1,-68,24],[0,-48,25]].entries()){
  e(g,xx,yy,rx,rx*.86,['#789767','#8aa16a','#a8b979','#91aa72'][i]);
  stitch(g,xx-rx*.55,yy-rx*.48,rx*1.1,rx,9,'#e2e4ae66')
 }
 for(const [ax,ay] of [[-15,-46],[8,-68],[21,-52],[5,-38]]){e(g,ax,ay,3.9,4,'#c77172');l(g,ax,ay-4,ax+1,ay-7,C.grass,1.2)}
 g.restore()
}
function cottage(g,s){
 const trim=homeFinish(s,'trim').color,wall=homeFinish(s,'wall').color;
 e(g,297,119,98,14,'#5d644229');
 r(g,235,64,126,58,5,wall,dark(trim,.22),1.4);
 p(g,[[215,68],[297,27],[379,67],[362,76],[233,77]],trim,dark(trim,.3),1.6);
 g.save();g.beginPath();g.moveTo(217,68);g.lineTo(297,28);g.lineTo(378,68);g.closePath();g.clip();
 for(let k=43;k<81;k+=8)l(g,214,k,382,k,light(trim,.43),.8);
 for(let x=221;x<375;x+=16)l(g,x,29,x+15,76,dark(trim,.13),.7);
 g.restore();
 r(g,284,82,27,42,[13,13,1,1],dark(trim,.03),dark(trim,.22),1.15);e(g,305,105,2.1,2.1,C.cream);
 windowFrame(g,249,84,23,20);windowFrame(g,324,84,23,20);
 r(g,281,120,34,5,2,'#dbae92');
 e(g,218,110,17,10,'#8eaa77');e(g,376,111,16,11,'#8ba779');
}
function lawn(g,s){
 const f=homeFinish(s,'ground');
 r(g,0,0,W,H,0,ramp(g,0,0,0,138,'#b2d1cd','#ede5c3'));
 e(g,493,36,19,19,'#faecbd');e(g,61,51,31,10,'#fff2dba0');e(g,88,48,27,11,'#fff4df9a');e(g,510,66,23,8,'#fff3df9a');
 e(g,101,108,180,41,'#a3b48b');e(g,495,105,187,43,'#91aa83');
 r(g,17,99,566,228,32,dark(f.color,.19));
 r(g,22,103,556,216,31,ramp(g,0,100,0,325,f.color,light(f.color,.16)),dark(f.color,.27),1.4);
 g.save();g.beginPath();g.roundRect(22,103,556,215,30);g.clip();
 for(let i=0;i<250;i++){
  const x=26+rand(i*3)*548,y=109+rand(i*3+1)*207;const c=rand(i*3+2)<.42?light(f.color,.36):dark(f.color,.08);
  if(f.pattern==='grass'){l(g,x,y,x-1.6,y-2.9,c,.78);if(i%5===0)l(g,x,y,x+2.9,y-4.4,c,.85)}
  else e(g,x,y,1+rand(i*.29),.7,c)
 }
 g.restore();
 for(let x=43;x<565;x+=21){if(x>208&&x<390)continue;r(g,x,109,4.4,19,2,'#e6d1ae','#aa9b77',.65);l(g,x-9,116,x+13,116,'#d9c49d',2)}
 cottage(g,s);
 stitch(g,26,108,548,206,29,'#e8e7b280');
}
function seat(g,c){
 r(g,-48,-49,96,41,11,dark(c,.14),dark(c,.31));
 r(g,-47,-45,94,30,10,ramp(g,0,-45,0,-13,light(c,.39),c));
 r(g,-46,-19,92,19,8,dark(c,.11));r(g,-41,-23,82,13,7,light(c,.17));
 r(g,-52,-30,16,26,6,c,dark(c,.26));r(g,36,-30,16,26,6,c,dark(c,.26));
 r(g,-42,-4,8,8,2,C.oak);r(g,34,-4,8,8,2,C.oak);
 l(g,0,-40,0,-25,dark(c,.15));stitch(g,-37,-41,74,16,6,light(c,.53));
 r(g,-32,-33,19,14,4,'#eec69a',dark(c,.21),.8);r(g,14,-34,15,13,4,'#f8dfc2',dark(c,.21),.8);
}
function pot(g,x,y,scale=1,col='#bf7c67',wet=false){
 g.save();g.translate(x,y);g.scale(scale,scale);
 p(g,[[-11,-19],[12,-19],[8,0],[-8,0]],col,dark(col,.23),1);
 r(g,-13,-20,27,5,2,light(col,.22),dark(col,.18),1);
 for(const [dx,dy,ww] of [[-8,-26,5],[8,-31,5],[-12,-40,6],[11,-49,6],[1,-54,6]]){
  leafy(g,0,-20,dx,dy,dx%2===0?'#819d6b':'#6c936a',ww);
  if(wet)fl(g,dx,dy,'#e7a3b6',.73);
 }
 g.restore();
}
function pond(g,c){
 e(g,0,-3,53,26,'#71908265');e(g,0,-8,47,23,'#ded0aa');e(g,0,-8,40,18,c);e(g,-4,-10,32,12,light(c,.18));e(g,-13,-13,8,4,'#71966b');fl(g,-11,-15,'#e4a1b8',.72);e(g,17,-9,9,4,'#83a26e');l(g,12,-18,26,-19,'#e0eaca',1.2);l(g,-32,-5,-21,-4,'#e0eaca',1.1)
}
function prop(g,o){
 const {kind,x,y,wet}=o,c=homeThings[kind].color;g.save();g.translate(x,y);
 if(!['path','rug','pond'].includes(kind))e(g,0,1,kind==='sofa'?52:kind==='greenhouse'?34:26,5,'#5f46562a');
 switch(kind){
  case 'sofa': seat(g,c);break;
  case 'chair': g.scale(.54,1);seat(g,c);break;
  case 'rug':
   e(g,0,-3,76,26,dark(c,.16));e(g,0,-5,73,23,c);e(g,0,-5,64,19,'#efd0bb');e(g,0,-5,57,15,light(c,.10));e(g,0,-5,49,12,'#dfaba3');
   for(let i=-6;i<7;i++){const a=i*.13;e(g,61*Math.sin(a),-5+20*Math.cos(a),1.2,1.3,'#fff0d3');e(g,61*Math.sin(a),-5-20*Math.cos(a),1.2,1.3,'#fff0d3')}break;
  case 'basket':e(g,0,-9,28,13,dark(c));e(g,0,-11,27,11,c);e(g,0,-12,21,8,'#e3b7aa');e(g,0,-13,18,6,'#f1d3c1');l(g,-22,-4,21,-4,light(c,.42),1.5);break;
  case 'fern':pot(g,0,1,1,'#c88a71',wet);break;
  case 'table':
   l(g,-23,-18,-22,1,dark(c),4);l(g,22,-18,21,1,dark(c),4);e(g,0,-18,33,12,dark(c));e(g,0,-21,33,11,light(c,.15));r(g,-10,-30,21,13,4,'#f3dcc4');e(g,-4,-25,4,4,C.burgundy);e(g,6,-26,4,4,'#7c9b78');break;
  case 'lamp':e(g,0,-2,15,5,C.oak);l(g,0,-3,0,-43,C.oak,4);e(g,0,-42,28,23,'#ebc18427');p(g,[[-13,-56],[13,-56],[22,-34],[-22,-34]],c,dark(c));l(g,-19,-35,19,-35,'#ffebbd',2);break;
  case 'bookshelf':
   r(g,-30,-66,60,68,6,c,dark(c,.28));r(g,-24,-60,48,57,2,dark(c,.36));
   for(let y=-45;y<-2;y+=17){for(let x=-21,i=0;x<22;x+=8,i++){const h=8+(i+y+77)%6;r(g,x,y-h,5.4,h,1,colors[i%4]);}r(g,-26,y,52,3,1,light(c,.18))}
   break;
  case 'fireplace':
   r(g,-32,-54,64,54,7,c,dark(c));r(g,-19,-38,38,38,[11,11,0,0],C.deep);r(g,-36,-57,72,8,3,light(c,.21),dark(c));e(g,0,-8,9,13,'#eb9767');e(g,3,-6,4,9,'#efbe77');l(g,-13,-3,12,-3,C.oak,3);break;
  case 'aquarium':
   r(g,-33,-50,66,48,7,dark(c,.35),C.line);r(g,-28,-45,56,35,4,light(c,.24));e(g,10,-31,8,4.7,'#f1c189');p(g,[[1,-32],[-4,-36],[-3,-28]],'#e4af75');e(g,14,-32,1.15,1.2,'#6c5765');e(g,-14,-19,6,3.3,'#e7a5a3');r(g,-28,-9,56,5,2,C.oak);break;
  case 'piano':
   r(g,-35,-60,70,56,7,c,dark(c,.35));r(g,-31,-30,62,13,2,'#f9e5d6');for(let i=-27;i<30;i+=5){l(g,i,-29,i,-18,'#5d4459',.6);if(i%3!==0)r(g,i,-30,2,7,0,'#795568')}
   l(g,-30,-10,-30,3,dark(c),3);l(g,30,-10,30,3,dark(c),3);break;
  case 'mobile':
   l(g,0,-64,0,-54,dark(c),1);l(g,-20,-52,20,-52,dark(c),2);
   for(const [xx,lng] of [[-15,13],[0,23],[15,17]]){l(g,xx,-50,xx,-50+lng,dark(c),1);fl(g,xx,-48+lng,light(c,.22),.65);}break;
  case 'tree':tree(g,0,2);if(wet)fl(g,16,-53,'#ffd2bd',.9);break;
  case 'path':for(let i=-2;i<=2;i++)e(g,i*13,i%2*3,10,5,light(c,Math.abs(i)*.12),i*.14);break;
  case 'pots':pot(g,-16,2,.82,c,wet);pot(g,13,0,.70,'#d6a67f',wet);break;
  case 'herbs':
   e(g,0,-2,26,10,'#a47461');for(let i=-2;i<=2;i++){const x=i*8;e(g,x,-8,5,6,i%2===0?'#83a56b':'#779a66',i*.12);if(wet)fl(g,x,-11,'#eed593',.55);}break;
  case 'bench':
   r(g,-27,-32,54,22,4,light(c,.21),dark(c));l(g,-24,-25,24,-25,dark(c));l(g,-24,-18,24,-18,dark(c));p(g,[[-31,-14],[30,-14],[35,-8],[-35,-8]],c,dark(c));l(g,-26,-6,-25,2,dark(c),3);l(g,26,-6,25,2,dark(c),3);break;
  case 'lantern':
   l(g,0,-3,0,-49,dark(c,.4),3);e(g,0,-4,9,3,dark(c,.4));e(g,0,-38,18,17,'#f5d79758');
   r(g,-8,-47,16,20,4,'#efd68d',dark(c,.5));p(g,[[-12,-46],[0,-54],[12,-46]],dark(c,.31));l(g,0,-45,0,-28,dark(c,.35),1.2);break;
  case 'pond':pond(g,c);break;
  case 'trellis':
   r(g,-25,-51,50,51,[14,14,0,0],'#d9ad88',dark(c));
   for(let x=-17;x<18;x+=8)l(g,x,-42,x,-2,C.cream,1);
   for(let y=-39;y<-2;y+=9)l(g,-21,y,21,y,C.cream,1);
   for(let i=0;i<10;i++){const x=-20+i*4;fl(g,x,-8-i*4,wet?'#f0aab6':c,.6+(i%3)*.13);}
   break;
  case 'fountain':
   pond(g,c);r(g,-5,-34,10,25,3,dark(c));e(g,0,-34,20,7,light(c,.3));
   l(g,0,-34,0,-48,'#bce8e5',2);for(const x of [-9,-4,4,9]){l(g,x,-35,x*1.7,-19,'#c0e9e5',1.5)}
   break;
  case 'swing':
   l(g,-25,2,-18,-55,c,4);l(g,25,2,18,-55,c,4);l(g,-19,-54,19,-54,dark(c),4);
   l(g,-12,-52,-12,-16,dark(c),1.3);l(g,12,-52,12,-16,dark(c),1.3);r(g,-16,-17,32,7,3,'#dbae92',dark(c),1);
   break;
  case 'greenhouse':
   r(g,-29,-33,58,34,4,light(c,.15),dark(c));p(g,[[-34,-33],[0,-58],[34,-33]],light(c,.26),dark(c));
   r(g,-13,-28,26,27,3,'#caddbe',dark(c));l(g,0,-56,0,-34,dark(c));l(g,-29,-18,29,-18,dark(c),1);pot(g,-20,-3,.39,'#c58b76',wet);pot(g,20,-3,.39,'#c58b76',wet);break;
  case 'moonflowers':
   e(g,0,0,29,5,'#ad897d');for(let i=-3;i<4;i++){const x=i*7,y=-14-(3-Math.abs(i))*5;l(g,x,0,x*1.24,y,C.leaf,1.5);fl(g,x*1.24,y,wet?'#eee4ed':c,.83)}break;
 }
 if(wet){for(const [x,y] of [[-12,-3],[9,-9],[18,-2]])e(g,x,y,1.7,1.5,'#bde4de');}
 g.restore()
}
function resident(g,a,motion=0){
 const {x,y,img,tint}=a;
 const step=motion?Math.round(Math.sin(motion+a.phase))*2:0;
 e(g,x,y+1,21,5,'#63506333');
 if(img){
  const w=img.width*2,h=img.height*2;
  g.save();g.imageSmoothingEnabled=false;g.drawImage(img,Math.round(x-w/2),Math.round(y-h+step),w,h);g.restore();
 }else fl(g,x,y-24,tint,2.45);
}
const backdrops=new WeakMap();
function backdrop(g,state,scene){
 let cached=backdrops.get(state);
 if(!cached){cached={};backdrops.set(state,cached)}
 if(!cached[scene]){
  const layer=document.createElement('canvas');layer.width=W;layer.height=H;
  (scene==='garden'?lawn:room)(layer.getContext('2d'),state);cached[scene]=layer;
 }
 g.drawImage(cached[scene],0,0);
}
export function paintHome(g,s,scene,actors,{selection='',ghost=null,time=0,widget=false}={}){
 g.clearRect(0,0,W,H);backdrop(g,s,scene);
 const items=s[scene].map(o=>o.id===ghost?.id?{...o,...ghost}:o);
 const surfaces=items.filter(o=>['rug','path','pond'].includes(o.kind));
 for(const obj of surfaces)prop(g,obj);
 const positions=scene==='garden'?[[254,202],[335,204],[218,256],[376,259],[304,288],[160,232],[418,272],[120,279]]:[[269,221],[348,220],[318,278],[252,284],[402,247],[150,257],[454,214],[185,286]];
 const sorted=[...items.filter(o=>!surfaces.includes(o)),...actors.slice(0,8).map((actor,i)=>({...actor,x:positions[i][0],y:positions[i][1],phase:1.42*i,actor:true}))].sort((a,b)=>a.y-b.y);
 for(const item of sorted)item.actor?resident(g,item,widget?0:time):prop(g,item);
 const selected=items.find(item=>item.id===selection);
 if(selected&&!widget){
  g.save();g.setLineDash([3,4]);g.strokeStyle='#fff6e9';g.lineWidth=1.8;g.beginPath();g.ellipse(selected.x,selected.y,24,9,0,0,Math.PI*2);g.stroke();g.restore();
  e(g,selected.x,selected.y+8,3.2,3.2,'#925271');
 }
}
export function homeObjectIcon(canvas,kind){
 const c=canvas.getContext('2d');
 c.translate(34,48);c.scale(.56,.56);prop(c,{kind,x:0,y:0,wet:false});
}
