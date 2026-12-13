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
 root.innerHTML=`<svg viewBox="0 0 320 276" focusable="false" aria-hidden="true">
 <defs>
  <linearGradient id="pigment-tin-metal" x1="0" y1="0" x2="1" y2="0">
   <stop stop-color="#484342"/><stop offset=".07" stop-color="#9b9891"/><stop offset=".19" stop-color="#d5d1c9"/>
   <stop offset=".34" stop-color="#bebbb4"/><stop offset=".52" stop-color="#e0ddd5"/><stop offset=".75" stop-color="#c3bfb8"/>
   <stop offset=".91" stop-color="#77736d"/><stop offset="1" stop-color="#a4a19a"/>
  </linearGradient>
  <linearGradient id="pigment-tin-depth" x2="0" y2="1"><stop stop-color="#332e2d" stop-opacity=".39"/><stop offset=".19" stop-color="#332e2d" stop-opacity=".04"/><stop offset=".76" stop-color="#4b4440" stop-opacity=".04"/><stop offset="1" stop-color="#262021" stop-opacity=".28"/></linearGradient>
  <linearGradient id="pigment-tin-lip" x1="0" y1="0" x2=".17" y2="1"><stop stop-color="#fffaf1"/><stop offset=".23" stop-color="#b3ada1"/><stop offset=".50" stop-color="#8f887e"/><stop offset=".78" stop-color="#fdf7e9"/><stop offset="1" stop-color="#aaa297"/></linearGradient>
  <linearGradient id="pigment-tin-interior" x1="0" y1="0" x2=".18" y2="1">
   <stop stop-color="#423e3e"/><stop offset=".47" stop-color="#605857"/><stop offset=".77" stop-color="#847a74"/><stop offset="1" stop-color="#a29589"/>
  </linearGradient>
  <radialGradient id="pigment-tin-floor" cx=".46" cy=".52" r=".63" gradientTransform="translate(0 .10) scale(1 .86)">
   <stop stop-color="#f2e9d8"/><stop offset=".64" stop-color="#c2b4a5"/><stop offset="1" stop-color="#a08d7c"/>
  </radialGradient>
  <linearGradient id="pigment-can-label">
   <stop stop-color="#9e876d"/><stop offset=".16" stop-color="#efe2cc"/><stop offset=".45" stop-color="#fbefdb"/><stop offset=".73" stop-color="#eee1cb"/><stop offset="1" stop-color="#b29579"/>
  </linearGradient>
  <linearGradient id="pigment-reflect-strip" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#fff7e7" stop-opacity="0"/><stop offset=".45" stop-color="#fff7e7" stop-opacity=".29"/><stop offset="1" stop-color="#fff7e7" stop-opacity="0"/></linearGradient>
  <linearGradient id="pigment-rack-face" x2="0" y2="1"><stop stop-color="#e2dfdf"/><stop offset=".67" stop-color="#b7b3b6"/><stop offset="1" stop-color="#918d95"/></linearGradient>
  <linearGradient id="pigment-rack-top" x2="0" y2="1"><stop stop-color="#f1eeeb"/><stop offset="1" stop-color="#c8c5c5"/></linearGradient>
  <linearGradient id="pigment-stem" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#6b6a73"/><stop offset=".3" stop-color="#eeeae6"/><stop offset=".56" stop-color="#c5c4ca"/><stop offset="1" stop-color="#7b7a82"/></linearGradient>
  <radialGradient id="pigment-foot-shadow"><stop stop-color="#271c25" stop-opacity=".28"/><stop offset=".6" stop-color="#29232c" stop-opacity=".16"/><stop offset="1" stop-color="#29232c" stop-opacity="0"/></radialGradient>
  <clipPath id="pigment-rim-mask"><ellipse cx="160" cy="74" rx="99" ry="42"/></clipPath>
 </defs>
 <g transform="translate(0 ${rackHeight})">
  <ellipse cx="165" cy="194" rx="125" ry="20" fill="url(#pigment-foot-shadow)"/>
  <!-- The same radius at the top and foot reads as a can, not a tapered glass. -->
  <path d="M54 74H266V165C266 188 218 203 160 203S54 188 54 165Z" fill="url(#pigment-tin-metal)" stroke="#796f67" stroke-width=".8"/>
  <path d="M55 75H265V165C265 188 218 202 160 202S55 188 55 165Z" fill="url(#pigment-tin-depth)"/>
  <path d="M55 98C63 121 111 133 160 133S257 121 265 98V153C255 176 208 190 160 190S65 176 55 153Z" fill="url(#pigment-can-label)"/>
  <path d="M57 105C72 124 120 136 161 136C210 136 251 124 264 105M57 150C73 172 118 185 160 186C214 186 250 172 264 150" fill="none" stroke="#b78b75" stroke-width="1" opacity=".71"/>
  <path d="M54 165C53 187 101 203 160 203S267 187 266 165V173C265 193 215 207 160 207S55 193 54 173Z" fill="url(#pigment-tin-lip)" stroke="#776e65" stroke-width=".9"/>
  <path d="M55 170C62 190 110 204 161 204C216 204 259 189 265 171" fill="none" stroke="#fff8e8" stroke-width="1.1" opacity=".73"/>
  <g fill="#55423d" text-anchor="middle">
   <path d="M160 136c-3.1 4.1-5 6.6-5 9.2a5 5 0 0 0 10 0c0-2.6-1.9-5.1-5-9.2Z" fill="none" stroke="#69514d" stroke-width="1.3"/>
   <text x="160" y="161" font-size="10" font-family="Georgia,serif" letter-spacing="2.1">PETAL</text>
   <path d="M125 159h10m50 0h10" fill="none" stroke="#9a6d60" stroke-width=".8" opacity=".65"/>
  </g>
  <ellipse cx="160" cy="74" rx="107" ry="48" fill="url(#pigment-tin-lip)" stroke="#7b7065" stroke-width="1"/>
  <ellipse cx="160" cy="74" rx="102" ry="44" fill="#796f63" stroke="#fff7e7" stroke-width="1.45"/>
  <ellipse cx="160" cy="74" rx="99" ry="42" fill="url(#pigment-tin-interior)"/>
  <g clip-path="url(#pigment-rim-mask)">
   <ellipse cx="160" cy="110" rx="98" ry="39" fill="url(#pigment-tin-floor)" stroke="#514746" stroke-opacity=".29" stroke-width="1"/>
   <path d="M80 37H105Q106 66 121 93L100 104Q85 84 80 37ZM195 29H234Q231 78 207 98L184 91Q198 59 195 29Z" fill="url(#pigment-reflect-strip)" opacity=".7"/>
  </g>
  <path d="M56 78C65 105 111 121 160 121C210 121 255 105 265 78" fill="none" stroke="#fff8e9" stroke-opacity=".87" stroke-width="1.1"/>
  <path d="M56 105q-10-1-11 4v9q1 4 10 3m210-16q10-1 11 4v9q-1 4-10 3" fill="url(#pigment-tin-metal)" stroke="#72665d" stroke-width=".9" stroke-linecap="round"/>
  <path d="M47 116c-7 11-3 26 18 36c18 8 37 12 59 14m149-50c7 11 3 26-18 36c-18 8-37 12-59 14" fill="none" stroke="#746e67" stroke-width="2.55" stroke-linecap="round"/>
  <path d="M47 115c-7 11-3 26 18 36c15 7 37 13 59 15m149-51c7 11 3 26-18 36c-15 7-37 13-59 15" fill="none" stroke="#ece4d9" stroke-width=".8" opacity=".75" stroke-linecap="round"/>
  <path d="M124 166Q160 172 196 166" fill="none" stroke="#897c6d" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M124 165Q160 171 196 165" fill="none" stroke="#dfc8a9" stroke-width="1.35" stroke-linecap="round"/>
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
  const mx=(x-160)/98.6,my=(y-74)/41.8;
  bowlMask[y*320+x]=smooth((1.003-Math.sqrt(mx*mx+my*my))/.035);
 }
 let counts=[0,0,0,0,0],level=0,mixed=0,anim=0,start=0,drops=[],stir=false;
 const spouts=[...root.querySelectorAll('[data-nozzle]')];
 const activePixels=[53,23,268,136];
 const motion=()=>!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.reduced!=='true';
 function paint(alpha,now=performance.now()){
  const arrived=[...counts];
  for(const drop of drops)if(now-drop.at<dropTime*.78)arrived[drop.i]--;
  const volume=arrived.reduce((a,b)=>a+b,0),cy=101-level*26;
  d.fill(0);ctx.clearRect(0,0,320,209);
  if(volume){
  const combined=rgb(blendColor(arrived).hex),rx=86+level*13,ry=20+level*22;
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
