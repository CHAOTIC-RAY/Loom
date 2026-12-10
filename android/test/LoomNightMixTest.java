package com.chaosstudio.loom;

import java.util.Arrays;

/** Runs in the plain JDK; the same PCM path is used by the Android AudioTrack service. */
public final class LoomNightMixTest {
 private static void check(boolean valid,String label){if(!valid)throw new AssertionError(label);}
 private static int peak(short[] samples){int p=0;for(short s:samples)p=Math.max(p,Math.abs((int)s));return p;}
 public static void main(String[] args){
  int count=LoomNightMix.IDS.length;
  short[][] clips=new short[count][61];
  int[] levels=new int[count];Arrays.fill(levels,100);
  for(short[] clip:clips)Arrays.fill(clip,(short)10000);
  LoomNightMix mixer=new LoomNightMix(clips);
  short[] frames=new short[LoomNightMix.FRAMES*2];
  LoomNightMix.Choice all=new LoomNightMix.Choice(LoomNightMix.ALL,levels,30);
  check(LoomNightMix.deadline(all,1000)==1801000,"timer uses monotonic time");
  mixer.fill(frames,all,0,0);
  check(frames[0]>0&&Math.abs(frames[0])<Math.abs(frames[frames.length-2]),"click-free fade in");
  for(int pass=0;pass<12;pass++)mixer.fill(frames,all,0,0);
  int audible=peak(frames);check(audible>4000&&audible<15000,"bounded enabled-track gain");
  mixer.fill(frames,all,6000,3000);
  int fading=peak(frames);check(fading*1.8<audible&&fading*2.2>audible,"six-second linear fade");
  float meter=mixer.fill(frames,all,0,0);check(meter>0&&meter<=1,"normalized output-only meter");
  check(mixer.fill(frames,all,6000,6000)==0&&peak(frames)==0,"nothing after sleep deadline");
  LoomNightMix.Choice mute=new LoomNightMix.Choice(0,levels,0);
  for(int pass=0;pass<12;pass++)mixer.fill(frames,mute,0,0);
  check(peak(frames)==0,"disabling layers reaches silence");
  for(int index=0;index<2;index++){
   mixer=new LoomNightMix(clips);
   mixer.fill(frames,new LoomNightMix.Choice(1<<index,levels,0),0,0);
   int left=frames[frames.length-2],right=frames[frames.length-1];
   check(index==0?left>right:right>left,"rain layers retain their stereo placement");
   LoomNightMix.Choice active=new LoomNightMix.Choice(1<<index,levels,0);
   check(mixer.audiblePositions(active,LoomNightMix.FRAMES+1)[index]==-1,"not audible before queued frames play");
   check(mixer.audiblePositions(active,LoomNightMix.FRAMES-48)[index]==3,"loop offset subtracts output queue");
  }
  check(!LoomNightMix.validMinutes(7),"arbitrary timer lengths are rejected");
  boolean invalid=false;
  try{new LoomNightMix.Choice(LoomNightMix.ALL+1,levels,0);}catch(IllegalArgumentException expected){invalid=true;}
  check(invalid,"unknown mask bits rejected");
  System.out.println("LoomNightMixTest: timer, ramps, layer budget, stereo, silence and validation");
 }
}
