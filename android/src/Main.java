package com.chaosstudio.loom;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import org.json.JSONObject;

public final class Main extends Activity {
 private static final String HOST="loom.local", START="https://"+HOST+"/index.html";
 private WebView web;
 private FrameLayout root;
 private String installedVersion="";
 private LoomUpdates updates;
 private String pendingExport;
 private boolean inside(Uri u){return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPort()==-1;}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  try{
   String declared=getPackageManager().getPackageInfo(getPackageName(),0).versionName;
   if(declared!=null)installedVersion=declared;
  }catch(PackageManager.NameNotFoundException ignored){}
  updates=new LoomUpdates(this,installedVersion);
  root=new FrameLayout(this);
  if(Build.VERSION.SDK_INT>=30){
   getWindow().setDecorFitsSystemWindows(false);
   root.setOnApplyWindowInsetsListener((v,i)->{android.graphics.Insets b=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());android.graphics.Insets k=i.getInsets(WindowInsets.Type.ime());v.setPadding(b.left,b.top,b.right,Math.max(b.bottom,k.bottom));return i;});
  }
  web=new WebView(this);root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
  applyDarkChrome(getPreferences(MODE_PRIVATE).getBoolean("darkChrome",systemDarkMode()),false);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);s.setBlockNetworkLoads(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  CookieManager.getInstance().setAcceptCookie(false);
  web.addJavascriptInterface(new Bridge(),"LoomAndroid");
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest request){
    Uri u=request.getUrl();String path=u.getPath();
    if(!inside(u)||path==null||path.contains("..")||path.contains("\\")||!"GET".equals(request.getMethod()))return deny();
    if(path.equals("/"))path="/index.html";if(!path.matches("/[A-Za-z0-9_. /\\-]+")||(!path.startsWith("/assets/")&&path.indexOf('/',1)!=-1))return deny();
    try{String type=path.endsWith(".html")?"text/html":path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":path.endsWith(".svg")?"image/svg+xml":path.endsWith(".png")?"image/png":path.endsWith(".webp")?"image/webp":path.endsWith(".webmanifest")?"application/manifest+json":path.endsWith(".woff2")?"font/woff2":"text/plain";
     return new WebResourceResponse(type,type.startsWith("text/")?"UTF-8":null,200,"OK",Collections.singletonMap("X-Content-Type-Options","nosniff"),getAssets().open("web"+path));
    }catch(IOException error){return deny();}
   }
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
    Uri u=r.getUrl();if(inside(u))return false;
    if(r.isForMainFrame()&&r.hasGesture()&&"https".equals(u.getScheme())){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(ActivityNotFoundException e){notice("No browser available.");}}return true;
   }
  });
  web.loadUrl(START);
 }
 private boolean systemDarkMode(){return (getResources().getConfiguration().uiMode&android.content.res.Configuration.UI_MODE_NIGHT_MASK)==android.content.res.Configuration.UI_MODE_NIGHT_YES;}
 private void applyDarkChrome(boolean dark,boolean remember){
  if(isDestroyed())return;
  if(remember){
   SharedPreferences p=getPreferences(MODE_PRIVATE);
   if(!p.contains("darkChrome")||p.getBoolean("darkChrome",!dark)!=dark)p.edit().putBoolean("darkChrome",dark).apply();
  }
  int bg=dark?Color.rgb(33,26,38):Color.rgb(249,244,234);
  root.setBackgroundColor(bg);
  web.setBackgroundColor(bg);
  if(Build.VERSION.SDK_INT<35){getWindow().setStatusBarColor(bg);getWindow().setNavigationBarColor(bg);}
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
 private WebResourceResponse deny(){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
 private void notice(String text){runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_SHORT).show());}
 public final class Bridge {
  @JavascriptInterface public boolean systemDark(){return systemDarkMode();}
  @JavascriptInterface public void setDarkTheme(boolean dark){runOnUiThread(()->applyDarkChrome(dark,true));}
  @JavascriptInterface public boolean updatesSupported(){return updates.supported();}
  @JavascriptInterface public String installedVersion(){return installedVersion;}
  @JavascriptInterface public String availableVersion(){return updates.availableVersion();}
  @JavascriptInterface public void setAutomaticUpdateChecks(boolean enabled){updates.setAutomatic(enabled);}
  @JavascriptInterface public String checkForUpdates(boolean manual){
   return updates.check(manual,(status,version)->runOnUiThread(()->{
    if(!isDestroyed())web.evaluateJavascript("window.loomUpdateResult?.("+quote(status)+","+quote(version)+")",null);
   }));
  }
  @JavascriptInterface public String openAvailableUpdate(){
   String url=updates.availableUrl();
   if(url==null)return "unavailable";
   runOnUiThread(()->{
    if(isDestroyed())return;
    try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}
    catch(ActivityNotFoundException error){notice("No browser available.");}
   });
   return "opened";
  }
  @JavascriptInterface public String permission(){return Reminder.allowed(Main.this)?"allowed":"required";}
  @JavascriptInterface public String schedule(String time){
   if(time==null||!time.matches("([01][0-9]|2[0-3]):[0-5][0-9]"))return "error";
   if(!Reminder.allowed(Main.this)){if(Build.VERSION.SDK_INT>=33)runOnUiThread(()->requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},42));return "permission";}
   Reminder.store(Main.this,time);return "ok";
  }
  @JavascriptInterface public void cancel(){Reminder.cancel(Main.this);}
  @JavascriptInterface public void setDoseDate(String date){if(date!=null&&(date.isEmpty()||date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")))Reminder.doseDate(Main.this,date);}
  @JavascriptInterface public void notificationSettings(){runOnUiThread(()->startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName())));}
  @JavascriptInterface public void pickBackup(){runOnUiThread(()->{Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);try{startActivityForResult(pick,10);}catch(ActivityNotFoundException e){importResult(null,"No file picker is available.");}});}
  @JavascriptInterface public void share(String text){if(text==null||text.isEmpty()||text.length()>1200)return;
   runOnUiThread(()->{Intent i=new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text);startActivity(Intent.createChooser(i,"Share note"));});
  }
  @JavascriptInterface public void openSource(String url){if(url==null||url.length()>2048)return;Uri u=Uri.parse(url);if(!"https".equals(u.getScheme())||u.getHost()==null||inside(u))return;runOnUiThread(()->{try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(ActivityNotFoundException e){notice("No browser available.");}});}
  @JavascriptInterface public String saveExport(String raw,String name,String mime){
   if(raw==null||raw.length()>16*1024*1024||name==null||!name.matches("loom-[a-z]+\\.(json|txt)"))return "error";
   runOnUiThread(()->{pendingExport=raw;Intent p=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(name.endsWith(".json")?"application/json":"text/plain").putExtra(Intent.EXTRA_TITLE,name);try{startActivityForResult(p,9);}catch(ActivityNotFoundException e){pendingExport=null;notice("No save picker available.");}});return "ok";
  }
 }
 @Override protected void onActivityResult(int request,int result,Intent intent){
  super.onActivityResult(request,result,intent);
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
  if(request!=9)return;
  final String value=pendingExport;pendingExport=null;
  if(result==RESULT_OK&&intent!=null&&intent.getData()!=null&&value!=null){
   final Uri uri=intent.getData();new Thread(()->{try(OutputStream s=getContentResolver().openOutputStream(uri)){if(s==null)throw new IOException();s.write(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));notice("Export saved.");}catch(IOException e){notice("Export could not be saved.");}}).start();
  }
 }
 private static String quote(String text){return JSONObject.quote(text).replace("\u2028","\\u2028").replace("\u2029","\\u2029");}
 private void importResult(String json,String error){
  runOnUiThread(()->{if(isDestroyed())return;
   if(json==null){web.evaluateJavascript("window.loomImportResult?.(null,"+(error==null?"null":quote(error))+")",null);return;}
   web.evaluateJavascript("window.loomImportStart?.()",null);
   for(int i=0;i<json.length();){int end=Math.min(i+16384,json.length());if(end<json.length()&&Character.isHighSurrogate(json.charAt(end-1)))end--;web.evaluateJavascript("window.loomImportChunk?.("+quote(json.substring(i,end))+")",null);i=end;}
   web.evaluateJavascript("window.loomImportEnd?.()",null);
  });
 }
 @Override public void onBackPressed(){web.evaluateJavascript("window.loomBack?.() || false",v->{if(!"true".equals(v))super.onBackPressed();});}
}