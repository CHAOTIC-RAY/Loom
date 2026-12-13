import {blendColor,pigments} from './loom-petal-pigments-model.js';

const clamp=(x)=>Math.min(1,Math.max(0,x));
const smooth=(x)=>{const t=clamp(x);return t*t*(3-2*t);};
const rgb=(s)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
const colors=pigments.map(p=>rgb(p.hex));
let tinId=0;
const spots=[[-.44,.24],[-.32,-.26],[.44,-.04],[.17,.42],[.05,-.43]];
const limit=36, delay=880;

export function mountPigmentTin(node){
 const root=node('div',null,'pigment-dish');
 root.setAttribute('aria-hidden','true');
 root.innerHTML=`<svg viewBox="0 0 320 220" focusable="false" aria-hidden="true">
 <defs>
  <linearGradient id="pigment-tin-metal" x1="0" y1="0" x2="1" y2=".16">
   <stop stop-color="#575456"/><stop offset=".06" stop-color="#adada8"/><stop offset=".13" stop-color="#ebe8de"/>
   <stop offset=".22" stop-color="#b6b0a8"/><stop offset=".34" stop-color="#86827f"/><stop offset=".54" stop-color="#cecac0"/>
   <stop offset=".71" stop-color="#eeece4"/><stop offset=".84" stop-color="#bab6ac"/><stop offset=".96" stop-color="#6a6563"/><stop offset="1" stop-color="#d3d1c9"/>
  </linearGradient>
  <linearGradient id="pigment-tin-depth" x2="0" y2="1"><stop stop-color="#f3eee4" stop-opacity=".08"/><stop offset=".45" stop-color="#49434a" stop-opacity=".04"/><stop offset="1" stop-color="#28232d" stop-opacity=".45"/></linearGradient>
  <linearGradient id="pigment-tin-lip" x1=".15" y1="0" x2=".8" y2="1"><stop stop-color="#fcf9f3"/><stop offset=".29" stop-color="#777777"/><stop offset=".45" stop-color="#f9f7ee"/><stop offset=".7" stop-color="#a6a39f"/><stop offset=".91" stop-color="#fcf7ea"/><stop offset="1" stop-color="#8a837c"/></linearGradient>
  <linearGradient id="pigment-tin-interior" x2="0" y2="1"><stop stop-color="#383438"/><stop offset=".39" stop-color="#59585a"/><stop offset=".72" stop-color="#777577"/><stop offset="1" stop-color="#d7d2cb"/></linearGradient>
  <linearGradient id="pigment-tin-grain" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#292126" stop-opacity=".23"/></linearGradient>
  <radialGradient id="pigment-foot-shadow"><stop stop-color="#2a2436" stop-opacity=".34"/><stop offset=".64" stop-color="#2a2436" stop-opacity=".20"/><stop offset="1" stop-color="#2a2436" stop-opacity="0"/></radialGradient>
  <clipPath id="pigment-rim-mask"><ellipse cx="160" cy="79" rx="102" ry="52"/></clipPath>
  <clipPath id="pigment-wall-mask"><path d="M54 79Q58 161 66 176C76 209 243 210 254 176Q262 150 266 79Z"/></clipPath>
  <pattern id="pigment-tin-lines" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M0 1H2" stroke="#fff" opacity=".12" stroke-width=".24"/></pattern>
 </defs>
 <ellipse cx="164" cy="192" rx="137" ry="22" fill="url(#pigment-foot-shadow)"/>
 <path d="M69 169Q160 193 251 169L251 179C243 209 79 211 69 181Z" fill="url(#pigment-tin-metal)" stroke="#6f6a68" stroke-width="1.1"/>
 <path d="M54 79Q58 161 66 176C76 209 243 210 254 176Q262 150 266 79Z" fill="url(#pigment-tin-metal)" stroke="#70696b" stroke-width="1.25"/>
 <g clip-path="url(#pigment-wall-mask)">
  <path fill="url(#pigment-tin-depth)" d="M50 75H270V208H50Z"/><path fill="url(#pigment-tin-lines)" d="M50 75H270V208H50Z"/>
  <path d="M61 143C101 180 224 182 261 143M63 152C108 188 220 190 258 153M67 172C108 203 216 205 252 174" fill="none" stroke="#fdf7e8" stroke-opacity=".56" stroke-width="1.3"/>
  <path d="M60 149C108 185 224 187 260 148M64 158C118 193 214 191 257 159M66 176C103 206 223 209 253 177" fill="none" stroke="#3b3335" stroke-opacity=".37" stroke-width="1.0"/>
  <path d="M85 118Q88 150 93 174M203 126Q203 160 197 190M215 123Q217 154 211 186" fill="none" stroke="#fff7e9" stroke-opacity=".30" stroke-width="3.0"/>
 </g>
 <ellipse cx="160" cy="79" rx="107" ry="57" fill="url(#pigment-tin-lip)" stroke="#625b5d" stroke-width="1.2"/>
 <ellipse cx="160" cy="79" rx="102" ry="52" fill="url(#pigment-tin-interior)" stroke="#f8f4ec" stroke-width="1.5"/>
 <g clip-path="url(#pigment-rim-mask)">
  <path d="M68 40Q64 97 90 123M106 30Q102 94 119 126M203 31Q210 99 189 129M236 45Q244 84 225 120" fill="none" stroke="#d9d4ce" stroke-opacity=".25" stroke-width="7"/>
 </g>
 <path d="M59 62C73 25 135 13 181 18S253 40 260 59" fill="none" stroke="#fffcf6" stroke-opacity=".86" stroke-width="1.3" stroke-linecap="round"/>
 <path d="M56 83C60 112 107 136 158 136C229 136 263 106 266 82" fill="none" stroke="#fffdf8" stroke-opacity=".84" stroke-width="1.9" stroke-linecap="round"/>
 </svg>`;
 root.firstElementChild.innerHTML=root.firstElementChild.innerHTML.replaceAll('pigment-', 'pigment-'+(++tinId)+'-');
 const canvas=node('canvas');canvas.width=320;canvas.height=145;root.append(canvas);
 const ctx=canvas.getContext('2d',{alpha:true});
 const frame=ctx.createImageData(320,145),d=frame.data;
 const bowlMask=new Float32Array(320*145);
 for(let y=23;y<136;y++)for(let x=53;x<268;x++){
  const mx=(x-160)/101.5,my=(y-79)/51.2;
  bowlMask[y*320+x]=smooth((1.003-Math.sqrt(mx*mx+my*my))/.035);
 }
 let counts=[0,0,0,0,0],level=0,mixed=0,anim=0,start=0,pour=-1,stir=false;
 const activePixels=[53,23,268,136];
 const motion=()=>!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.reduced!=='true';
 function paint(alpha,travel){
  const volume=counts.reduce((a,b)=>a+b,0);d.fill(0);
  if(!volume){ctx.clearRect(0,0,320,145);return;}
  const combined=rgb(blendColor(counts).hex),cy=106-level*26,rx=89+level*11,ry=25+level*22;
  const bend=stir?Math.sin(alpha*Math.PI*.95):0.0;
  const active=counts.flatMap((n,i)=>n?[[i,n]]:[]);
  const spread=.32+.70*Math.pow(level,.47);
  const coating=smooth((level-.16)/.67)*.98;
  for(let y=activePixels[1];y<activePixels[3];y++)for(let x=activePixels[0];x<activePixels[2];x++){
   const mask=bowlMask[y*320+x];if(mask===0)continue;
   const dx=(x-160)/rx,dy=(y-cy)/ry,rr=Math.sqrt(dx*dx+dy*dy);
   if(rr>1.018)continue;
   let u=dx,v=dy;
   if(bend>.0001){
    const a=bend*(2.22-2.24*rr)+alpha*.64, c=Math.cos(a),s=Math.sin(a);
    u=dx*c-dy*s;v=dy*c+dx*s;
   }
   const wave=Math.sin(u*12+v*7)*.027+Math.cos(v*15-u*5)*.021;
   const px=u+wave*(.60+bend),py=v+wave*(.58+bend);
   let sum=0,r=0,g=0,b=0,field=0;
   for(const [i,n] of active){
    const [fx,fy]=spots[i], alone=active.length===1, cx=alone?0:fx*spread, cy=alone?0:fy*spread;
    const rad=.23+.63*Math.sqrt(n/volume)*spread;
    const dd=((px-cx)**2+(py-cy)**2)/(rad*rad);
    const oil=Math.exp(-dd*2.4);
    const power=oil*oil*oil+.00000003;
    field+=oil;sum+=power;r+=power*colors[i][0];g+=power*colors[i][1];b+=power*colors[i][2];
   }
   const surface=smooth((1.017-rr)/.047)*mask;
   const puddle=smooth((field-.105+coating*.51)/.09);
   const a=surface*puddle;if(a<.002)continue;
   const melt=active.length===1?1:mixed;
   const meniscus=smooth((rr-.875)/.115)*.19;
   const reflect=.28*Math.exp(-((dx+.34)**2*17+(dy+.54+dx*.19)**2*74))+
    .12*Math.exp(-((dx+.47)**2*56+(dy+.29)**2*25))+
    .095*Math.exp(-((dx-.42)**2*32+(dy-.55)**2*102));
   const waveGlow=stir?.095*Math.exp(-((rr-(.18+alpha*.7))**2)*85)*Math.sin(alpha*Math.PI):0;
   const brightness=1-.15*dy-meniscus+wave*.38;
   const gloss=reflect+waveGlow;
   const at=(y*320+x)*4;
   d[at]=(r/sum*(1-melt)+combined[0]*melt)*brightness+gloss*245;
   d[at+1]=(g/sum*(1-melt)+combined[1]*melt)*brightness+gloss*245;
   d[at+2]=(b/sum*(1-melt)+combined[2]*melt)*brightness+gloss*248;
   d[at+3]=a*255;
  }
  ctx.putImageData(frame,0,0);
  if(pour>=0&&travel<.84){
   const q=Math.min(1,travel/.72),x=160+spots[pour][0]*40,y=4+(cy-4)*q*q;
   const radius=3.4+q*.8;
   const gl=ctx.createRadialGradient(x-1.2,y-2,1,x,y,radius*1.7);
   gl.addColorStop(0,'#fff2dd');gl.addColorStop(.34,pigments[pour].hex);gl.addColorStop(1,pigments[pour].hex);
   ctx.fillStyle=gl;ctx.beginPath();ctx.ellipse(x,y,radius,radius*(1.28+.82*q),0,0,Math.PI*2);ctx.fill();
  }
 }
 const total=()=>counts.reduce((a,b)=>a+b,0)/limit;
 function stop(){cancelAnimationFrame(anim);anim=0;stir=false;delete root.dataset.mixing;pour=-1;level=total();paint(0,1);}
 function render(values,index=-1){
  const prev=level,changed=values.some((v,i)=>v!==counts[i]);
  if(!changed)return;
  cancelAnimationFrame(anim);stir=false;delete root.dataset.mixing;counts=[...values];mixed=0;pour=index;
  const goal=total();
  if(index<0||!motion()){stop();return;}
  start=performance.now();
  const tick=(t)=>{
   const p=clamp((t-start)/440);
   level=prev+(goal-prev)*smooth((p-.40)/.60);paint(0,p);
   if(p<1)anim=requestAnimationFrame(tick);else{anim=0;pour=-1;}
  };
  anim=requestAnimationFrame(tick);
 }
 function mix(){
  if(!total())return;
  cancelAnimationFrame(anim);pour=-1;level=total();
  if(!motion()){mixed=1;stop();return;}
  stir=true;root.dataset.mixing='true';start=performance.now();const initial=mixed;
  const tick=(t)=>{
   const p=clamp((t-start)/delay);mixed=initial+(1-initial)*smooth((p-.12)/.83);paint(p,1);
   if(p<1)anim=requestAnimationFrame(tick);else {stir=false;delete root.dataset.mixing;anim=0;paint(0,1);}
  };
  anim=requestAnimationFrame(tick);
 }
 return {root,render,mix,stop};
}
