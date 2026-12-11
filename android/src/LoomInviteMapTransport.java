package com.chaosstudio.loom;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.CookieHandler;
import java.net.URI;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;

/** Native lookup for coordinates and exactly one public map route; no cookies or redirects. */
final class LoomInviteMapTransport {
 private static final String PATH="/api/invite-map", BASE="https://loom.chaoticstudio.workers.dev";
 private static final int MAX_BYTES=160*1024;
 private LoomInviteMapTransport(){}
 static URL remoteUrl(String url,String method,boolean mainFrame){
  if(mainFrame||url==null||!"GET".equals(method)||url.length()>120)return null;
  try{
   URI uri=URI.create(url);
   if(!"https".equals(uri.getScheme())||!"loom.local".equals(uri.getRawAuthority())||!PATH.equals(uri.getRawPath())||uri.getRawFragment()!=null)return null;
   String query=uri.getRawQuery();
   if(query==null||!query.matches("lat=-?[0-9]{1,2}[.][0-9]{5}&lon=-?[0-9]{1,3}[.][0-9]{5}"))return null;
   return new URL(BASE+PATH+"?"+query);
  }catch(IOException|IllegalArgumentException e){return null;}
 }
 static final class Result{
  final int status;final byte[] body;
  Result(int status,byte[] body){this.status=status;this.body=body;}
 }
 private static Result unavailable(){return new Result(503,new byte[]{123,125});}
 static Result fetch(URL url){
  HttpsURLConnection c=null;long deadline=System.nanoTime()+13_000_000_000L;
  try{
   if(!BASE.equals(url.getProtocol()+"://"+url.getAuthority())||!PATH.equals(url.getPath())||CookieHandler.getDefault()!=null)return unavailable();
   c=(HttpsURLConnection)url.openConnection();
   c.setRequestMethod("GET");c.setInstanceFollowRedirects(false);c.setUseCaches(false);c.setConnectTimeout(3500);c.setReadTimeout(9000);
   c.setRequestProperty("User-Agent","Loom Android");c.setRequestProperty("Accept","application/json");c.setRequestProperty("Accept-Encoding","identity");
   int status=c.getResponseCode();String type=c.getContentType();
   if((status!=200&&status!=400&&status!=429&&status!=503)||type==null||!"application/json".equalsIgnoreCase(type.split(";",2)[0].trim())||c.getContentLengthLong()>MAX_BYTES)return unavailable();
   try(InputStream in=status>=400?c.getErrorStream():c.getInputStream()){
    if(in==null)return unavailable();byte[] chunk=new byte[4096];int read;ByteArrayOutputStream out=new ByteArrayOutputStream();
    while((read=in.read(chunk))!=-1){if(System.nanoTime()>deadline||out.size()+read>MAX_BYTES)return unavailable();out.write(chunk,0,read);}
    return new Result(status,out.toByteArray());
   }
  }catch(IOException|RuntimeException e){return unavailable();}
  finally{if(c!=null)c.disconnect();}
 }
}