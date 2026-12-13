import {blendColor,pigments} from './loom-petal-pigments-model.js';

const clamp=(x)=>Math.min(1,Math.max(0,x));
const smooth=(x)=>{const t=clamp(x);return t*t*(3-2*t);};
const rgb=(s)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
const colors=pigments.map(p=>rgb(p.hex));
let tinId=0;
const spots=[[-.44,.24],[-.32,-.26],[.44,-.04],[.17,.42],[.05,-.43]];
const limit=36, delay=880, rackHeight=64, dropTime=420;
const nozzleX=[100,130,160,190,220];

export function mountPigmentTin(node){
 const root=node('div',null,'pigment-dish');
 root.setAttribute('aria-hidden','true');
 const nozzles=pigments.map((p,i)=>`<g class="pigment-nozzle" data-nozzle="${i}" transform="translate(${nozzleX[i]} 0)">
  <ellipse cx="0" cy="33" rx="9" ry="2.5" fill="#49464c" opacity=".64"/>
  <g class="pigment-plunger">
   <path d="M-6 33H6V53Q6 57 0 57Q-6 57-6 53Z" fill="url(#pigment-stem)" stroke="#6f6e76" stroke-width=".6"/>
   <path d="M-6 42Q0 45 6 42V51Q6 55 0 55Q-6 55-6 51Z" fill="${p.hex}"/>
   <path d="M-4 39V51" fill="none" stroke="#fff" stroke-opacity=".46" stroke-width="1.1" stroke-linecap="round"/>
   <path d="M-3 56H3L2 63Q0 65-2 63Z" fill="url(#pigment-stem)" stroke="#72737b" stroke-width=".5"/>
   <ellipse cx="0" cy="63.7" rx="1.45" ry=".75" fill="${p.hex}"/>
  </g>
  <ellipse cx="0" cy="23" rx="4" ry="2.4" fill="${p.hex}" stroke="#5d5457" stroke-opacity=".42" stroke-width=".55"/>
 </g>`).join('');
 root.innerHTML=`<svg viewBox="0 0 320 263" focusable="false" aria-hidden="true">
 <defs>
  <linearGradient id="pigment-tin-metal" x1="0" y1="0" x2="1" y2=".15">
   <stop stop-color="#47484d"/><stop offset=".07" stop-color="#9b9da0"/><stop offset=".15" stop-color="#e0e0db"/>
   <stop offset=".25" stop-color="#aaa9a7"/><stop offset=".43" stop-color="#b2b1aa"/><stop offset=".60" stop-color="#eae8df"/>
   <stop offset=".74" stop-color="#aaa8a3"/><stop offset=".89" stop-color="#75757b"/><stop offset=".967" stop-color="#b5b5b4"/><stop offset="1" stop-color="#727277"/>
  </linearGradient>
  <linearGradient id="pigment-tin-depth" x2="0" y2="1"><stop stop-color="#21222b" stop-opacity=".48"/><stop offset=".44" stop-color="#26232a" stop-opacity=".06"/><stop offset=".82" stop-color="#fffaf0" stop-opacity=".14"/><stop offset="1" stop-color="#302f3a" stop-opacity=".32"/></linearGradient>
  <linearGradient id="pigment-tin-lip" x1=".18" y1="0" x2=".72" y2="1"><stop stop-color="#eeeef0"/><stop offset=".25" stop-color="#a8a8ad"/><stop offset=".41" stop-color="#f9f8f1"/><stop offset=".66" stop-color="#797a7d"/><stop offset=".96" stop-color="#fff9ee"/></linearGradient>
  <linearGradient id="pigment-tin-interior" x1=".28" y1="0" x2=".65" y2="1"><stop stop-color="#2c2d35"/><stop offset=".35" stop-color="#494a52"/><stop offset=".68" stop-color="#77777e"/><stop offset="1" stop-color="#cbcac3"/></linearGradient>
  <linearGradient id="pigment-reflect-strip" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="pigment-rack-face" x2="0" y2="1"><stop stop-color="#e2dfdf"/><stop offset=".67" stop-color="#b7b3b6"/><stop offset="1" stop-color="#918d95"/></linearGradient>
  <linearGradient id="pigment-rack-top" x2="0" y2="1"><stop stop-color="#f1eeeb"/><stop offset="1" stop-color="#c8c5c5"/></linearGradient>
  <linearGradient id="pigment-stem" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#6b6a73"/><stop offset=".3" stop-color="#eeeae6"/><stop offset=".56" stop-color="#c5c4ca"/><stop offset="1" stop-color="#7b7a82"/></linearGradient>
  <radialGradient id="pigment-foot-shadow"><stop stop-color="#271c25" stop-opacity=".28"/><stop offset=".6" stop-color="#29232c" stop-opacity=".16"/><stop offset="1" stop-color="#29232c" stop-opacity="0"/></radialGradient>
  <clipPath id="pigment-rim-mask"><ellipse cx="160" cy="79" rx="103" ry="52"/></clipPath>
 </defs>
 <g transform="translate(0 ${rackHeight})">
  <ellipse cx="167" cy="180" rx="124" ry="19" fill="url(#pigment-foot-shadow)"/>
  <path d="M54 80L62 160C64 181 113 189 160 189C207 189 256 181 258 160L266 80Z" fill="url(#pigment-tin-metal)" stroke="#74747b" stroke-width=".9"/>
  <path d="M55 82L63 160C67 181 115 188 160 188C205 188 253 181 257 160L265 82Z" fill="url(#pigment-tin-depth)"/>
  <path d="M65 161C70 184 124 192 160 191C199 191 248 184 255 162" fill="none" stroke="url(#pigment-tin-lip)" stroke-width="3" stroke-linecap="round"/>
  <path d="M76 164C95 177 131 183 162 182C212 182 239 171 247 164" fill="none" stroke="#fff" stroke-opacity=".33" stroke-width="1"/>
  <ellipse cx="160" cy="79" rx="107" ry="56" fill="url(#pigment-tin-lip)" stroke="#72747f" stroke-width=".8"/>
  <ellipse cx="160" cy="79" rx="103" ry="52" fill="url(#pigment-tin-interior)" stroke="#f9f7ef" stroke-width="1.3"/>
  <g clip-path="url(#pigment-rim-mask)">
   <path d="M70 41Q68 87 89 123L111 133Q87 90 90 31Z" fill="url(#pigment-reflect-strip)" opacity=".58"/>
   <path d="M117 24Q113 87 133 131L153 134Q131 85 137 23Z" fill="url(#pigment-reflect-strip)" opacity=".39"/>
   <path d="M208 23Q211 80 183 128L219 131Q245 87 244 38Z" fill="url(#pigment-reflect-strip)" opacity=".48"/>
   <ellipse cx="160" cy="111" rx="90" ry="28" fill="none" stroke="#c2c1be" stroke-opacity=".21" stroke-width=".65"/>
  </g>
  <path d="M58 68C70 41 110 23 159 23C207 23 247 41 261 68M54 81C59 111 109 135 160 135C216 135 261 111 266 81" fill="none" stroke="#fcfaf4" stroke-opacity=".80" stroke-width="1.4" stroke-linecap="round"/>
 </g>
 <g class="pigment-dispenser">
  <path d="M76 14L85 3Q86 2 89 2H232Q235 2 237 5L244 14Z" fill="url(#pigment-rack-top)" stroke="#b1afb4" stroke-width=".7"/>
  <rect x="76" y="13" width="168" height="21" rx="4.5" fill="url(#pigment-rack-face)" stroke="#a19ca3" stroke-width=".8"/>
  <path d="M81 14H239" fill="none" stroke="#fff" stroke-opacity=".74" stroke-width=".8"/>
  ${nozzles}
 </g></svg>`;
 const prefix='pigment-'+(++tinId)+'-';
 root.firstElementChild.innerHTML=root.firstElementChild.innerHTML.replaceAll('id="pigment-', 'id="'+prefix).replaceAll('url(#pigment-', 'url(#'+prefix);
 const canvas=node('canvas');canvas.width=320;canvas.height=209;root.append(canvas);
 const ctx=canvas.getContext('2d',{alpha:true});
 const frame=ctx.createImageData(320,145),d=frame.data;
 const bowlMask=new Float32Array(320*145);
 for(let y=23;y<136;y++)for(let x=53;x<268;x++){
  const mx=(x-160)/101.5,my=(y-79)/51.2;
  bowlMask[y*320+x]=smooth((1.003-Math.sqrt(mx*mx+my*my))/.035);
 }
 let counts=[0,0,0,0,0],level=0,mixed=0,anim=0,start=0,drops=[],stir=false;
 const spouts=[...root.querySelectorAll('[data-nozzle]')];
 const activePixels=[53,23,268,136];
 const motion=()=>!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.reduced!=='true';
 function paint(alpha,now=performance.now()){
  const arrived=[...counts];
  for(const drop of drops)if(now-drop.at<dropTime*.78)arrived[drop.i]--;
  const volume=arrived.reduce((a,b)=>a+b,0),cy=106-level*26;
  d.fill(0);ctx.clearRect(0,0,320,209);
  if(volume){
  const combined=rgb(blendColor(arrived).hex),rx=89+level*11,ry=25+level*22;
  const bend=stir?Math.sin(alpha*Math.PI*.95):0.0;
  const active=arrived.flatMap((n,i)=>n?[[i,n]]:[]);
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
  ctx.putImageData(frame,0,rackHeight);
  }
  for(const {i,at} of drops){
   const p=clamp((now-at)/dropTime);
   if(p>=.94)continue;
   const q=clamp(p/.82),q2=q*q,origin=nozzleX[i],sx=160+spots[i][0]*48;
   const x=origin+(sx-origin)*q2*.72,y=65+(rackHeight+cy+spots[i][1]*19-65)*q2;
   const radius=(1.8+3.4*smooth(q/.63))*(1-.28*smooth((p-.79)/.14));
   const gl=ctx.createRadialGradient(x-1.4,y-2.1,.25,x,y,radius*1.44);
   gl.addColorStop(0,'#fff9ea');gl.addColorStop(.2,pigments[i].hex);gl.addColorStop(1,pigments[i].hex);
   if(p<.74){
    const tail=Math.min(y-63.5,8+q2*21), stream=ctx.createLinearGradient(x,y-tail,x,y);
    stream.addColorStop(0,'transparent');stream.addColorStop(.69,pigments[i].hex);stream.addColorStop(1,pigments[i].hex);
    ctx.fillStyle=stream;ctx.beginPath();ctx.moveTo(x-.54,y-tail);ctx.quadraticCurveTo(x-1.15,y-8,x-radius*.65,y);
    ctx.lineTo(x+radius*.64,y);ctx.quadraticCurveTo(x+.92,y-11,x+.52,y-tail);ctx.closePath();ctx.fill();
   }
   ctx.fillStyle=gl;ctx.beginPath();ctx.ellipse(x,y,radius,radius*(1.03+q*.7-1.05*smooth((p-.78)/.14)),0,0,Math.PI*2);ctx.fill();
  }
 }
 const total=()=>counts.reduce((a,b)=>a+b,0)/limit;
 function switchSpouts(now){
  for(const [i,spout] of spouts.entries()){
   const lit=drops.some(d=>d.i===i&&now-d.at<175);
   if(lit)spout.dataset.active='true';else delete spout.dataset.active;
  }
  if(drops.length)root.dataset.pouring='true';else delete root.dataset.pouring;
 }
 function stop(){
  cancelAnimationFrame(anim);anim=0;stir=false;delete root.dataset.mixing;
  drops=[];switchSpouts(0);level=total();paint(0);
 }
 function pourTick(now){
  drops=drops.filter(x=>now-x.at<dropTime);
  const waiting=drops.reduce((n,d)=>n+1-smooth((now-d.at-dropTime*.64)/(dropTime*.36)),0);
  level=Math.max(0,total()-waiting/limit);switchSpouts(now);paint(0,now);
  anim=drops.length?requestAnimationFrame(pourTick):0;
 }
 function render(values,index=-1){
  if(values.every((v,i)=>v===counts[i]))return;
  if(stir){cancelAnimationFrame(anim);anim=0;stir=false;delete root.dataset.mixing;}
  counts=[...values];mixed=0;
  if(index<0||!motion()){stop();return;}
  const now=performance.now();drops.push({i:index,at:now});switchSpouts(now);
  if(!anim)anim=requestAnimationFrame(pourTick);
 }
 function mix(){
  if(!total())return;
  cancelAnimationFrame(anim);drops=[];switchSpouts(0);level=total();
  if(!motion()){mixed=1;stop();return;}
  stir=true;root.dataset.mixing='true';start=performance.now();const initial=mixed;
  const tick=(t)=>{
   const p=clamp((t-start)/delay);mixed=initial+(1-initial)*smooth((p-.12)/.83);paint(p,t);
   if(p<1)anim=requestAnimationFrame(tick);else {stir=false;delete root.dataset.mixing;anim=0;paint(0,t);}
  };
  anim=requestAnimationFrame(tick);
 }
 return {root,render,mix,stop};
}
