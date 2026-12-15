// Small original, deterministic audio beds rendered locally only when selected.
const TAU=2*Math.PI;
const loops={
 pink:{seconds:16,seed:614207,rms:.056},
 brown:{seconds:14,seed:12346,rms:.066},
 fan:{seconds:16,seed:49817,rms:.065},
 waves:{seconds:24,seed:82829,rms:.069},
 wind:{seconds:21,seed:19061,rms:.059},
 meadow:{seconds:22,seed:72109,rms:.052}
};
export const nightThunderTimeline=Object.freeze({seconds:42,cues:Object.freeze([1,14.25,27.5])});

function rng(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
// Crossfade a generated continuation into the opening. The samples immediately
// either side of the wrap come from the same stretch of signal: no zero gap.
export function joinNightTail(data,length){
 const overlap=data.length-length;
 for(let i=0;i<overlap;i++){
  const blend=.5-.5*Math.cos(Math.PI*i/overlap);
  data[i]=data[length+i]*(1-blend)+data[i]*blend;
 }
 return data.subarray(0,length);
}
// Rounded, heavily low-passed rolling thunder. The signal is intentionally zero
// between rumbles, so its first possible change and the loop seam are unambiguous.
function shapeDistantThunder(sampleRate){
 const {seconds,cues}=nightThunderTimeline;
 const data=new Float32Array(Math.round(seconds*sampleRate));
 const lowPass=hz=>1-Math.exp(-TAU*hz/sampleRate);
 const dc=lowPass(16),deep=lowPass(45),body=lowPass(95),air=lowPass(185),wood=lowPass(330);
 const ease=value=>{const x=Math.max(0,Math.min(1,value));return x*x*(3-2*x)};
 for(const [index,onset] of cues.entries()){
  const rand=rng(202625+index*6031),start=Math.round(onset*sampleRate);
  const span=[6.5,7.2,6.8][index],attack=[.86,1.18,.94][index],level=[.92,1,.84][index];
  let a=0,b=0,c=0,d=0,e=0;
  for(let tick=0;tick<Math.round(span*sampleRate);tick++){
   const t=tick/sampleRate,w=2*rand()-1;
   e+=wood*(w-e);a+=air*(w-a);b+=body*(a-b);c+=deep*(b-c);d+=dc*(c-d);
   const envelope=ease(t/attack)*ease((span-t)/(span*.65));
   const rolls=.59+.23*Math.sin(t*1.72+index*.9)**2+.18*Math.sin(t*4.12+index*1.18)**2;
   const rumble=(c-d)*.94+(b-c)*.41+(a-b)*.13+(e-a)*.045;
   data[start+tick]=rumble*envelope*rolls*level;
  }
 }
 let sumSquares=0;
 for(const value of data)sumSquares+=value*value;
 const gain=.043/Math.sqrt(sumSquares/data.length),limit=.21;
 for(let i=0;i<data.length;i++)data[i]=limit*Math.tanh(data[i]*gain/limit);
 return data;
}
// An ember bed with irregular clusters of short, rounded wood cracks.
// Unlike a continuous noise bed, the crackle is formed from discrete decays with a soft attack.
function shapeQuietFireplace(sampleRate){
 const length=30*sampleRate,data=new Float32Array(length+Math.round(sampleRate*.5)),bed=rng(90254),cracks=rng(408731);
 let body=0,warmth=0;
 for(let i=0;i<data.length;i++){
  body+=(2*bed()-1-body)*.043;warmth+=(body-warmth)*.006;
  const t=i/length;
  data[i]=.19*(body-warmth)*(.82+.12*Math.sin(TAU*3*t)+.06*Math.cos(TAU*7*t));
 }
 for(let start=.16;start<29.4;start+=.26+cracks()**2*1.22){
  const cluster=1+Math.floor(cracks()*4);
  let at=start;
  for(let j=0;j<cluster;j++){
   const strength=(.22+.69*cracks()**1.45)/(1+j*.20);
   const attack=.0028+cracks()*.0055, decay=.014+cracks()*.034;
   const pitch=125+cracks()*290, begin=Math.round(at*sampleRate);
   let fast=0,slow=0,air=0;
   for(let i=0;i<Math.ceil((attack+decay*4.6)*sampleRate)&&begin+i<length;i++){
    const t=i/sampleRate,w=2*cracks()-1;
    fast+=.38*(w-fast);slow+=.06*(fast-slow);air+=.61*(w-air);
    const rise=Math.min(1,t/attack),envelope=rise*rise*Math.exp(-t/decay);
    const wood=Math.sin(TAU*pitch*t)*Math.exp(-t/(decay*.61));
    data[begin+i]+=envelope*strength*(.68*(fast-slow)+.12*(air-fast)+.15*wood);
   }
   at+=.022+cracks()*.075;
   if(at>29.55)break;
  }
 }
 const peak=.219;
 let rounded=0;
 for(let i=0;i<data.length;i++){rounded+=(data[i]-rounded)*.35;data[i]=peak*Math.tanh(rounded/peak);}
 return joinNightTail(data,length);
}
export function shapeNightAmbience(id,sampleRate){
 if(id==='thunder')return shapeDistantThunder(sampleRate);
 if(id==='hearth')return shapeQuietFireplace(sampleRate);
 const spec=loops[id];
 if(!spec)throw new RangeError('Unknown ambience');
 const length=Math.round(spec.seconds*sampleRate),overlap=Math.round(sampleRate*.74);
 const data=new Float32Array(length+overlap),rand=rng(spec.seed);
 let deep=0,bass=0,mid=0,soft=0,high=0,floor=0,grain=0,phase=0,p0=0,p1=0,p2=0,p3=0,p4=0,p5=0,p6=0;
 for(let i=0;i<data.length;i++){
  const t=i/sampleRate,relative=i/length;
  const white=2*rand()-1;
  deep+=.004*(white-deep);
  bass+=.018*(white-bass);
  floor+=.00038*(bass-floor);
  mid+=.086*(white-mid);
  soft+=.20*(white-soft);
  high+=.44*(white-high);
  const hi=high-soft,lo=bass-floor;
  let sample;
  switch(id){
   case 'pink':{
    // Weighted parallel one-pole filters give an approximate 1/f power slope.
    p0=.99886*p0+white*.0555179;p1=.99332*p1+white*.0750759;
    p2=.969*p2+white*.153852;p3=.8665*p3+white*.3104856;
    p4=.55*p4+white*.5329522;p5=-.7616*p5-white*.016898;
    sample=p0+p1+p2+p3+p4+p5+p6+white*.5362;p6=white*.115926;
    break;
   }
   case 'brown':
    // Rumbly spectral tilt with a tiny bit of soft air for phone speakers.
    sample=(deep-floor)*.86+lo*.29+mid*.08;
    break;
   case 'fan':{
    const motor=TAU*57*t, flutter=.94+.036*Math.cos(TAU*relative*7)+.024*Math.sin(TAU*relative*3);
    const hum=.95*Math.sin(motor)+.36*Math.sin(motor*2+.71)+.15*Math.sin(motor*3)+.055*Math.sin(motor*5);
    sample=flutter*(.052*hum+.54*mid+.12*soft+.13*lo);
    break;
   }
   case 'waves':{
    const swell=(.5+.5*Math.sin(TAU*relative*3+.42*Math.sin(TAU*relative)))**2.3;
    const foam=(.5+.5*Math.cos(TAU*relative*3+.3))**6;
    sample=(.30+.80*swell)*(soft*.32+mid*.34+lo*.42)+foam*hi*.14;
    break;
   }
   case 'wind':{
    const roll=(.5+.5*Math.sin(TAU*(relative*2)+.48*Math.sin(TAU*relative)))**2;
    const veil=.33+.67*roll+.09*Math.cos(TAU*relative*5+.6);
    sample=veil*(.92*lo+.52*mid+.10*soft)+deep*.4;
    break;
   }
   case 'meadow':{
    const shuffle=.64+.13*Math.cos(TAU*relative*4)+.12*Math.sin(TAU*relative+.3);
    const cricket=(.5+.5*Math.cos(TAU*(relative*23+.14*Math.sin(TAU*relative*2))))**9;
    const pulse=(.5+.5*Math.cos(TAU*relative*59))**4;
    phase+=TAU*(1260+13*Math.sin(TAU*relative*3))/sampleRate;
    grain+=.031*(hi-grain);
    sample=shuffle*(.57*mid+.22*soft+.48*lo)+.024*cricket*pulse*(Math.sin(phase)+.19*Math.sin(phase*1.97))+.05*grain;
    break;
   }
  }
  data[i]=sample;
 }
 const loop=joinNightTail(data,length);
 let mean=0,energy=0;
 for(const s of loop){mean+=s;energy+=s*s}
 mean/=length;
 const calibrate=spec.rms/Math.sqrt(Math.max(1e-9,energy/length-mean*mean));
 // Soft limiting prevents grain or noise peaks from startling listeners or clipping a layered mix.
 const limit=.25;
 for(let i=0;i<length;i++)loop[i]=limit*Math.tanh((loop[i]-mean)*calibrate/limit);
 return loop;
}
