package com.chaosstudio.loom;

import java.net.URI;
import java.util.Locale;

/** The app shell keeps its existing origin but never asks a network server for a page. */
final class LoomWebAssets {
 static final String ORIGIN="https://loom.local";
 static final String START=ORIGIN+"/index.html";
 private LoomWebAssets(){}

 private static URI local(String url){
  try{
   URI uri=url==null?null:URI.create(url);
   return uri!=null&&"https".equals(uri.getScheme())&&"loom.local".equals(uri.getRawAuthority())?uri:null;
  }catch(IllegalArgumentException e){return null;}
 }
 static boolean isLocal(String url){return local(url)!=null;}
 static boolean isHome(String url){
  URI uri=local(url);
  if(uri==null)return false;
  String path=uri.getPath();
  return path==null||path.isEmpty()||"/".equals(path)||"/index.html".equals(path);
 }
 static String packagedPath(String url,String method,boolean mainFrame){
  URI uri=local(url);
  if(uri==null||!"GET".equals(method))return null;
  String path=uri.getPath();
  if(path==null||path.isEmpty()||"/".equals(path))path="/index.html";
  if(!path.matches("/[A-Za-z0-9_. /-]+")||path.contains("..")||path.contains("//"))return null;
  if(mainFrame&&!"/index.html".equals(path))return null;
  if(!path.startsWith("/assets/")&&path.indexOf('/',1)!=-1)return null;
  for(String part:path.substring(1).split("/",-1))if(part.isEmpty()||part.startsWith("."))return null;
  if(mediaType(path)==null)return null;
  return "web"+path;
 }
 static String mediaType(String path){
  int i=path.lastIndexOf('.');
  if(i<0)return null;
  switch(path.substring(i+1).toLowerCase(Locale.ROOT)){
   case "html": return "text/html";
   case "js": return "text/javascript";
   case "css": return "text/css";
   case "txt": return "text/plain";
   case "json": return "application/json";
   case "webmanifest": return "application/manifest+json";
   case "svg": return "image/svg+xml";
   case "png": return "image/png";
   case "wasm": return "application/wasm";
   case "traineddata": return path.endsWith("/assets/food-scanners-v1/eng.traineddata")?"application/octet-stream":null;
   case "webp": return "image/webp";
   case "gif": return path.matches("(?:web)?/assets/date-invites/[a-z-]+[.]gif")?"image/gif":null;
   case "jpg": case "jpeg": return "image/jpeg";
   case "woff2": return "font/woff2";
   default: return null;
  }
 }
 static String charset(String mime){
  return mime.startsWith("text/")||mime.equals("application/json")||mime.equals("application/manifest+json")||mime.equals("image/svg+xml")?"UTF-8":null;
 }
}
