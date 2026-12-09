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

public final class Main extends Activity {
 private static final String HOST="loom.local", START="https://"+HOST+"/index.html";
 private WebView web;
 private String pendingExport;
 private boolean inside(Uri u){return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPort()==-1;}
 @Override public void onCreate(Bundle state){
  super.onCreate(state);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  if(Build.VERSION.SDK_INT<35){getWindow().setStatusBarColor(Color.rgb(249,244,234));getWindow().setNavigationBarColor(Color.rgb(249,244,234));}
  final FrameLayout root=new FrameLayout(this);root.setBackgroundColor(Color.rgb(249,244,234));
  if(Build.VERSION.SDK_INT>=30){getWindow().setDecorFitsSystemWindows(false);getWindow().getInsetsController().setSystemBarsAppearance(WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
   root.setOnApplyWindowInsetsListener((v,i)->{android.graphics.Insets b=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());android.graphics.Insets k=i.getInsets(WindowInsets.Type.ime());v.setPadding(b.left,b.top,b.right,Math.max(b.bottom,k.bottom));return i;});
  }else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR|View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
  web=new WebView(this); root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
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
 private WebResourceResponse deny(){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
 private void notice(String text){runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_SHORT).show());}
 public final class Bridge {
  @JavascriptInterface public String permission(){return Reminder.allowed(Main.this)?"allowed":"required";}
  @JavascriptInterface public String schedule(String time){
   if(time==null||!time.matches("([01][0-9]|2[0-3]):[0-5][0-9]"))return "error";
   if(!Reminder.allowed(Main.this)){if(Build.VERSION.SDK_INT>=33)runOnUiThread(()->requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},42));return "permission";}
   Reminder.store(Main.this,time);return "ok";
  }
  @JavascriptInterface public void cancel(){Reminder.cancel(Main.this);}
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
  super.onActivityResult(request,result,intent);if(request!=9)return;
  final String value=pendingExport;pendingExport=null;
  if(result==RESULT_OK&&intent!=null&&intent.getData()!=null&&value!=null){
   final Uri uri=intent.getData();new Thread(()->{try(OutputStream s=getContentResolver().openOutputStream(uri)){if(s==null)throw new IOException();s.write(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));notice("Export saved.");}catch(IOException e){notice("Export could not be saved.");}}).start();
  }
 }
 @Override public void onBackPressed(){web.evaluateJavascript("document.querySelector('#sheet')?.open ? (document.querySelector('#sheet').close(), true) : false",v->{if(!"true".equals(v))super.onBackPressed();});}
}