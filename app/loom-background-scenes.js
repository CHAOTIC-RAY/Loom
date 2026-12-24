// Deterministic, scroll-driven scenery. No journal data, network or time-based loops.
export const SCENES=Object.freeze([
 {id:'default',name:'Loom original',category:'Original',description:'Your current theme',colors:['#f9f4ea','#e8d6db'],kind:'original'},
 {id:'paper-garden',name:'Paper Garden',category:'Botanical',description:'Stems rise, leaves unfurl and flowers bloom',colors:['#fff8e9','#e7ead4','#f1cbcf'],kind:'garden'},
 {id:'wildflower',name:'Wildflower Field',category:'Botanical',description:'A meadow grows in gentle layers',colors:['#f7efd2','#d6e5bf','#e9c8d7'],kind:'meadow'},
 {id:'flower',name:'Growing flowers',category:'Botanical',description:'The original growing flower scene',colors:['#f8eadb','#eac6d7'],kind:'classic'},
 {id:'rose-hour',name:'Rose Hour',category:'Atmosphere',description:'Silk sunset folds and drifting light',colors:['#ffe1bf','#efafc7','#c8a7d9'],kind:'silk'},
 {id:'stillwater',name:'Stillwater',category:'Atmosphere',description:'Layered lagoon currents',colors:['#dff9ee','#7fb6ba','#b9b4e1'],kind:'water'},
 {id:'velvet-bloom',name:'Velvet Bloom',category:'Atmosphere',description:'Black cherry light expands outward',colors:['#30152a','#8b365a','#3d1836'],kind:'velvet'},
 {id:'moonlit',name:'Moonlit',category:'Atmosphere',description:'Soft aurora and a star field',colors:['#1b2340','#524e81','#9e95d0'],kind:'aurora'},
 {id:'dawn',name:'Sunrise gradient',category:'Atmosphere',description:'Warm animated gradient',colors:['#f1949c','#f5bc61','#ba88d9'],kind:'gradient'},
 {id:'lagoon',name:'Lagoon gradient',category:'Atmosphere',description:'Cool animated gradient',colors:['#55c9b7','#6da6ed','#afa0dd'],kind:'gradient'},
 {id:'silk-ribbons',name:'Silk Ribbons',category:'Atmosphere',description:'Flowing, layered ribbon contours',colors:['#f3d2be','#c892b5','#9c9bd7'],kind:'ribbons'},
 {id:'rain-glass',name:'Rain on Glass',category:'Atmosphere',description:'Refracted droplets slide with you',colors:['#b5c9db','#dbe4dc','#9daec4'],kind:'rain'},
 {id:'pixel-meadow',name:'Pixel Meadow',category:'Pixel & ASCII',description:'Pastel dither with pixel blossoms',colors:['#edc6dd','#e6d6f1','#c7ddd1'],kind:'pixel'},
 {id:'ascii-bloom',name:'ASCII Bloom',category:'Pixel & ASCII',description:'A terminal flower blossoms from characters',colors:['#293b33','#54876d','#cfdbc0'],kind:'ascii-bloom'},
 {id:'ascii-tide',name:'ASCII Tide',category:'Pixel & ASCII',description:'A shifting field of typographic waves',colors:['#172e40','#457f88','#b7dfd2'],kind:'ascii-tide'},
 {id:'ascii-orbit',name:'ASCII Orbit',category:'Pixel & ASCII',description:'Characters spiral into a celestial orbit',colors:['#251e40','#7569ab','#e6d8f4'],kind:'ascii-orbit'},
 {id:'dot-constellation',name:'Dot Constellation',category:'Pixel & ASCII',description:'A constellation assembles as you scroll',colors:['#172235','#647799','#b8d2de'],kind:'constellation'},
 {id:'photo',name:'My photo',category:'Original',description:'Your own local image and filters',colors:['#e8d7cf','#d1c5d7'],kind:'photo'},
].map(Object.freeze));
export const SCENE_BY_ID=Object.freeze(Object.fromEntries(SCENES.map(s=>[s.id,s])));
export const FILTERS=Object.freeze({natural:'Original',pixel:'Pixelated',soft:'Soft focus',mono:'Black and white',warm:'Warm film',cool:'Cool tint',vintage:'Vintage fade',contrast:'High contrast'});
export const ACCENTS=Object.freeze({theme:'App theme',preset:'Automatic · match background',rose:'Rose',lilac:'Lilac',sage:'Sage',amber:'Amber',ocean:'Ocean',ink:'Ink'});
export const FINISHES=Object.freeze({auto:'Adaptive liquid glass',soft:'Light glass',solid:'Solid cards',outline:'Outlined cards'});
export const MOTION=Object.freeze({scroll:'Scroll-reactive',gentle:'Gentle scroll',still:'Still scene'});
const own=(object,key)=>Object.hasOwn(object,key);
export const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
const number=(n,min,max,fallback)=>Number.isFinite(Number(n))&&n!==null&&n!==''?clamp(Number(n),min,max):fallback;
export const DEFAULT_BACKGROUND=Object.freeze({mode:'default',filter:'natural',strength:32,density:3,sensitivity:60,motion:'scroll',accent:'preset',finish:'auto',opacity:null,distortion:0});
// Preserve the original stored photo even when another background is selected.
export function normalizeBackground(value){
 const v=value&&typeof value==='object'?value:{};
 return {mode:own(SCENE_BY_ID,v.mode)?v.mode:'default',filter:own(FILTERS,v.filter)?v.filter:'natural',
  strength:number(v.strength,10,70,32),density:Math.round(number(v.density,1,5,3)),sensitivity:number(v.sensitivity,10,100,60),
  motion:own(MOTION,v.motion)?v.motion:'scroll',accent:own(ACCENTS,v.accent)?v.accent:'preset',
  finish:own(FINISHES,v.finish)?v.finish:'auto',opacity:v.opacity==null||v.opacity===''?null:Math.round(number(v.opacity,75,100,85)),distortion:Math.round(number(v.distortion,0,100,v.mode&&v.mode!=='default'&&own(SCENE_BY_ID,v.mode)?25:0)),
  ...(typeof v.photo==='string'&&v.photo.startsWith('data:image/jpeg;base64,')?{photo:v.photo}:{})};
}
export function sceneProgress(offset,extent,{motion='scroll',sensitivity=60}={},reduced=false){
 if(reduced||motion==='still'||!Number.isFinite(extent)||extent<=1)return 1;
 const t=clamp(Number.isFinite(offset)?offset/extent:0);
 const power=motion==='gentle'?1.15:1.35-clamp(sensitivity,10,100)*.008;
 return Math.pow(t,power);
}
// Palette matching happens only on a small, local photo sample. No image is sent away.
export function photoAccent(pixels){
 const hues={rose:[0,345,320],amber:[35,55],sage:[100,145],ocean:[185,215],lilac:[260,285],ink:[235]};
 const scores=Object.fromEntries(Object.keys(hues).map(key=>[key,0]));let weight=0,total=0;
 for(let i=0;i+3<pixels.length;i+=4){
  if(pixels[i+3]<128)continue;
  const r=pixels[i]/255,g=pixels[i+1]/255,b=pixels[i+2]/255,hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
  total++;if(d<.065||hi<.12)continue;
  const h=((hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
  const best=Object.entries(hues).map(([key,centres])=>[key,Math.min(...centres.map(c=>Math.min(Math.abs(c-h),360-Math.abs(c-h))))]).sort((x,y)=>x[1]-y[1])[0][0];
  const w=d*Math.sqrt(hi);scores[best]+=w;weight+=w;
 }
 if(!total||weight/total<.035)return 'ink';
 return Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0];
}
export function sceneAccent(prefs,sampledPhotoAccent){
 if(prefs.accent!=='preset')return prefs.accent;
 if(prefs.mode==='photo')return sampledPhotoAccent&&own(ACCENTS,sampledPhotoAccent)?sampledPhotoAccent:'ink';
 return ({garden:'sage',meadow:'sage',classic:'rose',silk:'rose',water:'ocean',velvet:'rose',aurora:'lilac',gradient:prefs.mode==='dawn'?'amber':'ocean',ribbons:'lilac',rain:'ocean',pixel:'lilac','ascii-bloom':'sage','ascii-tide':'ocean','ascii-orbit':'lilac',constellation:'ocean'})[SCENE_BY_ID[prefs.mode]?.kind]||'theme';
}
// Contrast-aware, deterministic glass recipe. Animated textures are deliberately
// more opaque than soft washes; user photos use a conservative unknown-image bound.
const rgb=hex=>hex.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16));
const luminanceRGB=rgb=>rgb.reduce((sum,c,i)=>{const v=c/255;return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)},0);
const luminance=hex=>luminanceRGB(rgb(hex));
const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
const accentText={
 rose:['#813451','#ffb4d4'],lilac:['#543776','#d9c6ff'],sage:['#27563d','#b7e7c5'],amber:['#764719','#f9dba4'],ocean:['#185765','#b0e8f2'],ink:['#424065','#d6d1f6'],theme:['#913e62','#ffa69a']
};
// The background is visible behind bare headings and dates. A safe intensity
// ceiling preserves their contrast even on a dark photo in the light theme.
export function visibleSceneStrength(value,theme='light',matchedAccent){
 const p=normalizeBackground(value),dark=theme==='dark';
 if(p.mode==='default')return p.strength;
 const tone=(accentText[matchedAccent||sceneAccent(p)]||accentText.theme)[dark?1:0];
 const base=rgb(dark?'#2a242b':'#eee9e4');
 const colors=p.mode==='photo'?[dark?'#ffffff':'#000000']:SCENE_BY_ID[p.mode].colors;
 const text=[luminance(tone),luminance(dark?'#e1d8df':'#4d454e')];
 for(let i=Math.floor(p.strength);i>=10;i--){
  if(colors.every(c=>text.every(l=>contrast(l,luminanceRGB(rgb(c).map((v,j)=>v*i/100+base[j]*(1-i/100))))>=4.5)))return i;
 }
 return 10;
}
export function sceneGlassProfile(value){
 const p=normalizeBackground(value),scene=SCENE_BY_ID[p.mode];
 const texture=scene.kind.startsWith('ascii')||['pixel','constellation','rain','photo'].includes(scene.kind);
 const colors=scene.colors.map(luminance),lo=Math.min(...colors),hi=Math.max(...colors);
 const strong=(p.strength-10)/60,detail=texture?Math.min(1,.55+.09*p.density):Math.min(.65,(hi-lo)*1.4);
 // Both palettes retain a readable foreground; dark mode needs stronger tint
 // against a bright scene, while light mode needs it against darker scenery.
 const light=Math.round(clamp(.61+.09*strong+.075*detail+.14*(1-lo)*strong,.61,.90)*100);
 const dark=Math.round(clamp(.64+.09*strong+.075*detail+.15*hi*strong,.64,.93)*100);
 const photo=scene.kind==='photo';
 const glass=(a,b,blur,label)=>({light:p.opacity??Math.max(75,a),dark:p.opacity??Math.max(75,b),blur,label,distortion:p.distortion});
 if(p.finish==='solid')return {light:100,dark:100,blur:0,label:'Solid',distortion:0};
 if(p.finish==='outline')return {light:96,dark:96,blur:0,label:'Outlined',distortion:0};
 if(p.finish==='soft')return glass(light-6,dark-5,18,'Light glass');
 return glass(photo?92:light,photo?94:dark,texture?20:14,p.opacity!==null?'Custom glass':texture?'Adaptive · clarity':'Adaptive · soft glass');
}
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);};
function fillGradient(ctx,w,h,colors,t){
 const g=ctx.createLinearGradient(w*(.15+.6*t),0,w*(.9-.6*t),h);
 colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
}
function glow(ctx,x,y,r,color,opacity=1){
 if(r<=0)return;
 const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,/^#[0-9a-f]{6,8}$/i.test(color)?color.slice(0,7)+'00':'transparent');
 ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
}
function ellipse(ctx,x,y,rx,ry,fill,angle=0){ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.fill();}
function point(plant,t){
 const [x,y,tx,ty,lean]=plant;const u=1-t;
 return [u**3*x+3*u*u*t*(x+lean)+3*u*t*t*(tx-lean*.5)+t**3*tx,
 u**3*y+3*u*u*t*(y*.74+ty*.26)+3*u*t*t*(y*.29+ty*.71)+t**3*ty];
}
function leaf(ctx,x,y,size,angle,color){
 if(size<.02)return;
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);ctx.fillStyle=color;
 ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-7,-24,4,-43);ctx.quadraticCurveTo(28,-26,0,0);ctx.fill();
 ctx.strokeStyle='#e5eed8';ctx.lineWidth=.75;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(6,-21,4,-39);ctx.moveTo(4,-15);ctx.lineTo(-2,-24);ctx.moveTo(6,-25);ctx.lineTo(13,-31);ctx.stroke();ctx.restore();
}
function blossom(ctx,x,y,size,color,angle){
 if(size<.015)return;
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);
 for(let k=0;k<3;k++){
  const radius=[1,.71,.46][k],n=[10,8,6][k];
  ctx.save();ctx.rotate(k*.31);ctx.scale(radius,radius);ctx.fillStyle=['#fff3e1',color,'#f8d8bb'][k];ctx.strokeStyle=color;ctx.lineWidth=.8;
  for(let j=0;j<n;j++){ctx.rotate(Math.PI*2/n);ctx.beginPath();ctx.moveTo(0,2);ctx.bezierCurveTo(-17,-8,-20,-39,-4,-43);ctx.bezierCurveTo(13,-50,23,-25,0,2);ctx.fill();ctx.stroke();}ctx.restore();
 }
 ellipse(ctx,0,0,7,7,'#b37e46');ellipse(ctx,0,0,4,4,'#e9c46c');
 for(let i=0;i<8;i++){const a=i*Math.PI/4;ellipse(ctx,Math.cos(a)*5.9,Math.sin(a)*5.9,1.5,1.5,'#fce9aa');}ctx.restore();
}
const plantTemplate=[
 [33,790,65,180,-48,'#c77784','#71937d',34,0],[372,800,332,72,54,'#e4aaac','#5d896f',38,.06],
 [8,790,8,364,-18,'#e4b986','#8aa285',25,.15],[390,800,380,303,36,'#d89bc3','#6b967a',29,.20],
 [90,817,112,535,-8,'#e9c98e','#9db393',23,.18],[302,823,277,522,10,'#dca2a9','#87a78a',23,.23],
 [12,800,128,390,-33,'#f1b8a5','#7ea582',22,.28],[382,800,251,420,36,'#bb95c3','#729475',24,.32],
 [120,800,156,610,-20,'#eac278','#9cb18a',17,.37],[280,810,225,600,20,'#d6a7bb','#7d9e84',19,.39],
];
function garden(ctx,w,h,t,prefs,meadow=false,classic=false){
 const color=meadow?['#f7efd2','#d6e5bf','#e9c8d7']:['#fff8e9','#e7ead4','#f1cbcf'];fillGradient(ctx,w,h,color,t);
 glow(ctx,w*.5,h*(.55-.12*t),Math.max(w,h)*.56,'#fffce7',.88);
 ctx.save();const sx=w/390,sy=h/780,unit=Math.min(sx,sy);ellipse(ctx,176*sx,780*sy,245*sx,153*sy,'#c3d3ae55');
 const count=clamp(2+prefs.density*2+(meadow?2:0),2,plantTemplate.length);
 for(let i=0;i<count;i++){
  if(classic&&i>1)break;
  const plant=plantTemplate[i].slice();if(meadow){plant[3]=Math.max(plant[3],270+hash(i)*110);plant[7]*=.84;}
  const wind=Math.sin(t*Math.PI*2+i*.87)*t*4;plant[2]+=wind;const g=.08+.92*ease((t-plant[8])/(.86-plant[8]));
  ctx.strokeStyle='#557a61';ctx.lineWidth=Math.max(.6,(i<2?2.5:1.9)*unit);ctx.lineCap='round';ctx.beginPath();
  for(let j=0;j<=34;j++){const [x,y]=point(plant,g*j/34);j?ctx.lineTo(x*sx,y*sy):ctx.moveTo(x*sx,y*sy);}ctx.stroke();
  [.19,.30,.42,.56,.69,.8].forEach((pos,j)=>{const [x,y]=point(plant,pos);const s=(.59+.27*j/6)*ease((g-pos)*5.8);leaf(ctx,x*sx,y*sy,s*unit,(j%2?-61:67)*Math.PI/180,plant[6]);});
  const [x,y]=point(plant,g);blossom(ctx,x*sx,y*sy,plant[7]/43*unit*(.025+.975*ease((g-.65)*3)),plant[5],(.14+.35*t+wind*.02));
 }
 for(let i=0;i<8+prefs.density*5;i++){
  const x=16+hash(i+17)*358+Math.sin(t*5+i)*12,y=(hash(i+99)*780-t*(90+25*(i%4))+780)%780,r=.7+hash(i+49)*1.7;
  ctx.globalAlpha=.12+.48*t;ellipse(ctx,x*sx,y*sy,r*unit,r*unit,'#c99858');
 }ctx.globalAlpha=1;ctx.restore();
}
function ribbons(ctx,w,h,t,prefs,mode){
 const c=SCENE_BY_ID[mode].colors;fillGradient(ctx,w,h,c,t);
 const colors=mode==='rose-hour'?['#f6e4c3','#f5ccd2','#aa83bd']:['#ecd9c9','#c5a5d0','#8f91bd'];
 for(let i=0;i<3+prefs.density;i++){
  const y=h*(.16+i*.16-.24*t),phase=t*2.8+i*.8;
  ctx.beginPath();ctx.moveTo(-w*.1,y);ctx.bezierCurveTo(w*.26,y+Math.sin(phase)*h*.28,w*.65,y+Math.cos(phase)*h*.26,w*1.12,y-h*.08);
  ctx.lineTo(w*1.12,y+h*.12);ctx.bezierCurveTo(w*.68,y+h*.21,w*.30,y-h*.08,-w*.1,y+h*.10);ctx.closePath();
  const grad=ctx.createLinearGradient(0,y,w,y+h*.2);grad.addColorStop(0,colors[i%3]);grad.addColorStop(1,'#ffffff35');ctx.globalAlpha=.32;ctx.fillStyle=grad;ctx.fill();
 }ctx.globalAlpha=1;glow(ctx,w*(.28+.35*t),h*.34,w*.56,'#fff0cb',.55);
}
function water(ctx,w,h,t,prefs){
 fillGradient(ctx,w,h,SCENE_BY_ID.stillwater.colors,t);glow(ctx,w*.3,h*.18,w*.72,'#e8fff3',.65);
 for(let i=0;i<7+prefs.density*2;i++){
  ctx.beginPath();const y=h*(i/(9+prefs.density*2)+.13-t*.16);
  for(let x=-8;x<=w+8;x+=8){const yy=y+Math.sin(x/w*9+i*.65+t*4.6)*h*.026+Math.sin(x/w*3-i*.4-t*3)*h*.04;x===-8?ctx.moveTo(x,yy):ctx.lineTo(x,yy);}
  ctx.strokeStyle=i%3===0?'#ffffffab':'#236c7645';ctx.lineWidth=i%3===0?1.6:.8;ctx.stroke();
 }
}
function night(ctx,w,h,t,prefs,velvet=false){
 fillGradient(ctx,w,h,velvet?SCENE_BY_ID['velvet-bloom'].colors:SCENE_BY_ID.moonlit.colors,t);
 glow(ctx,w*(.25+.5*t),h*(.68-.22*t),Math.max(w,h)*.52,velvet?'#ad477f':'#8a8fd1',.70);
 for(let i=0;i<3+prefs.density;i++){
  const cx=w*(.2+hash(i)*.6),cy=h*(.65-hash(i+3)*.35);ctx.save();ctx.translate(cx,cy);ctx.rotate(-.7+t*.6+i*.13);
  const g=ctx.createLinearGradient(-w*.6,0,w*.5,0);g.addColorStop(0,'transparent');g.addColorStop(.45,velvet?'#d76e9562':'#a1b2f179');g.addColorStop(1,'transparent');
  ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,0,w*(.32+.22*t),h*.035+i*2,0,0,2*Math.PI);ctx.fill();ctx.restore();
 }
 for(let i=0;i<16+prefs.density*8;i++){
  const x=(hash(i+18)*w+t*(9+i%5))%w,y=(hash(i+41)*h-t*(22+i%4*8)+h)%h,r=.6+hash(i+4)*1.4;
  ctx.globalAlpha=.24+.45*ease(t*1.5-hash(i)*.4);ellipse(ctx,x,y,r,r,velvet?'#ffdfbd':'#fff0f4');
 }ctx.globalAlpha=1;
}
function rain(ctx,w,h,t,prefs){
 fillGradient(ctx,w,h,SCENE_BY_ID['rain-glass'].colors,t);
 for(let i=0;i<12+prefs.density*9;i++){
  const x=hash(i+100)*w,y=(hash(i+23)*h+t*(120+hash(i+9)*h*.47))%h,r=2+hash(i+6)*8;
  glow(ctx,x,y,r*2,'#f9ffff',.3);ctx.strokeStyle='#34496645';ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(x,y,r*.62,r*1.35,0,0,Math.PI*2);ctx.stroke();
  ellipse(ctx,x-r*.16,y-r*.6,r*.22,r*.42,'#ffffff92');
 }
}
function pixel(ctx,w,h,t,prefs){
 fillGradient(ctx,w,h,SCENE_BY_ID['pixel-meadow'].colors,t);
 const cell=Math.max(5,Math.round(Math.min(w,h)/65)),colors=['#fff8e4','#c28fb7','#739d82','#dcadba','#a68bc3'];
 const cols=Math.ceil(w/cell),rows=Math.ceil(h/cell);
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const q=hash(x+y*cols),wave=.5+.5*Math.sin(x*.28+y*.20+t*5);
  if(q<.16+wave*.24&&q>.012){ctx.fillStyle=colors[(x+y+Math.floor(t*3))%colors.length];ctx.globalAlpha=.25+wave*.18;ctx.fillRect(x*cell,y*cell,cell-1,cell-1);}
 }ctx.globalAlpha=1;
 for(let i=0;i<prefs.density*3;i++){
  const x=hash(i+3)*cols,y=rows-(rows*.12+hash(i+28)*rows*.6)*ease(t),scale=1+Math.floor(hash(i+72)*2);
  const a=clamp(ease(t*1.2-hash(i+44)*.3)),px=Math.floor(x),py=Math.floor(y);
  ctx.globalAlpha=a;ctx.fillStyle='#658875';ctx.fillRect(px*cell,py*cell,cell,Math.min(h-py*cell,cell*(4+scale)));
  ctx.fillStyle=colors[i%2];for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])ctx.fillRect((px+dx*scale)*cell,(py+dy*scale)*cell,cell*scale,cell*scale);
  ctx.fillStyle='#f3c768';ctx.fillRect(px*cell,py*cell,cell*scale,cell*scale);
 }ctx.globalAlpha=1;
}
const CHARS=' .:·+*oO#@';
function ascii(ctx,w,h,t,prefs,kind){
 const colors=SCENE_BY_ID[kind].colors;fillGradient(ctx,w,h,colors,t);
 const cell=clamp(Math.round(Math.min(w,h)/(25+prefs.density*4)),8,18),cols=Math.min(120,Math.ceil(w/cell)),rows=Math.min(140,Math.ceil(h/(cell*1.12)));
 ctx.font=`${Math.max(8,cell*.91)}px Plex, monospace`;ctx.textAlign='center';ctx.textBaseline='middle';
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const px=(x+.5)/cols,py=(y+.5)/rows,aspect=Math.min(w,h);
  const X=(px-.5)*2.1*(kind==='ascii-tide'?1:w/aspect),Y=(py-.5)*2.1*(kind==='ascii-tide'?1:h/aspect),R=Math.hypot(X,Y),a=Math.atan2(Y,X);
  let z=0;
  if(kind==='ascii-bloom'){const r=.08+t*.79*(.55+.45*Math.abs(Math.cos(a*3+t*.2)));z=Math.exp(-Math.pow((R-r)*13,2))*.8+Math.exp(-R*R*18)*.34+.15*Math.sin(Y*16-X*7-t*8);}
  if(kind==='ascii-tide')z=.46+.34*Math.sin(X*7+Y*13-t*8)+.24*Math.cos(X*13-Y*4+t*4);
  if(kind==='ascii-orbit')z=.43+.4*Math.cos(a*3+R*15-t*6)-.26*R+Math.exp(-Math.pow((R-.2-t*.62)*11,2))*.28;
  const value=clamp(z),index=Math.floor(value*(CHARS.length-1));
  if(index<1)continue;
  ctx.globalAlpha=.19+value*.65;ctx.fillStyle=colors[2];ctx.fillText(CHARS[index],px*w,py*h);
 }ctx.globalAlpha=1;ctx.textAlign='start';ctx.textBaseline='alphabetic';
}
function constellation(ctx,w,h,t,prefs){
 fillGradient(ctx,w,h,SCENE_BY_ID['dot-constellation'].colors,t);
 const n=12+prefs.density*8,points=[];
 for(let i=0;i<n;i++){
  const a=hash(i+25)*Math.PI*2,r=(.18+hash(i+49)*.79)*Math.min(w,h)*(.54-.15*t),bend=a+t*.32;
  const x=w/2+Math.cos(bend)*r+(hash(i+61)-.5)*w*.35*(1-t),y=h*.5+Math.sin(bend)*r*1.6;
  points.push([x,y]);ctx.globalAlpha=.3+.5*ease(t*1.7-hash(i+7)*.65);ellipse(ctx,x,y,1+hash(i+100)*1.8,1+hash(i+100)*1.8,'#e1eee8');
 }
 ctx.globalAlpha=.36*t;
 for(let i=1;i<n;i++){const [x,y]=points[i], [X,Y]=points[i-1];if(Math.hypot(x-X,y-Y)>Math.min(w,h)*.31)continue;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle='#d4e8ec';ctx.lineWidth=.7;ctx.stroke();}ctx.globalAlpha=1;
}
export function paintScene(ctx,w,h,prefs,t){
 const mode=SCENE_BY_ID[prefs.mode]||SCENE_BY_ID.default;t=clamp(t);ctx.clearRect(0,0,w,h);
 switch(mode.kind){
 case 'garden':garden(ctx,w,h,t,prefs);break;
 case 'meadow':garden(ctx,w,h,t,prefs,true);break;
 case 'classic':garden(ctx,w,h,t,prefs,false,true);break;
 case 'silk':case 'ribbons':ribbons(ctx,w,h,t,prefs,mode.id);break;
 case 'water':water(ctx,w,h,t,prefs);break;
 case 'velvet':night(ctx,w,h,t,prefs,true);break;
 case 'aurora':night(ctx,w,h,t,prefs);break;
 case 'rain':rain(ctx,w,h,t,prefs);break;
 case 'pixel':pixel(ctx,w,h,t,prefs);break;
 case 'ascii-bloom':case 'ascii-tide':case 'ascii-orbit':ascii(ctx,w,h,t,prefs,mode.id);break;
 case 'constellation':constellation(ctx,w,h,t,prefs);break;
 case 'gradient':fillGradient(ctx,w,h,mode.colors,t);break;
 }
}
