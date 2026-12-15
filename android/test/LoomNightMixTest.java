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
  if(args.length==1)checkLibrary(java.nio.file.Paths.get(args[0]));
  System.out.println("LoomNightMixTest: timer, ramps, layer budget, stereo, silence and validation");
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
   for(int block=0;block<100;block++){
    audible=Math.max(audible,mixer.fill(frames,solo,0,block*30L));
    best=Math.max(best,peak(frames));
   }
   String id=LoomNightMix.IDS[i];
   check(audible>.007&&best>120&&best<10000,"audible, bounded native solo playback: "+id);
   check(mixer.audiblePositions(solo,0)[i]>=0,"native clock is advancing: "+id);
   // Drive the real native output across the PCM wrap, not just a constant fixture.
   checkWrap(clips,i,levels,frames);
   for(int block=0;block<40;block++)mixer.fill(frames,new LoomNightMix.Choice(0,levels,0),0,0);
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
