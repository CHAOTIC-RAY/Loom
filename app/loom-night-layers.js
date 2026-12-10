// Small original, deterministic audio beds rendered locally only when selected.
const TAU=2*Math.PI;
const loops={
 brown:{seconds:14,seed:12346,rms:.066},
 fan:{seconds:16,seed:49817,rms:.065},
 waves:{seconds:24,seed:82829,rms:.069},
 wind:{seconds:21,seed:19061,rms:.059},
 hearth:{seconds:18,seed:90254,rms:.052},
 meadow:{seconds:22,seed:72109,rms:.052}
};
function rng(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
export function shapeNightAmbience(id,sampleRate){
 const spec=loops[id];
 if(!spec)throw new RangeError('Unknown ambience');
 const length=Math.round(spec.seconds*sampleRate),overlap=Math.round(sampleRate*.74);
 const data=new Float32Array(length+overlap),rand=rng(spec.seed);
 let deep=0,bass=0,mid=0,soft=0,high=0,floor=0,burst=0,spark=0,spark2=0,grain=0,phase=0;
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
   case 'hearth':{
    // Small unpitched ember grains. Smoothed attack and bounded gain, never a sharp pop.
    if(rand()<.00076)burst=Math.min(.75,burst+.25+.3*rand());
    burst*=.9982;
    spark+=.044*(burst-spark);
    spark2+=.047*(hi-spark2);
    sample=.73*lo+.36*mid+.09*soft+spark*(.33*soft+.18*spark2);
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
 // Crossfade an extra tail over the opening; the seam begins at the exact original tail continuation.
 for(let i=0;i<overlap;i++){
  const blend=.5-.5*Math.cos(Math.PI*i/overlap);
  data[i]=data[i+length]*(1-blend)+data[i]*blend;
 }
 const loop=data.subarray(0,length);
 let mean=0,energy=0;
 for(const s of loop){mean+=s;energy+=s*s}
 mean/=length;
 const calibrate=spec.rms/Math.sqrt(Math.max(1e-9,energy/length-mean*mean));
 // Soft limiting prevents grain or noise peaks from startling listeners or clipping a layered mix.
 const limit=.25;
 for(let i=0;i<length;i++)loop[i]=limit*Math.tanh((loop[i]-mean)*calibrate/limit);
 return loop;
}
