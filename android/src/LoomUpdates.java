package com.chaosstudio.loom;

import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/** Fetch only public release metadata and immutable official APK assets; Android confirms installation. */
final class LoomUpdates {
 static final String MIME="application/vnd.android.package-archive";
 static final String FILE_PATTERN="apk-(?:v|android-test-)[0-9.]{5,23}-[0-9]{1,8}-[a-f0-9]{16}\\.apk";
 private static final String FEED="https://api.github.com/repos/CHAOTIC-RAY/Loom/releases?per_page=20";
 private static final int MAX_FEED=1024*1024;
 private static final long AUTO_DELAY=6L*60*60*1000, MANUAL_DELAY=15000, FILE_LIFETIME=7L*24*60*60*1000;
 private final Activity app;
 private final SharedPreferences prefs;
 final LoomUpdateAlerts alerts;
 private final String installed;
 private final boolean supported;
 private boolean checking,downloading,installing;
 private long lastManual,lastFailedCheck;
 interface Response {void deliver(String status,String version);}

 private static final class Asset {
  final String tag,version,url,sha;
  final long size;
  Asset(String tag,long size,String sha){
   this.tag=tag;this.size=size;this.sha=sha;
   version=LoomReleasePolicy.versionForTag(tag,true);url=LoomReleasePolicy.urlForTag(tag,true);
  }
  String key(){return "apk-"+tag+"-"+size+"-"+(sha.isEmpty()?"0000000000000000":sha.substring(7,23))+".apk";}
  boolean same(Asset other){return other!=null&&tag.equals(other.tag)&&size==other.size&&sha.equals(other.sha);}
 }
 private static final class DownloadStop extends IOException {
  final String status;
  DownloadStop(String status){super(status);this.status=status;}
 }
 LoomUpdates(Activity app,String installed){
  this.app=app;alerts=new LoomUpdateAlerts(app);this.installed=installed;supported="com.chaosstudio.loom".equals(app.getPackageName());
  prefs=app.getSharedPreferences("loom_updates",Context.MODE_PRIVATE);
  File[] old=cache(app).listFiles();
  if(old!=null)for(File file:old)if((file.getName().matches(FILE_PATTERN)||file.getName().matches("temp-[0-9]{1,22}\\.apk"))&&
   System.currentTimeMillis()-file.lastModified()>FILE_LIFETIME)file.delete();
 }
 static File cache(Context context){return new File(context.getCacheDir(),"loom-release-apks");}
 boolean supported(){return supported;}
 boolean automatic(){return supported&&prefs.getBoolean("automatic",false);}
 void setAutomatic(boolean enabled){prefs.edit().putBoolean("automatic",enabled&&supported).apply();}
 boolean autoDownload(){return supported&&prefs.getBoolean("autoDownload",false);}
 void setAutoDownload(boolean allowed){prefs.edit().putBoolean("autoDownload",allowed&&supported).apply();}
 boolean previews(){return supported&&prefs.getBoolean("previews",false);}
 synchronized boolean setPreviews(boolean allow){
  if(!supported||checking||downloading||installing)return false;
  if(previews()!=allow){prefs.edit().putBoolean("previews",allow).remove("availableTag").remove("assetSize").remove("assetDigest").remove("lastAutomatic").apply();lastManual=lastFailedCheck=0;}
  return true;
 }
 private Asset asset(){
  if(!supported)return null;
  String tag=prefs.getString("availableTag",""),sha=prefs.getString("assetDigest","");
  long size=prefs.getLong("assetSize",0);
  String v=LoomReleasePolicy.versionForTag(tag,previews());
  return LoomReleasePolicy.newer(v,installed)&&LoomReleasePolicy.validSize(size)&&LoomReleasePolicy.validDigest(sha)?new Asset(tag,size,sha):null;
 }
 String availableVersion(){Asset a=asset();return a==null?"":a.version;}
 long availableSize(){Asset a=asset();return a==null?0:a.size;}
 boolean availableIsPreview(){Asset a=asset();return a!=null&&a.tag.startsWith(LoomReleasePolicy.PREVIEW);}
 synchronized String downloadState(){
  if(downloading)return "downloading";
  if(installing)return "installing";
  Asset a=asset();
  return a!=null&&hasDownloaded(a)?"ready":"idle";
 }
 private File apk(Asset a){return new File(cache(app),a.key());}
 private boolean hasDownloaded(Asset a){File f=apk(a);return f.isFile()&&f.length()==a.size;}
 private boolean mayAutoDownload(){return prefs.getBoolean("automatic",false)&&autoDownload();}
 boolean metered(){
  ConnectivityManager net=(ConnectivityManager)app.getSystemService(Context.CONNECTIVITY_SERVICE);
  if(net==null)return true;
  try{return net.isActiveNetworkMetered();}catch(RuntimeException e){return true;}
 }
 private boolean online(){
  ConnectivityManager net=(ConnectivityManager)app.getSystemService(Context.CONNECTIVITY_SERVICE);
  if(net==null)return false;
  try{
   NetworkCapabilities caps=net.getNetworkCapabilities(net.getActiveNetwork());
   return caps!=null&&caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
  }catch(RuntimeException e){return false;}
 }

 synchronized String check(boolean manual,Response response){
  if(!supported||!manual&&!prefs.getBoolean("automatic",false))return "disabled";
  if(checking||downloading||installing)return "busy";
  final boolean includePreview=previews();
  if(!online())return "offline";
  final long now=System.currentTimeMillis(),monotonic=SystemClock.elapsedRealtime();
  if(!manual&&lastFailedCheck!=0&&monotonic-lastFailedCheck<90000)return "rate-limited";
  if((manual&&lastManual!=0&&monotonic-lastManual<MANUAL_DELAY)||
    (!manual&&now>=prefs.getLong("lastAutomatic",0)&&now-prefs.getLong("lastAutomatic",0)<AUTO_DELAY)){
   if(!manual&&mayAutoDownload()&&online()&&!metered()&&"idle".equals(downloadState())&&asset()!=null)
    return download(false,true,response);
   return "rate-limited";
  }
  if(manual)lastManual=monotonic;
  checking=true;
  new Thread(()->{
   String status="error",version="";
   try{
    JSONArray releases=fetch();
    Asset best=null;boolean sawApk=false;
    if(releases!=null)for(int i=0;i<releases.length();i++){
     JSONObject r=releases.optJSONObject(i);
     if(r==null||!Boolean.FALSE.equals(r.opt("draft"))||r.isNull("published_at")||!(r.opt("prerelease") instanceof Boolean))continue;
     String tag=r.optString("tag_name","");
     if(!LoomReleasePolicy.allows(tag,r.optBoolean("prerelease",true),includePreview))continue;
     Asset a=officialApk(r.optJSONArray("assets"),tag);
     if(a==null)continue;
     sawApk=true;
     if(!LoomReleasePolicy.newer(a.version,installed))continue;
     int same=best==null?1:LoomReleasePolicy.compare(a.version,best.version);
     if(same>0||same==0&&a.tag.startsWith("v"))best=a;
    }
    if(best==null){
     status=sawApk?"current":"no-release";
     prefs.edit().remove("availableTag").remove("assetSize").remove("assetDigest").apply();
    }else{
     prefs.edit().putString("availableTag",best.tag).putLong("assetSize",best.size).putString("assetDigest",best.sha).apply();
     status=hasDownloaded(best)?"ready":"available";version=best.version;
    }
    prefs.edit().putLong("lastAutomatic",now).apply();
   }catch(Exception ignored){/* Keep a last verified APK if the network fails. */}
   finally{
    synchronized(this){checking=false;lastFailedCheck="error".equals(status)?SystemClock.elapsedRealtime():0;}
    if(!manual&&("available".equals(status)||"ready".equals(status)))alerts.announce(version);
    response.deliver(status,version);
    if("available".equals(status)&&mayAutoDownload()&&online()&&!metered())download(false,true,response);
   }
  },"Loom release check").start();
  return "started";
 }
 private static Asset officialApk(JSONArray assets,String tag){
  if(assets==null)return null;
  String expected=LoomReleasePolicy.urlForTag(tag,true);
  for(int j=0;j<assets.length();j++){
   JSONObject a=assets.optJSONObject(j);
   if(a==null||!LoomReleasePolicy.APK.equals(a.optString("name"))||!"uploaded".equals(a.optString("state"))||
     !expected.equals(a.optString("browser_download_url")))continue;
   long size=a.optLong("size",0);
   String digest=a.isNull("digest")?"":a.optString("digest","");
   if(LoomReleasePolicy.validSize(size)&&LoomReleasePolicy.validDigest(digest))return new Asset(tag,size,digest);
  }
  return null;
 }
 synchronized String download(boolean allowMetered,boolean automatic,Response response){
  Asset a=asset();
  if(a==null)return "unavailable";
  if(checking||downloading||installing)return "busy";
  if(hasDownloaded(a))return "ready";
  if(!online())return "offline";
  if(!allowMetered&&metered())return "metered";
  downloading=true;
  response.deliver("downloading",a.version);
  new Thread(()->{
   String result="download-error";File part=null;
   try{
    File dir=cache(app);
    if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException("Cache not available");
    part=File.createTempFile("temp-",".apk",dir);
    downloadFile(a,part,allowMetered,automatic);
    verifyArchive(a,part);
    requireDownloadAllowed(a,allowMetered,automatic);
    if(!part.renameTo(apk(a)))throw new IOException("Could not keep verified APK");
    result="ready";
   }catch(DownloadStop e){result=e.status;}
   catch(Exception ignored){}
   finally{
    if(part!=null)part.delete();
    synchronized(this){downloading=false;}
    response.deliver(result,a.version);
   }
  },"Loom APK download").start();
  return "started";
 }
 private void requireDownloadAllowed(Asset a,boolean allowMetered,boolean automatic)throws DownloadStop{
  if(!a.same(asset())||automatic&&!mayAutoDownload())throw new DownloadStop("available");
  if(!online())throw new DownloadStop("offline");
  if(!allowMetered&&metered())throw new DownloadStop("metered");
 }
 private void downloadFile(Asset a,File part,boolean allowMetered,boolean automatic)throws Exception{
  URL url=new URL(a.url);
  final MessageDigest sha=MessageDigest.getInstance("SHA-256");
  for(int redirect=0;redirect<=4;redirect++){
   requireDownloadAllowed(a,allowMetered,automatic);
   if(!LoomReleasePolicy.allowedRedirect(url,a.url))throw new DownloadStop("invalid");
   HttpsURLConnection conn=setup(url);
   try{
    conn.setRequestProperty("Accept","application/octet-stream");
    int status=conn.getResponseCode();
    if(status==301||status==302||status==303||status==307||status==308){
     String next=conn.getHeaderField("Location");
     if(next==null||next.length()>8192)throw new DownloadStop("invalid");
     url=new URL(url,next);continue;
    }
    if(status!=200)throw new IOException("Release asset unavailable");
    long declared=conn.getContentLengthLong();
    if(declared!=-1&&declared!=a.size)throw new DownloadStop("invalid");
    long total=0;
    try(InputStream in=conn.getInputStream();FileOutputStream out=new FileOutputStream(part)){
     byte[] buffer=new byte[65536];int n;
     while((n=in.read(buffer))!=-1){
      requireDownloadAllowed(a,allowMetered,automatic);
      total+=n;
      if(total>a.size)throw new DownloadStop("invalid");
      sha.update(buffer,0,n);out.write(buffer,0,n);
     }
     out.getFD().sync();
    }
    if(total!=a.size||!a.sha.isEmpty()&&!a.sha.equals("sha256:"+hex(sha.digest())))throw new DownloadStop("invalid");
    return;
   }finally{conn.disconnect();}
  }
  throw new DownloadStop("invalid");
 }

 synchronized String install(Response response){
  Asset a=asset();
  if(a==null||!hasDownloaded(a))return "unavailable";
  if(checking||downloading||installing)return "busy";
  final PackageManager pm=app.getPackageManager();
  if(!pm.canRequestPackageInstalls()){
   app.runOnUiThread(()->{
    if(app.isDestroyed()||app.isFinishing())return;
    try{app.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+app.getPackageName())));}
    catch(RuntimeException e){response.deliver("install-error",a.version);}
   });
   return "permission";
  }
  installing=true;
  response.deliver("installing",a.version);
  new Thread(()->{
   String result="install-error";
   try{
    File file=apk(a);
    if(!a.same(asset())||!hasDownloaded(a))throw new DownloadStop("invalid");
    if(!a.sha.isEmpty()&&!a.sha.equals("sha256:"+fileDigest(file)))throw new DownloadStop("invalid");
    verifyArchive(a,file);
    Uri uri=new Uri.Builder().scheme("content").authority(app.getPackageName()+".updates").appendPath("install").appendPath(a.key()).build();
    Intent intent=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,MIME)
     .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
   intent.setClipData(ClipData.newRawUri("Loom update",uri));
    for(ResolveInfo info:pm.queryIntentActivities(intent,PackageManager.MATCH_DEFAULT_ONLY)){
     ActivityInfo target=info.activityInfo;
     if(target!=null&&(target.applicationInfo.flags&(ApplicationInfo.FLAG_SYSTEM|ApplicationInfo.FLAG_UPDATED_SYSTEM_APP))!=0&&
       pm.checkPermission("android.permission.INSTALL_PACKAGES",target.packageName)==PackageManager.PERMISSION_GRANTED){
      intent.setClassName(target.packageName,target.name);result="ready";break;
     }
    }
    final String status=result;
    app.runOnUiThread(()->{
     try{
      if(!app.isDestroyed()&&!app.isFinishing()&&app.hasWindowFocus()&&a.same(asset())&&"ready".equals(status)){
       app.startActivity(intent);response.deliver("ready",a.version);
      }else response.deliver("install-error",a.version);
     }catch(RuntimeException e){response.deliver("install-error",a.version);}
     finally{synchronized(this){installing=false;}}
    });
    return;
   }catch(DownloadStop e){apk(a).delete();result=e.status;}
   catch(Exception ignored){}
   synchronized(this){installing=false;}
   response.deliver(result,a.version);
  },"Loom APK verification").start();
  return "started";
 }

 private void verifyArchive(Asset a,File file)throws Exception{
  final PackageManager pm=app.getPackageManager();
  final int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
  PackageInfo ours=pm.getPackageInfo(app.getPackageName(),flags),next=pm.getPackageArchiveInfo(file.getAbsolutePath(),flags);
  if(next==null||!app.getPackageName().equals(next.packageName)||next.applicationInfo==null||
     (next.applicationInfo.flags&ApplicationInfo.FLAG_DEBUGGABLE)!=0||!LoomReleasePolicy.acceptableBuild(
      next.versionName,code(next),ours.versionName,code(ours),a.version))throw new DownloadStop("invalid");
  Set<String> source=signers(ours),offered=signers(next);
  if(source.isEmpty()||!source.equals(offered))throw new DownloadStop("invalid");
 }
 private static long code(PackageInfo p){return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;}
 private static Set<String> signers(PackageInfo info){
  Signature[] items=Build.VERSION.SDK_INT>=28?(info.signingInfo==null?null:info.signingInfo.getApkContentsSigners()):info.signatures;
  Set<String> result=new HashSet<>();
  if(items!=null)for(Signature item:items)if(item!=null)result.add(item.toCharsString());
  return result;
 }
 private static String fileDigest(File file)throws Exception{
  MessageDigest sha=MessageDigest.getInstance("SHA-256");
  try(InputStream in=new FileInputStream(file)){
   int n;byte[] b=new byte[65536];while((n=in.read(b))!=-1)sha.update(b,0,n);
  }
  return hex(sha.digest());
 }
 private static String hex(byte[] value){
  StringBuilder out=new StringBuilder(value.length*2);
  for(byte b:value)out.append(String.format(Locale.ROOT,"%02x",b&0xff));
  return out.toString();
 }
 private static HttpsURLConnection setup(URL url)throws Exception{
  HttpsURLConnection conn=(HttpsURLConnection)url.openConnection();
  conn.setRequestMethod("GET");conn.setInstanceFollowRedirects(false);conn.setUseCaches(false);
  conn.setConnectTimeout(6500);conn.setReadTimeout(9000);
  conn.setRequestProperty("Accept-Encoding","identity");
  conn.setRequestProperty("User-Agent","Loom-Android-Releases");
  return conn;
 }
 private static JSONArray fetch()throws Exception{
  HttpsURLConnection conn=setup(new URL(FEED));
  try{
   conn.setRequestProperty("Accept","application/vnd.github+json");
   conn.setRequestProperty("X-GitHub-Api-Version","2022-11-28");
   int code=conn.getResponseCode();
   if(code==404)return null;
   if(code!=200||conn.getContentLength()>MAX_FEED)throw new IOException("Release check unavailable");
   ByteArrayOutputStream bytes=new ByteArrayOutputStream();
   try(InputStream in=conn.getInputStream()){
    int n;byte[] buffer=new byte[8192];
    while((n=in.read(buffer))!=-1){
     if(bytes.size()+n>MAX_FEED)throw new IOException("Release response too large");
     bytes.write(buffer,0,n);
    }
   }
   return new JSONArray(new String(bytes.toByteArray(),StandardCharsets.UTF_8));
  }finally{conn.disconnect();}
 }
}
