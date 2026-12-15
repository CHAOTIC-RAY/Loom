package com.chaosstudio.loom;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** A user-started, offline media playback foreground service. It never auto-starts. */
public final class LoomNightSoundsService extends Service {
 static final String OPEN_PLAYER="com.chaosstudio.loom.OPEN_NIGHT_SOUNDS";
 private static final String PLAY="com.chaosstudio.loom.NIGHT_PLAY",STOP="com.chaosstudio.loom.NIGHT_STOP",TOKEN="token";
 private static final String CHANNEL="loom-night-sounds";
 private static final int NOTIFICATION=7104;
 private static final long PAUSE_TIMEOUT_MS=5*60*1000L;
 // Keep the existing 60 ms headroom (or hardware's higher minimum) while
 // re-reading choices every 10 ms instead of 30 ms.
 private static final int STREAM_BUFFER_BYTES=LoomNightMix.RATE*60/1000*4;
 private static final int STREAM_RETRY_MS=5;
 private static final AudioAttributes AUDIO=new AudioAttributes.Builder()
  .setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
 private static final Object LOCK=new Object();
 private static volatile Playback playback=new Playback(0,null,0,false,false,false,0,"");
 private static volatile LoomNightSoundsService owner;
 private static long nextToken;
 private static volatile Meter meter=new Meter(0,0,0,0,null);
 private static final class Meter {
  final long token,stamp,positionMs;
  final long[] layers;
  final float amount;
  Meter(long token,float amount,long stamp,long positionMs,long[] layers){
   this.token=token;this.amount=amount;this.stamp=stamp;this.positionMs=positionMs;this.layers=layers;
  }
 }
 private final Handler main=new Handler(Looper.getMainLooper());
 private AudioManager audio;
 private AudioFocusRequest focus;
 private MediaSession session;
 private PowerManager.WakeLock wake;
 private boolean noisyRegistered,foreground;
 private long workerToken,focusGeneration;
 private int startId;
 private final Runnable pausedExpiry=this::checkPausedExpiry;
 private final BroadcastReceiver becomingNoisy=new BroadcastReceiver(){
  @Override public void onReceive(Context context,Intent intent){
   if(AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction()))finish(workerToken,"Headphones disconnected. Play again when you’re ready.");
  }
 };

 private static final class Playback {
  final long token,deadline,pauseAt;
  final LoomNightMix.Choice choice;
  final boolean starting,playing,paused;
  final String error;
  Playback(long token,LoomNightMix.Choice choice,long deadline,boolean starting,boolean playing,boolean paused,long pauseAt,String error){
   this.token=token;this.choice=choice;this.deadline=deadline;this.starting=starting;this.playing=playing;
   this.paused=paused;this.pauseAt=pauseAt;this.error=error;
  }
  boolean active(){return starting||playing||paused;}
  long pauseUntil(){return Math.min(deadline==0?Long.MAX_VALUE:deadline,pauseAt+PAUSE_TIMEOUT_MS);}
  Playback stopped(String error){return new Playback(token,choice,0,false,false,false,0,error);}
  Playback asPaused(long now){return new Playback(token,choice,deadline,false,false,true,now,"");}
  Playback asPlaying(){return new Playback(token,choice,deadline,false,true,false,0,"");}
  Playback withMix(LoomNightMix.Choice next,long deadline){return new Playback(token,next,deadline,starting,playing,paused,pauseAt,"");}
 }

 private static int integral(Object raw){
  if(!(raw instanceof Number))throw new IllegalArgumentException("Expected number");
  Number n=(Number)raw;int value=n.intValue();
  if(n.doubleValue()!=value)throw new IllegalArgumentException("Expected whole number");
  return value;
 }
 private static LoomNightMix.Choice choice(String payload) throws JSONException{
  if(payload==null||payload.length()>512)throw new IllegalArgumentException("Invalid payload");
  JSONObject data=new JSONObject(payload);
  if(data.length()!=3)throw new IllegalArgumentException("Unknown field");
  JSONObject volumes=data.getJSONObject("levels");
  JSONArray enabled=data.getJSONArray("selected");
  if(volumes.length()!=LoomNightMix.IDS.length||enabled.length()>LoomNightMix.IDS.length)
   throw new IllegalArgumentException("Wrong number of layers");
  int mask=0;int[] levels=new int[LoomNightMix.IDS.length];
  for(int i=0;i<levels.length;i++)levels[i]=integral(volumes.get(LoomNightMix.IDS[i]));
  for(int i=0;i<enabled.length();i++){
   Object id=enabled.get(i);int slot=java.util.Arrays.asList(LoomNightMix.IDS).indexOf(id);
   if(slot<0||(mask&(1<<slot))!=0)throw new IllegalArgumentException("Invalid layer");
   mask|=1<<slot;
  }
  return new LoomNightMix.Choice(mask,levels,integral(data.get("minutes")));
 }

 static boolean begin(Context context,String payload){
  try{
   LoomNightMix.Choice mix=choice(payload);
   if(mix.mask==0)return false;
   synchronized(LOCK){
    Playback active=playback;
    if(active.paused){
     LoomNightSoundsService service=owner;
     if(service==null||SystemClock.elapsedRealtime()>=active.pauseUntil()){
      if(service!=null)service.main.post(service.pausedExpiry);
      return false;
     }
     playback=active.withMix(mix,active.deadline);
     service.main.post(()->service.resumePlayback(active.token));
     return true;
    }
    if(active.active())return false;
    long token=++nextToken;
    playback=new Playback(token,mix,LoomNightMix.deadline(mix,SystemClock.elapsedRealtime()),true,false,false,0,"");
    try{context.startForegroundService(new Intent(context,LoomNightSoundsService.class).setAction(PLAY).putExtra(TOKEN,token));}
    catch(RuntimeException unavailable){playback=playback.stopped("Couldn’t start background audio. Try again from Night Sounds.");return false;}
    return true;
   }
  }catch(JSONException|IllegalArgumentException invalid){return false;}
 }
 static boolean update(String payload,boolean resetTimer){
  try{
   LoomNightMix.Choice mix=choice(payload);
   synchronized(LOCK){
    Playback p=playback;
    if(!p.active())return false;
    long deadline=resetTimer?LoomNightMix.deadline(mix,SystemClock.elapsedRealtime()):p.deadline;
    Playback next=p.withMix(mix,deadline);
    playback=mix.mask==0?next.stopped(""):next;
    LOCK.notifyAll();
    LoomNightSoundsService service=owner;
    if(resetTimer&&next.paused&&service!=null)service.main.post(service.pausedExpiry);
    return true;
   }
  }catch(JSONException|IllegalArgumentException invalid){return false;}
 }
 static boolean pause(){
  synchronized(LOCK){
   final Playback p=playback;
   LoomNightSoundsService service=owner;
   if(!p.playing||service==null)return false;
   playback=p.asPaused(SystemClock.elapsedRealtime());LOCK.notifyAll();
   service.main.post(()->service.applyPause(p.token));
   return true;
  }
 }
 static void stop(){
  synchronized(LOCK){playback=playback.stopped("");LOCK.notifyAll();}
 }
 static String state(){
  Playback p=playback;
  try{
   Meter sampled=meter;
   JSONObject out=new JSONObject().put("playing",p.playing).put("starting",p.starting).put("paused",p.paused).put("error",p.error)
    .put("remainingMs",p.deadline==0?0:Math.max(0,p.deadline-SystemClock.elapsedRealtime()))
    .put("meter",p.playing&&sampled.token==p.token?sampled.amount:0);
   if(p.playing&&sampled.token==p.token&&sampled.layers!=null){
    JSONObject timelines=new JSONObject();
    for(int i=0;i<sampled.layers.length;i++)if(sampled.layers[i]>=0&&(p.choice.mask&(1<<i))!=0&&p.choice.levels[i]>0)
     timelines.put(LoomNightMix.IDS[i],sampled.layers[i]);
    out.put("positionMs",sampled.positionMs).put("layersMs",timelines)
     .put("sampleAgeMs",Math.max(0,SystemClock.elapsedRealtime()-sampled.stamp));
   }
   if(p.choice!=null){
    JSONObject levels=new JSONObject();JSONArray selected=new JSONArray();
    for(int i=0;i<LoomNightMix.IDS.length;i++){
     String id=LoomNightMix.IDS[i];levels.put(id,p.choice.levels[i]);
     if((p.choice.mask&(1<<i))!=0)selected.put(id);
    }
    out.put("selected",selected).put("levels",levels).put("minutes",p.choice.minutes);
   }
   return out.toString();
  }catch(JSONException invalid){return "{}";}
 }

 @Override public void onCreate(){super.onCreate();owner=this;}
 @Override public IBinder onBind(Intent intent){return null;}
 @Override public int onStartCommand(Intent intent,int flags,int id){
  startId=id;
  if(intent==null){stopSelf(id);return START_NOT_STICKY;}
  long token=intent.getLongExtra(TOKEN,0L);
  if(STOP.equals(intent.getAction())){
   if(token!=0&&token==workerToken)finish(token,"");
   else if(!playback.active())stopSelf(id);
   return START_NOT_STICKY;
  }
  if("pause".equals(intent.getAction())||"resume".equals(intent.getAction())){
   if(token!=0&&token==workerToken){
    if("pause".equals(intent.getAction()))pause();else resumePlayback(token);
   }else if(!playback.active())stopSelf(id);
   return START_NOT_STICKY;
  }
  Playback p=playback;
  if(!PLAY.equals(intent.getAction())){if(!p.active())stopSelf(id);return START_NOT_STICKY;}
  if(!p.active()){
   // Even a start cancelled while queued must acknowledge startForegroundService.
   try{enterForeground(p.token);}catch(RuntimeException ignored){}
   releaseResources();stopSelf(id);return START_NOT_STICKY;
  }
  if(token!=p.token||token==workerToken)return START_NOT_STICKY;
  releaseResources();workerToken=token;
  try{
   session=new MediaSession(this,"Loom Night Sounds");
   session.setSessionActivity(openContent());
   session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,"Night Sounds")
    .putString(MediaMetadata.METADATA_KEY_ARTIST,"Loom").build());
   session.setCallback(new MediaSession.Callback(){
    @Override public void onPlay(){resumePlayback(token);}
    @Override public void onPause(){if(workerToken==token)pause();}
    @Override public void onStop(){finish(token,"");}
   },main);
   enterForeground(token);
   setSessionPhase(PlaybackState.STATE_BUFFERING);
   if(!acquireFocus(token)){finish(token,"Audio is busy. Try again when it’s available.");return START_NOT_STICKY;}
   IntentFilter filter=new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
   if(Build.VERSION.SDK_INT>=33)registerReceiver(becomingNoisy,filter,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(becomingNoisy,filter);
   noisyRegistered=true;
   acquireWake();
   Thread mixerThread=new Thread(()->renderAudio(token),"LoomNightSounds");
   mixerThread.start();
  }catch(RuntimeException ex){finish(token,"Couldn’t start background audio. Try again.");}
  return START_NOT_STICKY;
 }

 private boolean acquireFocus(long token){
  final long generation=++focusGeneration;
  audio=(AudioManager)getSystemService(AUDIO_SERVICE);
  focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(AUDIO)
   .setWillPauseWhenDucked(true).setOnAudioFocusChangeListener(change->{
    if(generation==focusGeneration&&!playback.paused&&(change==AudioManager.AUDIOFOCUS_LOSS||change==AudioManager.AUDIOFOCUS_LOSS_TRANSIENT||
      change==AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK))finish(token,"Another app needed audio. Play again when you’re ready.");
   },main).build();
  return audio!=null&&audio.requestAudioFocus(focus)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
 }
 private void acquireWake(){
  if(wake!=null)return;
  PowerManager power=(PowerManager)getSystemService(POWER_SERVICE);
  if(power!=null){wake=power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"Loom:NightSounds");wake.setReferenceCounted(false);wake.acquire();}
 }
 private void releaseFocusAndWake(){
  focusGeneration++;
  if(audio!=null&&focus!=null)audio.abandonAudioFocusRequest(focus);
  audio=null;focus=null;
  if(wake!=null){if(wake.isHeld())wake.release();wake=null;}
 }
 private void applyPause(long token){
  Playback p=playback;
  if(workerToken!=token||p.token!=token||!p.paused)return;
  releaseFocusAndWake();setSessionPhase(PlaybackState.STATE_PAUSED);checkPausedExpiry();
 }
 private void checkPausedExpiry(){
  main.removeCallbacks(pausedExpiry);
  Playback p=playback;
  if(workerToken==0||p.token!=workerToken||!p.paused)return;
  long remaining=p.pauseUntil()-SystemClock.elapsedRealtime();
  if(remaining<=0)finish(p.token,"");
  else main.postDelayed(pausedExpiry,remaining);
 }
 private void resumePlayback(long token){
  Playback p=playback;
  if(workerToken!=token||p.token!=token||!p.paused)return;
  if(SystemClock.elapsedRealtime()>=p.pauseUntil()){finish(token,"");return;}
  try{
   releaseFocusAndWake();
   if(!acquireFocus(token)){finish(token,"Audio is busy. Try again when it’s available.");return;}
   acquireWake();
   synchronized(LOCK){
    p=playback;
    if(p.token!=token||!p.paused)return;
    playback=p.asPlaying();LOCK.notifyAll();
   }
   main.removeCallbacks(pausedExpiry);setSessionPhase(PlaybackState.STATE_PLAYING);
  }catch(RuntimeException failed){finish(token,"Couldn’t resume audio. Try again.");}
 }
 private void setSessionPhase(int phase){
  if(session==null)return;
  long position=meter.token==workerToken?meter.positionMs:PlaybackState.PLAYBACK_POSITION_UNKNOWN;
  long action=phase==PlaybackState.STATE_PAUSED?PlaybackState.ACTION_PLAY:PlaybackState.ACTION_PAUSE;
  session.setPlaybackState(new PlaybackState.Builder()
   .setActions(action|PlaybackState.ACTION_PLAY_PAUSE|PlaybackState.ACTION_STOP)
   .setState(phase,position,phase==PlaybackState.STATE_PLAYING?1f:0f)
   .build());
  session.setActive(true);
  if(foreground&&phase!=PlaybackState.STATE_BUFFERING){
   NotificationManager manager=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
   if(manager!=null)manager.notify(NOTIFICATION,makeNotification(workerToken,phase==PlaybackState.STATE_PAUSED));
  }
 }
 private PendingIntent openContent(){
  Intent open=new Intent(this,Main.class).setAction(OPEN_PLAYER).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
  return PendingIntent.getActivity(this,NOTIFICATION,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 private void enterForeground(long token){
  NotificationManager manager=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
  if(manager==null)throw new IllegalStateException("No notification manager");
  NotificationChannel channel=new NotificationChannel(CHANNEL,"Night Sounds playback",NotificationManager.IMPORTANCE_LOW);
  channel.setDescription("Controls for your active offline sound mix.");
  channel.setShowBadge(false);manager.createNotificationChannel(channel);
  Notification notification=makeNotification(token,false);
  if(Build.VERSION.SDK_INT>=29)startForeground(NOTIFICATION,notification,ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
  else startForeground(NOTIFICATION,notification);
  foreground=true;
 }
 private Notification makeNotification(long token,boolean paused){
  PendingIntent stop=controlIntent(STOP,token,NOTIFICATION);
  PendingIntent toggle=controlIntent(paused?"resume":"pause",token,NOTIFICATION+1);
  Notification.Builder notification=new Notification.Builder(this,CHANNEL).setContentTitle("Night Sounds")
   .setContentText(paused?"Loom sound mix paused":"Loom sound mix").setSmallIcon(android.R.drawable.ic_media_play).setContentIntent(openContent())
   .setVisibility(Notification.VISIBILITY_PUBLIC).setOnlyAlertOnce(true).setOngoing(true).setShowWhen(false)
   .setCategory(Notification.CATEGORY_TRANSPORT)
   .addAction(new Notification.Action.Builder(Icon.createWithResource(this,paused?android.R.drawable.ic_media_play:android.R.drawable.ic_media_pause),paused?"Play":"Pause",toggle).build())
   .addAction(new Notification.Action.Builder(Icon.createWithResource(this,android.R.drawable.ic_menu_close_clear_cancel),"Stop",stop).build());
  if(session!=null)notification.setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1));
  if(Build.VERSION.SDK_INT>=31)notification.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
  return notification.build();
 }
 private PendingIntent controlIntent(String action,long token,int request){
  return PendingIntent.getService(this,request,new Intent(this,LoomNightSoundsService.class)
   .setAction(action).putExtra(TOKEN,token),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 private short[] readTrack(String id) throws IOException{
  try(InputStream in=getAssets().open("night-sounds/"+id+".pcm");ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
   byte[] chunk=new byte[8192];int n;
   while((n=in.read(chunk))>=0){
    if(bytes.size()+n>2*LoomNightMix.MAX_CLIP_FRAMES)throw new IOException("Audio asset too long");
    bytes.write(chunk,0,n);
   }
   byte[] pcm=bytes.toByteArray();
   if(pcm.length==0||(pcm.length&1)!=0)throw new IOException("Invalid audio asset");
   short[] out=new short[pcm.length/2];
   for(int i=0;i<out.length;i++)out[i]=(short)((pcm[2*i]&255)|(pcm[2*i+1]<<8));
   return out;
  }
 }

 private static boolean active(long token){
  Playback p=playback;return token==p.token&&p.active();
 }
 private void renderAudio(long token){
  String error="";
  AudioTrack output=null;
  try{
   // Decode once per mix before playback so a new layer cannot stall the audio thread.
   short[][] clips=new short[LoomNightMix.IDS.length][];
   for(int i=0;i<clips.length;i++){if(!active(token))return;clips[i]=readTrack(LoomNightMix.IDS[i]);}
   if(!active(token))return;
   LoomNightMix engine=new LoomNightMix(clips);
   int size=AudioTrack.getMinBufferSize(LoomNightMix.RATE,AudioFormat.CHANNEL_OUT_STEREO,AudioFormat.ENCODING_PCM_16BIT);
   if(size<=0)throw new IllegalStateException("PCM output unavailable");
   output=new AudioTrack.Builder().setAudioAttributes(AUDIO).setAudioFormat(new AudioFormat.Builder()
    .setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(LoomNightMix.RATE).setChannelMask(AudioFormat.CHANNEL_OUT_STEREO).build())
    .setTransferMode(AudioTrack.MODE_STREAM).setBufferSizeInBytes(Math.max(size,STREAM_BUFFER_BYTES)).build();
   android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_AUDIO);
   if(!active(token))return;
   output.play();
   synchronized(LOCK){
    Playback p=playback;
    if(token==p.token&&p.starting)playback=p.asPlaying();
   }
   main.post(()->{if(workerToken==token&&playback.playing)setSessionPhase(PlaybackState.STATE_PLAYING);});
   short[] frames=new short[2*LoomNightMix.FRAMES];
   float smoothed=0;long meterAt=0,framesWritten=0,priorHead=0,headWrap=0;
   while(waitIfPaused(token,output)){
    Playback p=playback;
    if(p.token!=token||!p.active())break;
    long now=SystemClock.elapsedRealtime();
    if(p.deadline!=0&&now>=p.deadline)break;
    float peak=engine.fill(frames,p.choice,p.deadline,now);
    smoothed+=(peak-smoothed)*.13f;
    int offset=0;
    while(offset<frames.length&&waitIfPaused(token,output)){
     int sent=output.write(frames,offset,frames.length-offset,AudioTrack.WRITE_NON_BLOCKING);
     if(sent<0)throw new IllegalStateException("Audio device stopped");
     if(sent==0)Thread.sleep(STREAM_RETRY_MS);
     offset+=sent;
    }
    framesWritten+=offset/2;
    if(offset==frames.length&&now-meterAt>=110){
     long raw=Integer.toUnsignedLong(output.getPlaybackHeadPosition());
     if(raw<priorHead&&priorHead-raw>0x80000000L)headWrap+=0x100000000L;
     priorHead=raw;
     long heard=Math.min(framesWritten,headWrap+raw);
     meterAt=SystemClock.elapsedRealtime();
     meter=new Meter(token,smoothed,meterAt,heard*1000/LoomNightMix.RATE,
      engine.audiblePositions(p.choice,framesWritten-heard));
    }
   }
  }catch(InterruptedException cancelled){Thread.currentThread().interrupt();}
  catch(IOException|RuntimeException failed){error="Couldn’t play this mix. Try again.";}
  finally{
   if(output!=null){try{output.pause();output.flush();}catch(IllegalStateException ignored){}output.release();}
   final String result=error;main.post(()->finish(token,result));
  }
 }
 private boolean waitIfPaused(long token,AudioTrack output)throws InterruptedException{
  if(!active(token))return false;
  if(!playback.paused)return true;
  // Keep this AudioTrack and its queued frames; resuming does not restart the loops.
  synchronized(LOCK){
   while(active(token)&&playback.paused){
    if(output.getPlayState()==AudioTrack.PLAYSTATE_PLAYING)output.pause();
    long remaining=playback.pauseUntil()-SystemClock.elapsedRealtime();
    if(remaining<=0)return false;
    LOCK.wait(Math.min(remaining,1000));
   }
   if(!active(token))return false;
   if(output.getPlayState()==AudioTrack.PLAYSTATE_PAUSED)output.play();
   return true;
  }
 }
 private void finish(long token,String error){
  if(token==0||token!=workerToken)return;
  synchronized(LOCK){
   Playback p=playback;
   if(p.token!=token)return; // Newer user-started mix owns the service.
   if(p.active()){playback=p.stopped(error);LOCK.notifyAll();}
  }
  releaseResources();stopSelf(startId);
 }
 private void releaseResources(){
  workerToken=0;
  if(noisyRegistered){unregisterReceiver(becomingNoisy);noisyRegistered=false;}
  main.removeCallbacks(pausedExpiry);
  releaseFocusAndWake();
  if(session!=null){session.setActive(false);session.release();session=null;}
  if(foreground){stopForeground(STOP_FOREGROUND_REMOVE);foreground=false;}
 }
 @Override public void onDestroy(){
  synchronized(LOCK){if(workerToken!=0&&workerToken==playback.token){playback=playback.stopped("");LOCK.notifyAll();}}
  if(owner==this)owner=null;
  releaseResources();super.onDestroy();
 }
}
