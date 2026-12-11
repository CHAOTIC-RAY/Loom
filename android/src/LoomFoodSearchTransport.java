package com.chaosstudio.loom;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.CookieHandler;
import java.net.URI;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;

/** Native lookup for exactly one public food API. No arbitrary network access. */
final class LoomFoodSearchTransport {
 private static final String PATH="/api/food-products",BASE="https://loom.chaoticstudio.workers.dev";
 private static final int MAX_BYTES=64*1024;
 private LoomFoodSearchTransport(){}

 static URL remoteUrl(String url,String method,boolean mainFrame) {
  if(mainFrame||url==null||!"GET".equals(method)||url.length()>660)return null;
  try{
   URI parsed=URI.create(url);
   if(!"https".equals(parsed.getScheme())||!"loom.local".equals(parsed.getRawAuthority())||
      !PATH.equals(parsed.getRawPath())||parsed.getRawFragment()!=null)return null;
   String query=parsed.getRawQuery();
   if(query==null||!(query.matches("barcode=(?:[0-9]{8}|[0-9]{12,14})")||
      query.matches("q=(?:[A-Za-z0-9_+.*-]|%[A-Fa-f0-9]{2}){2,600}")))return null;
   return new URL(BASE+PATH+"?"+query);
  }catch(IOException|IllegalArgumentException ignored){return null;}
 }

 static final class Result {
  final int status;
  final byte[] body;
  Result(int status,byte[] body){this.status=status;this.body=body;}
 }
 private static Result unavailable(){return new Result(503,new byte[]{123,125});}

 static Result fetch(URL url){
  HttpsURLConnection c=null;
  final long deadline=System.nanoTime()+9_000_000_000L;
  try{
   if(!BASE.equals(url.getProtocol()+"://"+url.getAuthority())||!PATH.equals(url.getPath())||
      CookieHandler.getDefault()!=null)return unavailable();
   c=(HttpsURLConnection)url.openConnection();
   c.setRequestMethod("GET");c.setInstanceFollowRedirects(false);c.setUseCaches(false);
   c.setConnectTimeout(3500);c.setReadTimeout(8000);
   c.setRequestProperty("User-Agent","Loom Android");c.setRequestProperty("Accept","application/json");
   c.setRequestProperty("Accept-Encoding","identity");c.setRequestProperty("Cache-Control","no-store");
   int status=c.getResponseCode();
   String type=c.getContentType();
   if((status!=200&&status!=400&&status!=429&&status!=503)||type==null||
      !"application/json".equalsIgnoreCase(type.split(";",2)[0].trim())||
      c.getContentLengthLong()>MAX_BYTES)return unavailable();
   try(InputStream input=status>=400?c.getErrorStream():c.getInputStream()){
    if(input==null)return unavailable();
    byte[] buffer=new byte[4096];int n;
    ByteArrayOutputStream output=new ByteArrayOutputStream();
    while((n=input.read(buffer))!=-1){
     if(System.nanoTime()>deadline||output.size()+n>MAX_BYTES)return unavailable();
     output.write(buffer,0,n);
    }
    return new Result(status,output.toByteArray());
   }
  }catch(IOException|RuntimeException ignored){return unavailable();}
  finally{if(c!=null)c.disconnect();}
 }
}