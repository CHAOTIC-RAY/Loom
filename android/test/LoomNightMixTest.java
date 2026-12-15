package com.chaosstudio.loom;

import java.util.Arrays;

/** Runs in the plain JDK; the same PCM path is used by the Android AudioTrack service. */
public final class LoomNightMixTest {
 private static void check(boolean valid,String label){if(!valid)throw new AssertionError(label);}
 private static int peak(short[] samples){int p=0;for(short s:samples)p=Math.max(p,Math.abs((int)s));return p;}
 public static void main(String[] args) throws Exception {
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
  for(int pass=0;pass<36;pass++)mixer.fill(frames,all,0,0);
  int audible=peak(frames);check(audible>4000&&audible<15000,"bounded enabled-track gain");
  mixer.fill(frames,all,6000,3000);
  int fading=peak(frames);check(fading*1.8<audible&&fading*2.2>audible,"six-second linear fade");
  float meter=mixer.fill(frames,all,0,0);check(meter>0&&meter<=1,"normalized output-only meter");
  check(mixer.fill(frames,all,6000,6000)==0&&peak(frames)==0,"nothing after sleep deadline");
  LoomNightMix.Choice mute=new LoomNightMix.Choice(0,levels,0);
  for(int pass=0;pass<36;pass++)mixer.fill(frames,mute,0,0);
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
  testQuietBoostAndPeakGuard();
  testLiveBlend();
  if(args.length==1)checkLibrary(java.nio.file.Paths.get(args[0]));
  System.out.println("LoomNightMixTest: timer, 1.6x boost, peak guard, live mix change, stereo, silence and loop wraps");
 }
 private static void testQuietBoostAndPeakGuard(){
  int count=LoomNightMix.IDS.length;
  short[][] clips=new short[count][1000];
  for(short[] clip:clips)Arrays.fill(clip,(short)10000);
  int[] max=new int[count];Arrays.fill(max,100);
  short[] stereo=new short[LoomNightMix.FRAMES*2];
  LoomNightMix mixer=new LoomNightMix(clips);
  LoomNightMix.Choice solo=new LoomNightMix.Choice(1,max,0);
  for(int block=0;block<40;block++)mixer.fill(stereo,solo,0,0);
  double oldPeak=10000*.42*Math.sqrt((1+.18)/2);
  check(Math.abs(peak(stereo)/oldPeak-1.6)<.01,"quiet solo measures 1.6x the former output");
  for(short[] clip:clips)Arrays.fill(clip,Short.MIN_VALUE);
  mixer=new LoomNightMix(clips); // Worst-case coincident negative PCM peaks.
  LoomNightMix.Choice all=new LoomNightMix.Choice(LoomNightMix.ALL,max,0);
  LoomNightMix.Choice alternating=new LoomNightMix.Choice(0x5555,max,0);
  for(int block=0;block<180;block++){
   mixer.fill(stereo,block<40||block%3==0?all:alternating,0,0);
   int peak=peak(stereo);
   check(peak<=28180,"loud overlap stays below the PCM ceiling without clipping");
   if(block==39)check(peak>26000,"combined peak approaches safe ceiling rather than over-attenuating");
  }
 }
 private static void testLiveBlend(){
  int count=LoomNightMix.IDS.length;
  short[][] clips=new short[count][3001];
  Arrays.fill(clips[0],(short)6000);
  Arrays.fill(clips[1],(short)10000);
  int[] max=new int[count];Arrays.fill(max,100);
  short[] stereo=new short[LoomNightMix.FRAMES*2];
  LoomNightMix mixer=new LoomNightMix(clips);
  LoomNightMix.Choice first=new LoomNightMix.Choice(1|4,max,0);
  LoomNightMix.Choice second=new LoomNightMix.Choice(2|4,max,0);
  int blockMs=LoomNightMix.FRAMES*1000/LoomNightMix.RATE;
  check(blockMs==10,"new mix rendered within the next 10 ms block");
  for(int block=0;block<40;block++)mixer.fill(stereo,first,0,0);
  int last=stereo[stereo.length-2];
  mixer.fill(stereo,second,0,0);
  check(Math.abs(stereo[0]-last)<=8,"incoming mix begins without a discontinuity");
  check(stereo[stereo.length-2]>last+200,"incoming mix already audible in its first block");
  for(short sample:stereo)check(sample>0,"no silent gap between mixes");
  check(mixer.audiblePositions(second,0)[0]==-1,"outgoing track no longer selected");
  check(mixer.audiblePositions(second,0)[1]==blockMs,"incoming layer has its own loop clock");
  long sharedPosition=(41L*LoomNightMix.FRAMES%3001)*1000/LoomNightMix.RATE;
  check(mixer.audiblePositions(second,0)[2]==sharedPosition,"a retained layer is not restarted");
 }
 private static void checkLibrary(java.nio.file.Path directory) throws Exception {
  int count=LoomNightMix.IDS.length;
  short[][] clips=new short[count][];
  int[] levels=new int[count];Arrays.fill(levels,55);
  short[] frames=new short[LoomNightMix.FRAMES*2];
  for(int i=0;i<count;i++){
   String id=LoomNightMix.IDS[i];
   byte[] file=java.nio.file.Files.readAllBytes(directory.resolve(id+".pcm"));
   check(file.length>0&&file.length%2==0,"valid staged PCM: "+id);
   clips[i]=new short[file.length/2];
   java.nio.ByteBuffer.wrap(file).order(java.nio.ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(clips[i]);
  }
  for(int i=0;i<count;i++){
   LoomNightMix mixer=new LoomNightMix(clips);
   LoomNightMix.Choice solo=new LoomNightMix.Choice(1<<i,levels,0);
   int best=0;float audible=0;
   for(int block=0;block<3*LoomNightMix.RATE/LoomNightMix.FRAMES;block++){
    audible=Math.max(audible,mixer.fill(frames,solo,0,block*LoomNightMix.FRAMES*1000L/LoomNightMix.RATE));
    best=Math.max(best,peak(frames));
   }
   String id=LoomNightMix.IDS[i];
   check(audible>.007&&best>120&&best<10000,"audible, bounded native solo playback: "+id);
   check(mixer.audiblePositions(solo,0)[i]>=0,"native clock is advancing: "+id);
   // Drive the real native output across the PCM wrap, not just a constant fixture.
   checkWrap(clips,i,levels,frames);
   for(int block=0;block<120;block++)mixer.fill(frames,new LoomNightMix.Choice(0,levels,0),0,0);
   check(peak(frames)==0,"native mute reaches zero: "+id);
   System.out.println("Staged native PCM solo: "+id+" peak "+best);
  }
 }

 private static void checkWrap(short[][] clips,int index,int[] levels,short[] stereo){
  LoomNightMix mixer=new LoomNightMix(clips);
  LoomNightMix.Choice solo=new LoomNightMix.Choice(1<<index,levels,0);
  short[] clip=clips[index];
  String id=LoomNightMix.IDS[index];
  // Account for constant native attenuation and pan without hardcoding pan angles.
  int blockSize=LoomNightMix.FRAMES, position=0;
  for(int from=0;from<clip.length+blockSize;from+=blockSize){
   mixer.fill(stereo,solo,0,0);
   if(from+blockSize>=clip.length-blockSize){
    int loudest=0;
    for(int i=1;i<blockSize;i++)
     if(Math.abs(clip[(from+i)%clip.length])>Math.abs(clip[(from+loudest)%clip.length]))loudest=i;
    int source=clip[(from+loudest)%clip.length];
    double scale=source==0?0:(double)stereo[2*loudest]/source;
    for(int i=0;i<blockSize;i++){
     double expected=clip[(from+i)%clip.length]*scale;
     check(Math.abs(stereo[2*i]-expected)<=2,"no dropped or inserted samples at wrap: "+id);
    }
   }
   position+=blockSize;
   if(position>=clip.length)
    check(mixer.audiblePositions(solo,0)[index]==((long)(position%clip.length)*1000)/LoomNightMix.RATE,"native loop timeline wraps: "+id);
  }
 }
}
