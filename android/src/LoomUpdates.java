package com.chaosstudio.loom;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/** A foreground release lookup only. Never downloads, executes, or installs an APK. */
final class LoomUpdates {
 private static final String FEED="https://api.github.com/repos/CHAOTIC-RAY/Loom/releases?per_page=20";
 private static final int MAX_BYTES=1024*1024;
 private static final long AUTO_DELAY=6L*60*60*1000, MANUAL_DELAY=15000;
 private final SharedPreferences prefs;
 private final String installed;
 private final boolean supported;
 private boolean checking;
 private long lastManual;
 interface Response {void deliver(String status,String version);}

 LoomUpdates(Context context,String installed){
  this.installed=installed;
  supported="com.chaosstudio.loom".equals(context.getPackageName());
  prefs=context.getSharedPreferences("loom_updates",Context.MODE_PRIVATE);
 }
 boolean supported(){return supported;}
 void setAutomatic(boolean enabled){prefs.edit().putBoolean("automatic",enabled&&supported).apply();}
 String availableVersion(){
  if(!supported)return "";
  String v=LoomReleasePolicy.versionForTag(prefs.getString("availableTag",""));
  return LoomReleasePolicy.newer(v,installed)?v:"";
 }
 String availableUrl(){
  String v=availableVersion();
  return v.isEmpty()?null:LoomReleasePolicy.urlForTag("v"+v);
 }
 synchronized String check(boolean manual,Response response){
  if(!supported||(!manual&&!prefs.getBoolean("automatic",false)))return "disabled";
  if(checking)return "busy";
  long now=System.currentTimeMillis();
  long last=prefs.getLong("lastAutomatic",0);
  long monotonic=android.os.SystemClock.elapsedRealtime();
  if((manual&&lastManual!=0&&monotonic-lastManual<MANUAL_DELAY)||
    (!manual&&now>=last&&now-last<AUTO_DELAY))return "rate-limited";
  if(manual)lastManual=monotonic;
  prefs.edit().putLong("lastAutomatic",now).apply();
  checking=true;
  new Thread(()->{
   String status="error", version="";
   try{
    JSONArray releases=fetch();
    if(releases==null)status="no-release";
    else{
     String best=null;
     boolean sawApk=false;
     for(int i=0;i<releases.length();i++){
      JSONObject r=releases.optJSONObject(i);
      if(r==null||r.optBoolean("draft",true)||r.optBoolean("prerelease",true))continue;
      String tag=r.optString("tag_name","");
      String candidate=LoomReleasePolicy.versionForTag(tag);
      String expected=LoomReleasePolicy.urlForTag(tag);
      if(expected==null||!hasOfficialApk(r.optJSONArray("assets"),expected))continue;
      sawApk=true;
      if(LoomReleasePolicy.newer(candidate,installed)&&(best==null||LoomReleasePolicy.compare(candidate,best)>0))best=candidate;
     }
     if(best!=null){
      status="available";
      version=best;
      prefs.edit().putString("availableTag","v"+best).apply();
     }else status=sawApk?"current":"no-release";
    }
    if(!"available".equals(status))prefs.edit().remove("availableTag").apply();
   }catch(Exception e){/* keep the last known official asset available after transient network errors */}
   finally{
    synchronized(this){checking=false;}
    response.deliver(status,version);
   }
  },"Loom release check").start();
  return "started";
 }

 private static boolean hasOfficialApk(JSONArray assets,String expected){
  if(assets==null)return false;
  for(int j=0;j<assets.length();j++){
   JSONObject a=assets.optJSONObject(j);
   if(a!=null&&LoomReleasePolicy.APK.equals(a.optString("name"))&&"uploaded".equals(a.optString("state"))&&
     a.optLong("size",0)>0&&expected.equals(a.optString("browser_download_url")))return true;
  }
  return false;
 }

 private static JSONArray fetch()throws Exception{
  HttpsURLConnection conn=(HttpsURLConnection)new URL(FEED).openConnection();
  try{
   conn.setRequestMethod("GET");conn.setInstanceFollowRedirects(false);
   conn.setConnectTimeout(6000);conn.setReadTimeout(6000);
   conn.setRequestProperty("Accept","application/vnd.github+json");
   conn.setRequestProperty("User-Agent","Loom-Android-Release-Check");
   conn.setRequestProperty("X-GitHub-Api-Version","2022-11-28");
   int code=conn.getResponseCode();
   if(code==404)return null;
   if(code!=200||conn.getContentLength()>MAX_BYTES)throw new IOException("Release check unavailable");
   ByteArrayOutputStream bytes=new ByteArrayOutputStream();
   try(InputStream in=conn.getInputStream()){
    int n;byte[] buffer=new byte[8192];
    while((n=in.read(buffer))!=-1){
     if(bytes.size()+n>MAX_BYTES)throw new IOException("Release response too large");
     bytes.write(buffer,0,n);
    }
   }
   return new JSONArray(new String(bytes.toByteArray(),StandardCharsets.UTF_8));
  }finally{conn.disconnect();}
 }
}
