package com.chaosstudio.loom;

/** A small PCM mixer independent of the WebView, Android lifecycle, or wall-clock changes. */
final class LoomNightMix {
 static final int RATE=16000, FRAMES=160, FADE_MS=6000, MAX_CLIP_FRAMES=RATE*45;
 static final String[] IDS={"window","canopy","waves","wind","hearth","meadow","brown","fan","keys","pad","bells","thunder","pink","strings","guitar"};
 static final int ALL=(1<<IDS.length)-1;
 private static final float GAIN_PER_PERCENT=.0042f*1.6f;
 private static final float PEAK_CEILING=.86f*Short.MAX_VALUE;
 private static final float GAIN_RAMP=.0022f; // Same 28 ms time constant for every layer.
 private static final double[] PAN={-.18,.18,-.08,.12,-.13,.17,0,.04,-.12,.12,.06,0,0,-.09,.09};

 static final class Choice {
  final int mask,minutes;
  final int[] levels;
  Choice(int mask,int[] levels,int minutes){
   if(mask<0||(mask&~ALL)!=0||levels==null||levels.length!=IDS.length||!validMinutes(minutes))
    throw new IllegalArgumentException("Invalid mix");
   for(int level:levels)if(level<0||level>100)throw new IllegalArgumentException("Invalid level");
   this.mask=mask;this.levels=levels.clone();this.minutes=minutes;
  }
 }

 static boolean validMinutes(int minutes){return minutes==0||minutes==15||minutes==30||minutes==45||minutes==60||minutes==90;}
 static long deadline(Choice choice,long now){return choice.minutes==0?0:now+choice.minutes*60000L;}
 static float timerGain(long deadline,double now){
  if(deadline==0)return 1;
  return (float)Math.max(0,Math.min(1,(deadline-now)/FADE_MS));
 }
 private static short sample(float raw){return (short)Math.round(Math.max(-32768,Math.min(32767,raw)));}

 private final short[][] clips;
 private final int[] offset=new int[IDS.length];
 private final long[] age=new long[IDS.length];
 private final float[] gain=new float[IDS.length],left=new float[FRAMES],right=new float[FRAMES];
 private final float[] leftPan=new float[IDS.length],rightPan=new float[IDS.length];
 private final float[] peaks=new float[IDS.length];
 private final float[] targets=new float[IDS.length];
 private Choice previousChoice;
 LoomNightMix(short[][] clips){
  if(clips.length!=IDS.length)throw new IllegalArgumentException("Wrong soundtrack");
  for(int i=0;i<IDS.length;i++){
   if(clips[i]==null||clips[i].length==0||clips[i].length>MAX_CLIP_FRAMES)throw new IllegalArgumentException("Invalid audio");
   for(short pcm:clips[i])peaks[i]=Math.max(peaks[i],Math.abs((int)pcm));
   leftPan[i]=(float)Math.sqrt((1-PAN[i])/2);rightPan[i]=(float)Math.sqrt((1+PAN[i])/2);
  }
  this.clips=clips.clone();
 }

 long[] audiblePositions(Choice choice,long queuedFrames){
  long[] positions=new long[IDS.length];
  for(int i=0;i<positions.length;i++){
   long audible=age[i]-Math.max(0,queuedFrames);
   positions[i]=(choice.mask&(1<<i))!=0&&choice.levels[i]>0&&audible>=0&&age[i]>0?
    (audible%clips[i].length)*1000/RATE:-1;
  }
  return positions;
 }
 private void setTargets(Choice choice){
  if(choice==previousChoice)return;
  previousChoice=choice;
  float levels=0,peakLeft=0,peakRight=0;
  for(int i=0;i<IDS.length;i++)if((choice.mask&(1<<i))!=0){
   int level=choice.levels[i];
   levels+=level;
   peakLeft+=level*peaks[i]*leftPan[i];
   peakRight+=level*peaks[i]*rightPan[i];
  }
  // Stay below the output ceiling even for coincident peaks in every layer.
  final float scale=Math.min(GAIN_PER_PERCENT*Math.min(1f,300f/Math.max(100,levels)),
    PEAK_CEILING/Math.max(1f,Math.max(peakLeft,peakRight)));
  for(int i=0;i<IDS.length;i++)targets[i]=(choice.mask&(1<<i))!=0?choice.levels[i]*scale:0f;
 }
 float fill(short[] stereo,Choice choice,long deadline,long now){
  if(stereo.length!=FRAMES*2)throw new IllegalArgumentException("Wrong buffer");
  java.util.Arrays.fill(left,0);java.util.Arrays.fill(right,0);
  setTargets(choice);
  for(int i=0;i<IDS.length;i++){
   final float target=targets[i];
   float g=gain[i];
   if(target==0&&g<.000025f){gain[i]=0;offset[i]=0;age[i]=0;continue;}
   int index=offset[i];short[] clip=clips[i];
   final float l=leftPan[i],r=rightPan[i];
   for(int j=0;j<FRAMES;j++){
    // Identical ramps mean the current gain vector remains a convex blend
    // of safe vectors even while a new mix overlaps the outgoing mix.
    g+=(target-g)*GAIN_RAMP;
    final float value=clip[index++]*g;
    left[j]+=value*l; right[j]+=value*r;
    if(index==clip.length)index=0;
   }
   gain[i]=g;offset[i]=index;age[i]+=FRAMES;
  }
  double power=0;
  for(int j=0;j<FRAMES;j++){
   float fade=timerGain(deadline,now+(1000.0*j)/RATE);
   short l=sample(left[j]*fade),r=sample(right[j]*fade);
   stereo[2*j]=l;stereo[2*j+1]=r;power+=(double)l*l+(double)r*r;
  }
  return (float)Math.min(1,4*Math.sqrt(power/stereo.length)/32768);
 }
}
