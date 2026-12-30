package com.chaosstudio.loom;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONObject;
import org.json.JSONTokener;

public final class Main extends Activity {
 private WebView web;
 private Runnable closeFirebaseBackup;
 private LoomGoogleCalendarHost googleCalendar;
 private FrameLayout root;
 private View loadFailure;
 private static final int REMINDER_PERMISSION_REQUEST=42;
 private static final String REMINDER_PERMISSION_ASKED="reminderNotificationPrompted";
 private WebView reminderPermissionOwner;
 private View bootCover;
 private boolean booting,inlineBoot;
 private volatile String inlinePayload;
 private volatile WebView inlineOwner;
 private int bootGeneration;
 private String directFailureCode;
 private String installedVersion="";
 private LoomUpdates updates;
 private final AtomicBoolean previewPending=new AtomicBoolean(),partnerPending=new AtomicBoolean();
 private String pendingExport;
 private LoomFoodScan pendingFoodScan;
 private WebView pendingFoodScanOwner;
 private Object nativeBackCallback;
 private boolean backInFlight;
 private final AtomicReference<byte[]> pendingReplay=new AtomicReference<>();
 private static final int INVITE_SAVE_REQUEST=12;
 private final AtomicReference<byte[]> pendingInvite=new AtomicReference<>();
 private volatile boolean nightUiResumed;
 private boolean nightImmersive;
 private void showNightPlayer(boolean active){
  nightImmersive=active;
  if(Build.VERSION.SDK_INT>=30){
   WindowInsetsController controller=getWindow().getInsetsController();
   if(controller==null)return;
   controller.setSystemBarsBehavior(active?WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE:WindowInsetsController.BEHAVIOR_DEFAULT);
   if(active)controller.hide(WindowInsets.Type.systemBars());else controller.show(WindowInsets.Type.systemBars());
  }else{
   View decor=getWindow().getDecorView();
   int mask=View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
   int flags=decor.getSystemUiVisibility();
   decor.setSystemUiVisibility(active?flags|mask:flags&~mask);
  }
 }
 private final AtomicBoolean nightRouteRequest=new AtomicBoolean();
 private boolean dailyInsightRouteRequest;
 private int logReminderRouteMask;
 private volatile WebView homeWidgetTrustedView;
 private long homeWidgetTap,homeWidgetPending,homeWidgetInFlight;
 private static final int PARTNER_MEMORY_CAMERA_PERMISSION=43;
 private final AtomicReference<String> partnerMemoryRouteRequest=new AtomicReference<>();
 private static final int PARTNER_MEMORY_PICK_REQUEST=17;
 private LoomFoodScan pendingMemoryPick;
 private WebView pendingMemoryPickOwner;
 private volatile long partnerMemoryCameraUntil;
 private volatile WebView partnerMemoryCameraOwner;
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  LoomFoodScan.prune(this);
  rememberNightSoundsIntent(getIntent());
  rememberDailyInsightIntent(getIntent());
  rememberPartnerMemoryIntent(getIntent());
  rememberHomeWidgetIntent(getIntent());
  setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
  setScreenshotProtection(!allowScreenshots());
  if(Build.VERSION.SDK_INT>=33)setRecentsScreenshotEnabled(false);
  try{
   String declared=getPackageManager().getPackageInfo(getPackageName(),0).versionName;
   if(declared!=null)installedVersion=declared;
  }catch(PackageManager.NameNotFoundException ignored){}
  updates=new LoomUpdates(this,installedVersion);
  root=new FrameLayout(this);
  if(Build.VERSION.SDK_INT>=30){
   getWindow().setDecorFitsSystemWindows(false);
   root.setOnApplyWindowInsetsListener((v,insets)->{
    int bars=WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout();
    int keyboard=WindowInsets.Type.ime();
    android.graphics.Insets safe=insets.getInsets(bars),ime=insets.getInsets(keyboard);
    v.setPadding(safe.left,safe.top,safe.right,Math.max(safe.bottom,ime.bottom));
    // The native bounds already account for these insets. Forward each update,
    // but do not let WebView add a second safe area or keyboard gap.
    return new WindowInsets.Builder(insets)
      .setInsets(bars|keyboard,android.graphics.Insets.NONE)
      .setInsetsIgnoringVisibility(bars,android.graphics.Insets.NONE)
      .setDisplayCutout(null).build();
   });
  }
  setContentView(root);
  openPackagedHome();
  if(Build.VERSION.SDK_INT>=33)BackApi33.register(this);
 }
 private void configureWebView(){
  web=new WebView(this);
  root.addView(web,new FrameLayout.LayoutParams(-1,-1));
  applyDarkChrome(getPreferences(MODE_PRIVATE).getBoolean("darkChrome",systemDarkMode()),false);
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setGeolocationEnabled(false);
  s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);
  // The network request job must reach shouldInterceptRequest. Starting it with the global
  // block flag can fail before WebView gives us the chance to return a packaged response.
  // Every request below instead receives an asset or a local denial (never null/network).
  s.setBlockNetworkLoads(false);s.setCacheMode(WebSettings.LOAD_NO_CACHE);
  s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  CookieManager.getInstance().setAcceptCookie(false);
  ServiceWorkerController workers=ServiceWorkerController.getInstance();
  ServiceWorkerWebSettings workerSettings=workers.getServiceWorkerWebSettings();
  workerSettings.setBlockNetworkLoads(true);
  workerSettings.setAllowFileAccess(false);workerSettings.setAllowContentAccess(false);
  workers.setServiceWorkerClient(new ServiceWorkerClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest request){return offlineResponse(request);}
  });
  web.addJavascriptInterface(new Bridge(web),"LoomAndroid");
  // The optional Firebase build registers its own origin-scoped WebMessageListener.
  // The dependency-free Android build has no cloud backup bridge.
  try {
   closeFirebaseBackup=(Runnable)Class.forName("com.chaosstudio.loom.LoomFirebaseBackup")
    .getMethod("attach", Activity.class, WebView.class).invoke(null,this,web);
  } catch (ReflectiveOperationException | LinkageError ignored) {}
  final WebView expectedCameraView=web;
  web.setWebChromeClient(new WebChromeClient(){
   @Override public void onPermissionRequest(PermissionRequest request){
    runOnUiThread(()->{
     final Uri origin=request.getOrigin();
     long now=android.os.SystemClock.elapsedRealtime();
     boolean ready=expectedCameraView==web&&nightUiResumed&&!booting
      &&checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED;
     if(!LoomMemoryCameraPolicy.allow(ready,expectedCameraView==web?web.getUrl():null,
         origin==null?null:origin.toString(),request.getResources(),now,partnerMemoryCameraUntil)){
      request.deny();return;
     }
     partnerMemoryCameraUntil=0; // A trusted camera button must arm each WebView grant.
     request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
    });
   }
  });
  try {
   googleCalendar=(LoomGoogleCalendarHost)Class.forName("com.chaosstudio.loom.LoomGoogleCalendarNative")
    .getMethod("attach",Activity.class,WebView.class).invoke(null,this,web);
  } catch(ReflectiveOperationException|LinkageError ignored){}
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest request){
    if(ownInlineRequest(v,request))return null;  // Only native's byte-for-byte internal bootstrap.
    return offlineResponse(request);
   }
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){
    if(v!=web)return true;
    if(ownInlineRequest(v,request))return false;
    Uri u=request.getUrl();
    if(LoomWebAssets.isLocal(u.toString()))return request.isForMainFrame()&&!LoomWebAssets.isHome(u.toString());
    if(request.isForMainFrame()&&request.hasGesture()&&"https".equals(u.getScheme()))
     openInBrowser(u);
    return true;
   }
   @Override public void onReceivedError(WebView v,WebResourceRequest request,WebResourceError error){
    if(request.isForMainFrame())bootFailed(v,"B-W"+error.getErrorCode());
   }
   @Override public void onReceivedHttpError(WebView v,WebResourceRequest request,WebResourceResponse response){
    if(request.isForMainFrame())bootFailed(v,"B-H"+response.getStatusCode());
   }
   @Override public void onReceivedError(WebView v,int code,String description,String failingUrl){
    bootFailed(v,"B-W"+code);
   }
   @Override public void onReceivedSslError(WebView v,SslErrorHandler handler,SslError error){
    handler.cancel(); // Never bypass the provider's TLS checks.
    if(LoomWebAssets.isHome(error.getUrl()))bootFailed(v,"B-T"+error.getPrimaryError());
   }
   @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail detail){
    if(v==web){
     disposeWebView();
     showStartupFailure("Android WebView stopped (B-RENDER). Tap Retry without clearing your journal.");
    }
    return true;
   }
  });
 }
 private void openPackagedHome(){
  if(isDestroyed())return;
  // Respect an explicit opt-out before showing web content again.
  setScreenshotProtection(!allowScreenshots());
  if(loadFailure!=null){root.removeView(loadFailure);loadFailure=null;}
  if(!checkPackagedEntry("web/index.html","L01")||!checkPackagedEntry("web/main.js","L02"))return;
  directFailureCode=null;
  startLocalBoot(false);
 }
 private boolean ownInlineRequest(WebView requester,WebResourceRequest request){
  return requester==inlineOwner&&LoomBoot.isInlineRequest(request.getUrl().toString(),request.getMethod(),
    request.isForMainFrame(),request.hasGesture(),request.isRedirect(),inlinePayload);
 }
 private void removeBootCover(){
  if(bootCover!=null){root.removeView(bootCover);bootCover=null;}
 }
 private void startLocalBoot(boolean useInline){
  if(isDestroyed())return;
  final int attempt=++bootGeneration;
  booting=true;inlineBoot=useInline;inlineOwner=null;inlinePayload=null;
  disposeWebView();
  removeBootCover();
  try{
   configureWebView();
   final WebView opening=web;
   boolean dark=getPreferences(MODE_PRIVATE).getBoolean("darkChrome",systemDarkMode());
   View loading=new LoomBootStitch(this,dark);
   bootCover=loading;
   root.addView(loading,new FrameLayout.LayoutParams(-1,-1));
   if(useInline){
    String packaged=readPackagedHome();
    inlinePayload=LoomBoot.payload(packaged);
    inlineOwner=opening;
    // Android assigns the existing HTTPS security origin and history URL.
    // No DNS request is needed for the fallback's opening document.
    opening.loadDataWithBaseURL(LoomWebAssets.START,packaged,"text/html",null,LoomWebAssets.START);
   }else opening.loadUrl(LoomWebAssets.START);
   root.postDelayed(()->checkBootReady(opening,attempt),240);
   root.postDelayed(()->{
    if(bootIsCurrent(opening,attempt))bootFailed(opening,"B-TIME");
   },12000);
  }catch(IOException e){
   showStartupFailure("Loom could not read its offline startup screen (B-PACKAGE). Tap Retry without clearing your journal.");
  }catch(RuntimeException e){
   disposeWebView();
   showStartupFailure("Android WebView could not start (B-INIT). Update Android System WebView, then retry without clearing your journal.");
  }
 }
 private String readPackagedHome()throws IOException{
  try(InputStream in=getAssets().open("web/index.html")){
   ByteArrayOutputStream bytes=new ByteArrayOutputStream();
   byte[] buffer=new byte[4096];
   for(int n;(n=in.read(buffer))!=-1;){
    if(bytes.size()+n>256*1024)throw new IOException("Offline startup document too large");
    bytes.write(buffer,0,n);
   }
   if(bytes.size()==0)throw new IOException("Offline startup document is empty");
   return new String(bytes.toByteArray(),StandardCharsets.UTF_8);
  }
 }
 private boolean bootIsCurrent(WebView opening,int attempt){
  return !isDestroyed()&&booting&&web==opening&&bootGeneration==attempt;
 }
 private void checkBootReady(WebView opening,int attempt){
  if(!bootIsCurrent(opening,attempt))return;
  try{
   opening.evaluateJavascript(LoomBoot.READY,result->{
    if(!bootIsCurrent(opening,attempt))return;
    if("true".equals(result)){
     booting=false;inlineOwner=null;inlinePayload=null;
     homeWidgetTrustedView=opening;
     opening.evaluateJavascript("if(typeof window.loomHomeWidgetTrusted==='function')window.loomHomeWidgetTrusted()",null);
     removeBootCover();
     applyScreenshotPreference();
     offerNightSoundsRoute();
     offerDailyInsightRoute();
     offerLogReminderRoute();
     offerPartnerMemoryRoute();
     offerHomeWidgetRoute();
    }else root.postDelayed(()->checkBootReady(opening,attempt),300);
   });
  }catch(RuntimeException e){bootFailed(opening,"B-CHECK");}
 }
 private void bootFailed(WebView failed,String code){
  final int attempt=bootGeneration;
  root.post(()->{
   if(isDestroyed()||web!=failed||loadFailure!=null||bootGeneration!=attempt)return;
   if(booting&&!inlineBoot){
    directFailureCode=code;
    startLocalBoot(true);
   }else{
    String diagnostic=directFailureCode==null?code:directFailureCode+"/"+code;
    showStartupFailure("Loom could not open its offline screen ("+diagnostic+"). Tap Retry without clearing your journal.");
   }
  });
 }
 private boolean checkPackagedEntry(String file,String code){
  String source;
  try(InputStream entry=getAssets().open(file)){
   if(entry.read()!=-1)return true;
   source="A0";
  }catch(FileNotFoundException missing){source="A1";}
  catch(IOException unavailable){source="A2";}
  catch(SecurityException|IllegalStateException denied){source="A3";}
  showStartupFailure("Loom could not read its offline app files ("+code+" "+source+"). Tap Retry. Do not uninstall or clear your journal.");
  return false;
 }
 private WebResourceResponse offlineResponse(WebResourceRequest request){
  java.net.URL map=LoomInviteMapTransport.remoteUrl(request.getUrl().toString(),request.getMethod(),request.isForMainFrame());
  if(map!=null){
   LoomInviteMapTransport.Result reply=LoomInviteMapTransport.fetch(map);
   String reason=reply.status==200?"OK":reply.status==400?"Bad Request":reply.status==429?"Too Many Requests":"Service Unavailable";
   Map<String,String> headers=new HashMap<>();headers.put("X-Content-Type-Options","nosniff");headers.put("Cache-Control","no-store");
   return new WebResourceResponse("application/json","UTF-8",reply.status,reason,headers,new ByteArrayInputStream(reply.body));
  }
  java.net.URL food=LoomFoodSearchTransport.remoteUrl(request.getUrl().toString(),request.getMethod(),request.isForMainFrame());
  if(food!=null){
   LoomFoodSearchTransport.Result reply=LoomFoodSearchTransport.fetch(food);
   String reason=reply.status==200?"OK":reply.status==400?"Bad Request":reply.status==429?"Too Many Requests":"Service Unavailable";
   Map<String,String> headers=new HashMap<>();
   headers.put("X-Content-Type-Options","nosniff");headers.put("Cache-Control","no-store");
   return new WebResourceResponse("application/json","UTF-8",reply.status,reason,headers,new java.io.ByteArrayInputStream(reply.body));
  }
  String file=LoomWebAssets.packagedPath(request.getUrl().toString(),request.getMethod(),request.isForMainFrame());
  if(file==null)return deny(403,"Forbidden");
  String type=LoomWebAssets.mediaType(file);
  Map<String,String> headers=new HashMap<>();
  headers.put("X-Content-Type-Options","nosniff");headers.put("Cache-Control","no-store");
  try{return new WebResourceResponse(type,LoomWebAssets.charset(type),200,"OK",headers,getAssets().open(file));}
  catch(IOException e){return deny(404,"Not Found");}
 }
 private void showStartupFailure(String explanation){
  if(isDestroyed())return;
  booting=false;inlineOwner=null;inlinePayload=null;bootGeneration++;
  homeWidgetTrustedView=null;homeWidgetInFlight=0;
  removeBootCover();
  if(web!=null)web.setVisibility(View.GONE);
  if(loadFailure!=null)root.removeView(loadFailure);
  boolean dark=getPreferences(MODE_PRIVATE).getBoolean("darkChrome",systemDarkMode());
  int foreground=dark?Color.rgb(245,232,245):Color.rgb(49,36,51);
  root.setBackgroundColor(LoomBootStitch.background(dark));
  LinearLayout message=new LinearLayout(this);
  message.setOrientation(LinearLayout.VERTICAL);message.setGravity(Gravity.CENTER_HORIZONTAL);
  int padding=Math.round(26*getResources().getDisplayMetrics().density);
  message.setPadding(padding,padding,padding,padding);
  TextView title=new TextView(this);title.setText("Loom couldn't open");title.setTextSize(24);
  title.setTextColor(foreground);title.setGravity(Gravity.CENTER);message.addView(title);
  TextView body=new TextView(this);body.setText(explanation);body.setTextSize(16);
  body.setTextColor(foreground);body.setGravity(Gravity.CENTER);body.setPadding(0,padding/2,0,padding/2);message.addView(body);
  Button retry=new Button(this);retry.setText("Retry");retry.setOnClickListener(v->openPackagedHome());message.addView(retry);
  loadFailure=message;
  root.addView(message,new FrameLayout.LayoutParams(-1,-2,Gravity.CENTER));
  // Do not remove protection until the native error has replaced the hidden journal view.
  message.postOnAnimation(()->message.postOnAnimation(()->{
   if(loadFailure==message)applyScreenshotPreference();
  }));
 }
 private boolean allowScreenshots(){
  return getPreferences(MODE_PRIVATE).getBoolean("allowScreenshots",true);
 }
 private void applyScreenshotPreference(){
  if(isDestroyed())return;
  setScreenshotProtection(loadFailure==null&&!allowScreenshots());
 }
 private void setScreenshotProtection(boolean block){
  if(block)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
 }
 private void openInBrowser(Uri uri){
  try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}
  catch(ActivityNotFoundException e){notice("No browser available.");}
 }
 private void disposeWebView(){
  homeWidgetTrustedView=null;homeWidgetInFlight=0;
  if(googleCalendar!=null){googleCalendar.close();googleCalendar=null;}
  partnerMemoryCameraUntil=0;partnerMemoryCameraOwner=null;
  if(pendingMemoryPick!=null){pendingMemoryPick.close(this);pendingMemoryPick=null;pendingMemoryPickOwner=null;}
  if(pendingFoodScan!=null){pendingFoodScan.close(this);pendingFoodScan=null;pendingFoodScanOwner=null;}
  if(closeFirebaseBackup!=null){closeFirebaseBackup.run();closeFirebaseBackup=null;}
  inlineOwner=null;inlinePayload=null;
  if(web==null)return;
  if(nightImmersive)showNightPlayer(false);
  WebView old=web;web=null;
  root.removeView(old);old.destroy();
 }
 private boolean systemDarkMode(){return (getResources().getConfiguration().uiMode&android.content.res.Configuration.UI_MODE_NIGHT_MASK)==android.content.res.Configuration.UI_MODE_NIGHT_YES;}
 private void applyDarkChrome(boolean dark,boolean remember){
  if(isDestroyed())return;
  if(remember){
   SharedPreferences p=getPreferences(MODE_PRIVATE);
   if(!p.contains("darkChrome")||p.getBoolean("darkChrome",!dark)!=dark)p.edit().putBoolean("darkChrome",dark).apply();
  }
  int bg=LoomBootStitch.background(dark);
  root.setBackgroundColor(bg);
  if(web!=null)web.setBackgroundColor(bg);
  if(Build.VERSION.SDK_INT<35)getWindow().setStatusBarColor(bg);
  // Paint behind the system navigation inset with Loom's theme, not a system scrim.
  // Keep the gesture handle and three-button navigation available to Android.
  if(Build.VERSION.SDK_INT>=29)getWindow().setNavigationBarContrastEnforced(false);
  getWindow().setNavigationBarColor(Build.VERSION.SDK_INT>=30?Color.TRANSPARENT:bg);
  if(Build.VERSION.SDK_INT>=30){
   WindowInsetsController c=getWindow().getInsetsController();
   int bars=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
   if(c!=null)c.setSystemBarsAppearance(dark?0:bars,bars);
  }else{
   int light=View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR|View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
   View decor=getWindow().getDecorView();int flags=decor.getSystemUiVisibility();
   decor.setSystemUiVisibility(dark?(flags&~light):(flags|light));
  }
 }
 private WebResourceResponse deny(int status,String reason){
  return new WebResourceResponse("text/plain","UTF-8",status,reason,
   Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(new byte[0]));
 }
 private void notice(String text){runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_SHORT).show());}
 private boolean canUseReminderPermissionUi(WebView expected){
  return !isDestroyed()&&expected!=null&&expected==web&&!booting&&loadFailure==null&&LoomWebAssets.isHome(expected.getUrl());
 }
 private String reminderPermissionState(){
  if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED&&
    !getPreferences(MODE_PRIVATE).getBoolean(REMINDER_PERMISSION_ASKED,false))return "request";
  return Reminder.notificationBlock(this);
 }
 private void reminderPermissionEvent(WebView expected,boolean result){
  if(!canUseReminderPermissionUi(expected))return;
  expected.evaluateJavascript("window.dispatchEvent(new CustomEvent('loom:reminder-permission',{detail:'"+(result?"result":"resume")+"'}))",null);
 }
 @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] grants){
  super.onRequestPermissionsResult(code,permissions,grants);
  if(code==PARTNER_MEMORY_CAMERA_PERMISSION){
   WebView owner=partnerMemoryCameraOwner;partnerMemoryCameraOwner=null;
   boolean allowed=grants.length==1&&grants[0]==PackageManager.PERMISSION_GRANTED;
   notifyPartnerMemoryCamera(owner,allowed);
   return;
  }
  if(code!=REMINDER_PERMISSION_REQUEST)return;
  WebView expected=reminderPermissionOwner;reminderPermissionOwner=null;
  if(grants.length==0)getPreferences(MODE_PRIVATE).edit().remove(REMINDER_PERMISSION_ASKED).apply();
  reminderPermissionEvent(expected,true);
 }
 private void notifyPartnerMemoryCamera(WebView expected,boolean granted){
  if(expected==null||expected!=web||isDestroyed())return;
  // A system permission sheet may change activity focus. Dispatch once the
  // result is available, with the original live WebView still owning the request.
  expected.postDelayed(()->{
   if(expected!=web||isDestroyed()||booting)return;
   boolean allowed=granted&&checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED;
   if(allowed)partnerMemoryCameraUntil=LoomMemoryCameraPolicy.expires(android.os.SystemClock.elapsedRealtime());
   expected.evaluateJavascript("window.dispatchEvent(new CustomEvent('loom:partner-camera-permission',{detail:{allowed:"+allowed+"}}))",null);
  },120);
 }
 public final class Bridge {
  private final WebView previewView;
  Bridge(WebView previewView){this.previewView=previewView;}
  @JavascriptInterface public boolean setHomeWidgetScene(String dataUrl){
   return nightUiResumed&&previewView==homeWidgetTrustedView&&LoomHomeWidget.setScene(Main.this,dataUrl);
  }
  @JavascriptInterface public boolean loomCompanionWidgetAvailable(){
   return web==previewView&&!booting&&LoomCompanionWidget.canPin(Main.this);
  }
  @JavascriptInterface public boolean pinLoomCompanionWidget(){
   return web==previewView&&!booting&&nightUiResumed&&LoomCompanionWidget.pin(Main.this);
  }
  @JavascriptInterface public boolean partnerMemoryWidgetAvailable(){
   return web==previewView&&!booting&&LoomPartnerMemoryWidget.canPin(Main.this);
  }
  @JavascriptInterface public boolean partnerMemoryWidgetInstalled(){
   return web==previewView&&!booting&&LoomPartnerMemoryWidget.isInstalled(Main.this);
  }
  @JavascriptInterface public boolean pinPartnerMemoryWidget(String style){
   return web==previewView&&!booting&&nightUiResumed&&LoomPartnerMemoryWidget.requestPin(Main.this,style);
  }
  @JavascriptInterface public boolean setPartnerMemoryWidgetPhoto(String jpegBase64){
   return web==previewView&&!booting&&LoomPartnerMemoryWidget.setPhoto(Main.this,jpegBase64);
  }
  @JavascriptInterface public String authorizePartnerMemoryCamera(){
   if(web!=previewView||booting||!nightUiResumed||
      !getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY))return "denied";
   if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED){
    partnerMemoryCameraUntil=LoomMemoryCameraPolicy.expires(android.os.SystemClock.elapsedRealtime());
    return "ready";
   }
   if(partnerMemoryCameraOwner!=null)return "requesting";
   partnerMemoryCameraOwner=previewView;
   runOnUiThread(()->{
    if(web!=previewView||!nightUiResumed||isFinishing()||isDestroyed()){
     partnerMemoryCameraOwner=null;notifyPartnerMemoryCamera(previewView,false);return;
    }
    try{requestPermissions(new String[]{Manifest.permission.CAMERA},PARTNER_MEMORY_CAMERA_PERMISSION);}
    catch(RuntimeException unavailable){partnerMemoryCameraOwner=null;notifyPartnerMemoryCamera(previewView,false);}
   });
   return "requesting";
  }
  @JavascriptInterface public boolean pickPartnerMemoryPhoto(String id,String source){
   if(id==null||!id.matches("memory-[0-9a-f-]{36}")||(!"photo".equals(source)&&!"camera".equals(source)))return false;
   if(web!=previewView||booting||!nightUiResumed)return false;
   runOnUiThread(()->{
    if(isDestroyed()||web!=previewView||!LoomWebAssets.isHome(previewView.getUrl()))return;
    if(pendingMemoryPick!=null||pendingFoodScan!=null){memoryPickReply(previewView,id,null,true);return;}
    LoomFoodScan job=new LoomFoodScan(id);
    pendingMemoryPick=job;pendingMemoryPickOwner=previewView;
    try{startActivityForResult(job.open(Main.this,"camera".equals(source)),PARTNER_MEMORY_PICK_REQUEST);}
    catch(IOException|RuntimeException e){pendingMemoryPick=null;pendingMemoryPickOwner=null;job.close(Main.this);memoryPickReply(previewView,id,null,true);}
   });
   return true;
  }
  @JavascriptInterface public boolean pickFoodScanImage(String id,String source){
   if(id==null||!id.matches("food-[0-9]{1,10}")||(!"photo".equals(source)&&!"camera".equals(source)))return false;
   runOnUiThread(()->{
    if(isDestroyed()||web!=previewView||!LoomWebAssets.isHome(previewView.getUrl()))return;
    if(pendingFoodScan!=null||pendingMemoryPick!=null){foodScanReply(previewView,id,null,"A photo picker is already open.");return;}
    LoomFoodScan job=new LoomFoodScan(id);
    pendingFoodScan=job;pendingFoodScanOwner=previewView;
    try{startActivityForResult(job.open(Main.this,"camera".equals(source)),LoomFoodScan.REQUEST);}
    catch(IOException|RuntimeException e){
     pendingFoodScan=null;pendingFoodScanOwner=null;job.close(Main.this);
     foodScanReply(previewView,id,null,"Could not open that camera or photo picker.");
    }
   });
   return true;
  }
  @JavascriptInterface public boolean requestAiPreview(String id,String ownerCode,String mode,String topic){
   if(!LoomAiPreviewTransport.allowed(ownerCode,mode,topic))return false;
   return startAiRequest(id,ownerCode,mode,topic);
  }
  @JavascriptInterface public boolean requestAiFollowup(String id,String topic){
   if(!LoomAiPreviewTransport.allowedFollowup(topic))return false;
   return startAiRequest(id,null,"reflection",topic);
  }
  @JavascriptInterface public boolean requestAiGuideDraft(String id,String topic){
   if(!LoomAiPreviewTransport.allowedGuideDraft(topic))return false;
   return startAiRequest(id,null,"guide-draft",topic);
  }
  @JavascriptInterface public boolean requestConfiguredAi(String id,String credential,String kind,String mode,String topic){
   if(!LoomAiPreviewTransport.configuredAllowed(credential,kind,mode,topic))return false;
   return startAiRequest(id,credential,mode,topic,kind);
  }
  private boolean startAiRequest(String id,String ownerCode,String mode,String topic){
   return startAiRequest(id,ownerCode,mode,topic,null);
  }
  private boolean startAiRequest(String id,String ownerCode,String mode,String topic,String kind){
   if(!LoomAiPreviewTransport.requestId(id)||!previewPending.compareAndSet(false,true))return false;
   try{
    new Thread(()->{
     LoomAiPreviewTransport.Result r;
     try{
      r=kind!=null?LoomAiPreviewTransport.configured(ownerCode,kind,mode,topic):ownerCode==null?("guide-draft".equals(mode)?LoomAiPreviewTransport.guideDraft(topic):LoomAiPreviewTransport.followup(topic)):LoomAiPreviewTransport.exchange(ownerCode,mode,topic);
      if(r.status!=0){
       JSONTokener parsed=new JSONTokener(r.json);
       if(!(parsed.nextValue() instanceof JSONObject)||parsed.nextClean()!=0)r=LoomAiPreviewTransport.failed();
      }
     }catch(Exception ignored){r=LoomAiPreviewTransport.failed();}
     finally{previewPending.set(false);}
     final LoomAiPreviewTransport.Result result=r;
     runOnUiThread(()->{
      if(isDestroyed()||previewView!=web||loadFailure!=null||!LoomWebAssets.isHome(previewView.getUrl()))return;
      previewView.evaluateJavascript("window.loomAiPreviewResult?.("+quote(id)+","+result.status+","+quote(result.json)+")",null);
     });
    },"Loom AI preview").start();
    return true;
   }catch(RuntimeException ignored){previewPending.set(false);return false;}
  }
  @JavascriptInterface public boolean requestPartnerShare(String id,String action,String slot,String owner,String iv,String ciphertext,boolean resumeOnly){
   if(!LoomAiPreviewTransport.requestId(id)||!LoomPartnerTransport.allowed(action,slot,owner,iv,ciphertext,resumeOnly)||
      !partnerPending.compareAndSet(false,true))return false;
   try{
    new Thread(()->{
     LoomPartnerTransport.Result r;
     try{
      r=LoomPartnerTransport.exchange(action,slot,owner,iv,ciphertext,resumeOnly);
      if(r.status!=0){
       JSONTokener parsed=new JSONTokener(r.json);
       if(!(parsed.nextValue() instanceof JSONObject)||parsed.nextClean()!=0)r=LoomPartnerTransport.failed();
      }
     }catch(Exception ignored){r=LoomPartnerTransport.failed();}
     finally{partnerPending.set(false);}
     final LoomPartnerTransport.Result result=r;
     runOnUiThread(()->{
      if(isDestroyed()||previewView!=web||loadFailure!=null||!LoomWebAssets.isHome(previewView.getUrl()))return;
      previewView.evaluateJavascript("window.loomPartnerShareResult?.("+quote(id)+","+result.status+","+quote(result.json)+")",null);
     });
    },"Loom partner relay").start();
    return true;
   }catch(RuntimeException ignored){partnerPending.set(false);return false;}
  }
  @JavascriptInterface public boolean copyPartnerCode(String code){
   if(!LoomPartnerTransport.shareCode(code))return false;
   runOnUiThread(()->{
    if(isDestroyed()||previewView!=web||loadFailure!=null||!LoomWebAssets.isHome(previewView.getUrl()))return;
    try{
     ClipboardManager clipboard=getSystemService(ClipboardManager.class);
     if(clipboard==null)return;
     ClipData clip=ClipData.newPlainText("Loom partner code",code);
     if(Build.VERSION.SDK_INT>=33){
      android.os.PersistableBundle extras=new android.os.PersistableBundle();
      extras.putBoolean(ClipDescription.EXTRA_IS_SENSITIVE,true);clip.getDescription().setExtras(extras);
     }
     clipboard.setPrimaryClip(clip);
    }catch(RuntimeException ignored){notice("Could not copy the partner code.");}
   });
   return true;
  }
  @JavascriptInterface public boolean startNightSounds(String settings){
   return nightUiResumed&&LoomNightSoundsService.begin(Main.this,settings);
  }
  @JavascriptInterface public boolean updateNightSounds(String settings,boolean restartTimer){
   return nightUiResumed&&LoomNightSoundsService.update(settings,restartTimer);
  }
  @JavascriptInterface public boolean pauseNightSounds(){return LoomNightSoundsService.pause();}
  @JavascriptInterface public void stopNightSounds(){LoomNightSoundsService.stop();}
  @JavascriptInterface public String nightSoundsState(){return LoomNightSoundsService.state();}
  @JavascriptInterface public boolean consumeNightSoundsRoute(){return nightRouteRequest.getAndSet(false);}
  @JavascriptInterface public boolean screenshotsAllowed(){return allowScreenshots();}
  @JavascriptInterface public void setScreenshotsAllowed(boolean allowed){
   runOnUiThread(()->{
    if(isDestroyed()||previewView!=web||loadFailure!=null||!LoomWebAssets.isHome(previewView.getUrl()))return;
    getPreferences(MODE_PRIVATE).edit().putBoolean("allowScreenshots",allowed).apply();
    applyScreenshotPreference();
    previewView.evaluateJavascript("window.dispatchEvent(new Event('loom:screenshot-privacy'))",null);
   });
  }
  @JavascriptInterface public boolean systemDark(){return systemDarkMode();}
  @JavascriptInterface public void setNightPlayerVisible(boolean visible){
   runOnUiThread(()->{if(web==previewView&&!isFinishing()&&!isDestroyed())showNightPlayer(visible);});
  }
  private LoomGlass glass;
  @JavascriptInterface public void glassDock(float x,float y,float width,float height){
   if(Build.VERSION.SDK_INT<33)return;
   runOnUiThread(()->{
    if(web!=previewView||isDestroyed())return;
    if(glass==null)glass=new LoomGlass();
    glass.apply(previewView,x,y,width,height);
   });
  }
  @JavascriptInterface public void setDarkTheme(boolean dark){runOnUiThread(()->applyDarkChrome(dark,true));}
  @JavascriptInterface public boolean updatesSupported(){return updates.supported();}
  @JavascriptInterface public String installedVersion(){return installedVersion;}
  @JavascriptInterface public String availableVersion(){return updates.availableVersion();}
  @JavascriptInterface public long availableUpdateBytes(){return updates.availableSize();}
  @JavascriptInterface public boolean availableIsPreview(){return updates.availableIsPreview();}
  @JavascriptInterface public String updateDownloadState(){return updates.downloadState();}
  @JavascriptInterface public boolean updateAlertsEnabled(){return web==previewView&&updates.alerts.enabled();}
  @JavascriptInterface public boolean setUpdateAlerts(boolean enabled){return web==previewView&&!booting&&updates.supported()&&updates.alerts.setEnabled(enabled);}
  @JavascriptInterface public String updateAlertPermission(){
   if(web!=previewView||booting)return "settings";
   String state=updates.alerts.permission();
   return "settings".equals(state)&&"request".equals(reminderPermissionState())?"request":state;
  }
  @JavascriptInterface public void openUpdateAlertSettings(){
   runOnUiThread(()->{
    if(!canUseReminderPermissionUi(previewView))return;
    boolean channel="channel".equals(updates.alerts.permission());
    Intent settings=new Intent(channel?android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS:android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
     .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName())
     .putExtra(android.provider.Settings.EXTRA_CHANNEL_ID,LoomUpdateAlerts.CHANNEL);
    try{startActivity(settings);}catch(ActivityNotFoundException ignored){}
   });
  }
  @JavascriptInterface public boolean automaticUpdateChecks(){return updates.automatic();}
  @JavascriptInterface public void setAutomaticUpdateChecks(boolean enabled){updates.setAutomatic(enabled);}
  @JavascriptInterface public boolean automaticUpdateDownloads(){return updates.autoDownload();}
  @JavascriptInterface public void setAutomaticUpdateDownloads(boolean enabled){updates.setAutoDownload(enabled);}
  @JavascriptInterface public boolean updatePreviews(){return updates.previews();}
  @JavascriptInterface public boolean setUpdatePreviews(boolean enabled){return updates.setPreviews(enabled);}
  @JavascriptInterface public String checkForUpdates(boolean manual){return updates.check(manual,this::replyToUpdate);}
  @JavascriptInterface public String downloadAvailableUpdate(boolean allowMetered){return updates.download(allowMetered,false,this::replyToUpdate);}
  @JavascriptInterface public String installAvailableUpdate(){return updates.install(this::replyToUpdate);}
  private void replyToUpdate(String status,String version){
   runOnUiThread(()->{
    if(isDestroyed()||previewView!=web||loadFailure!=null||!LoomWebAssets.isHome(previewView.getUrl()))return;
    previewView.evaluateJavascript("window.loomUpdateResult?.("+quote(status)+","+quote(version)+")",null);
   });
  }
  @JavascriptInterface public String setWaterReminder(int interval){
   return web==previewView?LoomWaterReminder.set(Main.this,interval):"unavailable";
  }
  @JavascriptInterface public String syncLogReminders(String role,String time,String day,int repeating,int skip,String dates){
   if(web!=previewView)return "unavailable";
   return LoomLogReminder.sync(Main.this,role,time,day,repeating,skip,dates);
  }
  @JavascriptInterface public String dailyInsightReminderTime(){return web==previewView?LoomDailyInsightReminder.time(Main.this):"";}
  @JavascriptInterface public String dailyInsightReminderPermission(){
   if(web!=previewView)return "settings";
   String block=LoomDailyInsightReminder.block(Main.this);
   return "settings".equals(block)&&"request".equals(reminderPermissionState())?"request":block;
  }
  @JavascriptInterface public String setDailyInsightReminder(String time){
   if(web!=previewView)return "unavailable";
   if("".equals(time))return LoomDailyInsightReminder.disable(Main.this)?"ok":"unavailable";
   return LoomDailyInsightReminder.enable(Main.this,time);
  }
  @JavascriptInterface public void dailyInsightReminderSettings(){
   runOnUiThread(()->{
    if(!canUseReminderPermissionUi(previewView))return;
    boolean channel="channel".equals(LoomDailyInsightReminder.block(Main.this));
    Intent settings=new Intent(channel?android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS:
     android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
     .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName());
    if(channel)settings.putExtra(android.provider.Settings.EXTRA_CHANNEL_ID,LoomDailyInsightReminder.CHANNEL);
    try{startActivity(settings);}catch(RuntimeException ignored){}
   });
  }
  @JavascriptInterface public String permission(){return reminderPermissionState();}
  @JavascriptInterface public void requestReminderPermission(){
   runOnUiThread(()->{
    if(!canUseReminderPermissionUi(previewView)||reminderPermissionOwner!=null)return;
    if(!"request".equals(reminderPermissionState())){reminderPermissionEvent(previewView,true);return;}
    reminderPermissionOwner=previewView;
    getPreferences(MODE_PRIVATE).edit().putBoolean(REMINDER_PERMISSION_ASKED,true).apply();
    try{requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},REMINDER_PERMISSION_REQUEST);}
    catch(RuntimeException unavailable){reminderPermissionOwner=null;reminderPermissionEvent(previewView,true);}
   });
  }
  @JavascriptInterface public String schedule(String time){
   if(time==null||!time.matches("([01][0-9]|2[0-3]):[0-5][0-9]"))return "error";
   if(!Reminder.allowed(Main.this))return "permission";
   Reminder.store(Main.this,time);return "ok";
  }
  @JavascriptInterface public void cancel(){Reminder.cancel(Main.this);}
  @JavascriptInterface public void setDoseDate(String date){if(date!=null&&(date.isEmpty()||date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")))Reminder.doseDate(Main.this,date);}
  @JavascriptInterface public boolean openBatterySettings(){
   if(web!=previewView||booting||!nightUiResumed)return false;
   runOnUiThread(()->{
    if(!nightUiResumed||isFinishing()||!canUseReminderPermissionUi(previewView))return;
    Intent appInfo=new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
     Uri.fromParts("package",getPackageName(),null));
    try{startActivity(appInfo);}
    catch(ActivityNotFoundException|SecurityException unavailable){
     try{startActivity(new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));}
     catch(ActivityNotFoundException|SecurityException missing){notice("Open Android Settings, then Apps > Loom > Battery.");}
    }
   });
   return true;
  }
  @JavascriptInterface public void notificationSettings(){
   runOnUiThread(()->{
    if(!canUseReminderPermissionUi(previewView))return;
    Intent settings=new Intent("channel".equals(reminderPermissionState())?
      android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS:android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
      .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName())
      .putExtra(android.provider.Settings.EXTRA_CHANNEL_ID,Reminder.CHANNEL);
    try{startActivity(settings);}
    catch(ActivityNotFoundException ignored){
     try{startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));}
     catch(ActivityNotFoundException unavailable){notice("Open Android Settings, then find Loom under Apps.");}
    }
   });
  }
  @JavascriptInterface public void pickBackup(){runOnUiThread(()->{Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);try{startActivityForResult(pick,10);}catch(ActivityNotFoundException e){importResult(null,"No file picker is available.");}});}
  @JavascriptInterface public void share(String text){if(text==null||text.isEmpty()||text.length()>1200)return;
   runOnUiThread(()->{Intent i=new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text);startActivity(Intent.createChooser(i,"Share note"));});
  }
  @JavascriptInterface public void openSource(String url){
   if(url==null||url.length()>2048)return;
   Uri u=Uri.parse(url);
   if(!"https".equals(u.getScheme())||u.getHost()==null||LoomWebAssets.isLocal(url))return;
   runOnUiThread(()->openInBrowser(u));
  }
  @JavascriptInterface public String saveReplayVideo(String encoded,String name,String mime){
   if(encoded==null||encoded.length()>8*1024*1024||name==null||
      !name.matches("loom-colou?ring-replay(-[0-9]{1,16})?\\.webm")||!"video/webm".equals(mime))return "error";
   byte[] bytes;
   try{bytes=android.util.Base64.decode(encoded,android.util.Base64.NO_WRAP);}catch(IllegalArgumentException e){return "error";}
   if(bytes.length<20||(bytes[0]&255)!=0x1a||(bytes[1]&255)!=0x45||(bytes[2]&255)!=0xdf||(bytes[3]&255)!=0xa3)return "error";
   if(!pendingReplay.compareAndSet(null,bytes))return "error";
   runOnUiThread(()->{
    if(isDestroyed()){pendingReplay.set(null);return;}
    Intent picker=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/webm").putExtra(Intent.EXTRA_TITLE,name);
    try{startActivityForResult(picker,11);}catch(ActivityNotFoundException|SecurityException e){pendingReplay.set(null);notice("No video save picker available.");}
   });
   return "ok";
  }
  @JavascriptInterface public String saveInvitationFile(String encoded,String name,String mime){
   final boolean gif="image/gif".equals(mime), png="image/png".equals(mime);
   if((!gif&&!png)||encoded==null||encoded.length()>4*1024*1024||name==null||
      !name.matches(gif?"loom-invite-[0-9]{1,16}\\.gif":"loom-invite-[0-9]{1,16}\\.png"))return "error";
   final byte[] bytes;
   try{bytes=android.util.Base64.decode(encoded,android.util.Base64.NO_WRAP);}catch(IllegalArgumentException e){return "error";}
   if(bytes.length<25||bytes.length>3*1024*1024)return "error";
   if(gif&&(bytes[0]!=71||bytes[1]!=73||bytes[2]!=70||bytes[3]!=56||(bytes[4]!=55&&bytes[4]!=57)||bytes[5]!=97))return "error";
   if(png&&((bytes[0]&255)!=137||bytes[1]!=80||bytes[2]!=78||bytes[3]!=71||bytes[4]!=13||bytes[5]!=10||bytes[6]!=26||bytes[7]!=10))return "error";
   if(!pendingInvite.compareAndSet(null,bytes))return "error";
   runOnUiThread(()->{
    if(isDestroyed()||previewView!=web||!LoomWebAssets.isHome(previewView.getUrl())){pendingInvite.set(null);return;}
    Intent picker=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE,name);
    try{startActivityForResult(picker,INVITE_SAVE_REQUEST);}catch(ActivityNotFoundException|SecurityException e){pendingInvite.set(null);notice("No invite save picker available.");}
   });
   return "ok";
  }
  @JavascriptInterface public String saveExport(String raw,String name,String mime){
   if(raw==null||raw.length()>16*1024*1024||name==null||!name.matches("loom-[a-z]+\\.(json|txt)"))return "error";
   runOnUiThread(()->{pendingExport=raw;Intent p=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(name.endsWith(".json")?"application/json":"text/plain").putExtra(Intent.EXTRA_TITLE,name);try{startActivityForResult(p,9);}catch(ActivityNotFoundException e){pendingExport=null;notice("No save picker available.");}});return "ok";
  }
 }
 @Override protected void onActivityResult(int request,int result,Intent intent){
  super.onActivityResult(request,result,intent);
  if(googleCalendar!=null&&googleCalendar.onActivityResult(request,result,intent))return;
  if(request==PARTNER_MEMORY_PICK_REQUEST){
   final LoomFoodScan job=pendingMemoryPick;final WebView owner=pendingMemoryPickOwner;
   pendingMemoryPick=null;pendingMemoryPickOwner=null;if(job==null||owner==null)return;
   if(result!=RESULT_OK){job.close(this);memoryPickReply(owner,job.id,null,false);return;}
   new Thread(()->{
    try{memoryPickReply(owner,job.id,job.image(this,intent,640,155*1024),false);}
    catch(IOException|RuntimeException e){memoryPickReply(owner,job.id,null,true);}
    finally{job.close(this);}
   },"loom-memory-picker").start();
   return;
  }
  if(request==LoomFoodScan.REQUEST){
   final LoomFoodScan job=pendingFoodScan;final WebView owner=pendingFoodScanOwner;
   pendingFoodScan=null;pendingFoodScanOwner=null;if(job==null||owner==null)return;
   if(result!=RESULT_OK){job.close(this);foodScanReply(owner,job.id,null,null);return;}
   new Thread(()->{
    try{foodScanReply(owner,job.id,job.image(this,intent),null);}
    catch(IOException|RuntimeException e){foodScanReply(owner,job.id,null,"Could not read this image. Try a smaller JPG or PNG.");}
    finally{job.close(this);}
   },"loom-food-scan").start();
   return;
  }
  if(request==10){
   if(result!=RESULT_OK||intent==null||intent.getData()==null){importResult(null,null);return;}
   final Uri uri=intent.getData();new Thread(()->{
    final int cap=16*1024*1024;
    try(InputStream in=getContentResolver().openInputStream(uri); ByteArrayOutputStream out=new ByteArrayOutputStream()){
     if(in==null)throw new IOException();byte[] buffer=new byte[8192];int n;
     while((n=in.read(buffer))!=-1){if(out.size()>cap-n){importResult(null,"Choose a Loom backup smaller than 16 MB.");return;}out.write(buffer,0,n);}
     String text=java.nio.charset.StandardCharsets.UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(out.toByteArray())).toString();
     importResult(text,null);
    }catch(IOException|SecurityException e){importResult(null,"Could not read this JSON file.");}
   }).start();return;
  }
  if(request==INVITE_SAVE_REQUEST){
   final byte[] bytes=pendingInvite.getAndSet(null);
   if(bytes!=null&&result==RESULT_OK&&intent!=null&&intent.getData()!=null){
    final Uri uri=intent.getData();new Thread(()->{
     try(OutputStream out=getContentResolver().openOutputStream(uri)){
      if(out==null)throw new IOException();out.write(bytes);
     }catch(IOException|SecurityException e){notice("Invitation could not be saved.");return;}
     notice("Invitation saved. You can share it from Files.");
    },"loom-invite-export").start();
   }
   return;
  }
  if(request==11){
   final byte[] replay=pendingReplay.getAndSet(null);
   if(replay!=null&&result==RESULT_OK&&intent!=null&&intent.getData()!=null){
    final Uri uri=intent.getData();new Thread(()->{
     try(OutputStream target=getContentResolver().openOutputStream(uri)){
      if(target==null)throw new IOException();target.write(replay);
     }catch(IOException|SecurityException e){notice("Replay video could not be saved.");return;}
     notice("Replay video saved.");
    },"loom-replay-export").start();
   }
   return;
  }
  if(request!=9)return;
  final String value=pendingExport;pendingExport=null;
  if(result==RESULT_OK&&intent!=null&&intent.getData()!=null&&value!=null){
   final Uri uri=intent.getData();new Thread(()->{try(OutputStream s=getContentResolver().openOutputStream(uri)){if(s==null)throw new IOException();s.write(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));notice("Export saved.");}catch(IOException e){notice("Export could not be saved.");}}).start();
  }
 }
 private void memoryPickReply(WebView expected,String id,byte[] data,boolean error){
  final String jpeg=data==null?"null":quote(android.util.Base64.encodeToString(data,android.util.Base64.NO_WRAP));
  runOnUiThread(()->{
   if(isDestroyed()||expected!=web||booting||!LoomWebAssets.isHome(expected.getUrl()))return;
   expected.evaluateJavascript("window.dispatchEvent(new CustomEvent('loom:partner-memory-photo',{detail:{id:"+quote(id)+",jpeg:"+jpeg+",error:"+error+"}}))",null);
  });
 }
 private void foodScanReply(WebView expected,String id,byte[] data,String error){
  final String encoded=data==null?null:android.util.Base64.encodeToString(data,android.util.Base64.NO_WRAP);
  runOnUiThread(()->{
   if(isDestroyed()||expected!=web||!LoomWebAssets.isHome(expected.getUrl()))return;
   String key=quote(id);
   if(encoded!=null){
    expected.evaluateJavascript("window.loomFoodScanStart?.("+key+")",null);
    for(int i=0;i<encoded.length();i+=32768)
     expected.evaluateJavascript("window.loomFoodScanChunk?.("+key+","+quote(encoded.substring(i,Math.min(i+32768,encoded.length())))+")",null);
   }
   expected.evaluateJavascript("window.loomFoodScanEnd?.("+key+","+(error==null?"null":quote(error))+")",null);
  });
 }
 private static String quote(String text){return JSONObject.quote(text).replace("\u2028","\\u2028").replace("\u2029","\\u2029");}
 private void importResult(String json,String error){
  runOnUiThread(()->{if(isDestroyed()||web==null)return;
   if(json==null){web.evaluateJavascript("window.loomImportResult?.(null,"+(error==null?"null":quote(error))+")",null);return;}
   web.evaluateJavascript("window.loomImportStart?.()",null);
   for(int i=0;i<json.length();){int end=Math.min(i+16384,json.length());if(end<json.length()&&Character.isHighSurrogate(json.charAt(end-1)))end--;web.evaluateJavascript("window.loomImportChunk?.("+quote(json.substring(i,end))+")",null);i=end;}
   web.evaluateJavascript("window.loomImportEnd?.()",null);
  });
 }
 private void leaveOnBack(){
  if(isDestroyed()||isFinishing())return;
  if(Build.VERSION.SDK_INT<33){super.onBackPressed();return;}
  if(isTaskRoot())moveTaskToBack(true);else finishAfterTransition();
 }
 private void handleLoomBack(){
  if(isDestroyed()||isFinishing()||backInFlight)return;
  if(web==null||loadFailure!=null||booting){leaveOnBack();return;}
  final WebView expected=web;
  backInFlight=true;
  expected.evaluateJavascript("window.loomBack?.() || false",answer->{
   backInFlight=false;
   if(web==expected&&!"true".equals(answer))leaveOnBack();
  });
 }
 @Override public void onBackPressed(){handleLoomBack();}
 // Keep newer framework symbols isolated from startup on older Android versions.
 private static final class BackApi33 {
  static void register(Main owner){
   android.window.OnBackInvokedCallback callback=owner::handleLoomBack;
   owner.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,callback);
   owner.nativeBackCallback=callback;
  }
  static void unregister(Main owner){
   if(owner.nativeBackCallback instanceof android.window.OnBackInvokedCallback){
    owner.getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((android.window.OnBackInvokedCallback)owner.nativeBackCallback);
    owner.nativeBackCallback=null;
   }
  }
 }
 private void rememberNightSoundsIntent(Intent intent){
  if(intent!=null&&LoomNightSoundsService.OPEN_PLAYER.equals(intent.getAction()))nightRouteRequest.set(true);
 }
 private void offerNightSoundsRoute(){
  if(!nightRouteRequest.get()||!nightUiResumed||web==null||booting||loadFailure!=null)return;
  final WebView expected=web;
  expected.evaluateJavascript("typeof window.loomOpenNightSounds==='function' && window.loomOpenNightSounds() === true",answer->{
   if(web==expected&&"true".equals(answer))nightRouteRequest.set(false);
  });
 }
 private void rememberDailyInsightIntent(Intent intent){
  if(intent!=null&&LoomDailyInsightReminder.OPEN.equals(intent.getAction()))dailyInsightRouteRequest=true;
  if(intent!=null&&LoomLogReminder.OPEN.equals(intent.getAction()))logReminderRouteMask=LoomLogReminder.viewMask(this);
 }
 private void offerLogReminderRoute(){
  if(logReminderRouteMask==0||!nightUiResumed||!canUseReminderPermissionUi(web))return;
  WebView expected=web;
  int mask=logReminderRouteMask;
  expected.evaluateJavascript("typeof window.loomOpenLogReminder==='function' && window.loomOpenLogReminder("+mask+") === true",result->{
   if(web==expected&&logReminderRouteMask==mask&&"true".equals(result))logReminderRouteMask=0;
  });
 }
 private void offerDailyInsightRoute(){
  if(!dailyInsightRouteRequest||!nightUiResumed||!canUseReminderPermissionUi(web))return;
  WebView expected=web;
  expected.evaluateJavascript("typeof window.loomOpenDailyInsight==='function' && window.loomOpenDailyInsight() === true",result->{
   if(web==expected&&"true".equals(result))dailyInsightRouteRequest=false;
  });
 }
 private void rememberPartnerMemoryIntent(Intent intent){
  if(intent==null)return;
  if(LoomPartnerMemoryWidget.OPEN.equals(intent.getAction()))partnerMemoryRouteRequest.set("camera");
  else if(LoomPartnerMemoryWidget.OPEN_PHOTO.equals(intent.getAction()))partnerMemoryRouteRequest.set("latest");
 }
 private void offerPartnerMemoryRoute(){
  final String destination=partnerMemoryRouteRequest.get();
  if(destination==null||!nightUiResumed||web==null||booting||loadFailure!=null)return;
  final WebView expected=web;
  expected.evaluateJavascript("typeof window.loomOpenPartnerMemories==='function' && window.loomOpenPartnerMemories("+quote(destination)+") === true",answer->{
   if(web==expected&&"true".equals(answer))partnerMemoryRouteRequest.compareAndSet(destination,null);
  });
 }
 private void rememberHomeWidgetIntent(Intent intent){
  if(intent!=null&&LoomHomeWidget.OPEN.equals(intent.getAction()))homeWidgetPending=++homeWidgetTap;
 }
 private void offerHomeWidgetRoute(){
  if(homeWidgetPending==0||homeWidgetInFlight!=0||!nightUiResumed||homeWidgetTrustedView!=web||!canUseReminderPermissionUi(web))return;
  final WebView expected=web;
  final long tap=homeWidgetPending;
  homeWidgetInFlight=tap;
  expected.evaluateJavascript("typeof window.loomHomeWidgetOpen==='function' && window.loomHomeWidgetOpen() === true",result->{
   if(homeWidgetInFlight!=tap)return;
   homeWidgetInFlight=0;
   if(web!=expected)return;
   if(homeWidgetPending!=tap){offerHomeWidgetRoute();return;}
   if("true".equals(result))homeWidgetPending=0;
  });
 }
 @Override protected void onNewIntent(Intent intent){
  super.onNewIntent(intent);setIntent(intent);rememberNightSoundsIntent(intent);offerNightSoundsRoute();
  rememberDailyInsightIntent(intent);offerDailyInsightRoute();offerLogReminderRoute();
  rememberPartnerMemoryIntent(intent);offerPartnerMemoryRoute();
  rememberHomeWidgetIntent(intent);offerHomeWidgetRoute();
 }
 @Override protected void onResume(){
  super.onResume();nightUiResumed=true;if(nightImmersive)showNightPlayer(true);offerNightSoundsRoute();offerDailyInsightRoute();offerLogReminderRoute();offerPartnerMemoryRoute();offerHomeWidgetRoute();reminderPermissionEvent(web,false);
 }
 @Override protected void onPause(){nightUiResumed=false;partnerMemoryCameraUntil=0;super.onPause();}
 @Override protected void onDestroy(){
  if(Build.VERSION.SDK_INT>=33)BackApi33.unregister(this);
  pendingInvite.set(null);disposeWebView();super.onDestroy();
 }
}
