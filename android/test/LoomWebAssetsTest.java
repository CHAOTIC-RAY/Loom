package com.chaosstudio.loom;

public final class LoomWebAssetsTest {
 public static void main(String[] args){
  equal(LoomWebAssets.START,"https://loom.local/index.html");
  equal(path(LoomWebAssets.START,true),"web/index.html");
  equal(LoomWebAssets.packagedPath("data:text/html;base64,PGgxPkxvb208L2gxPg==","GET",true),null);
  equal(path("https://loom.local/",true),"web/index.html");
  equal(path("https://loom.local/index.html#main",true),"web/index.html");
  equal(path("https://loom.local/main.js",false),"web/main.js");
  equal(path("https://loom.local/assets/peony.webp",false),"web/assets/peony.webp");
  equal(path("https://loom.local/assets/date-invites/lagoon-swim.gif",false),"web/assets/date-invites/lagoon-swim.gif");
  equal(LoomWebAssets.mediaType("web/assets/date-invites/lagoon-swim.gif"),"image/gif");
  equal(path("https://loom.local/assets/other.gif",false),null);
  equal(path("https://loom.local/assets/date-invites/lagoon-swim.gif",true),null);
  equal(path("https://loom.local/knowledge-catalog.json",false),"web/knowledge-catalog.json");
  equal(LoomWebAssets.mediaType("knowledge-catalog.json"),"application/json");
  equal(LoomWebAssets.mediaType("main.js"),"text/javascript");
  equal(path("https://loom.local/assets/food-scanners-v1/eng.traineddata",false),"web/assets/food-scanners-v1/eng.traineddata");
  equal(LoomWebAssets.mediaType("web/assets/food-scanners-v1/eng.traineddata"),"application/octet-stream");
  equal(path("https://loom.local/assets/private.gz",false),null);
  equal(LoomWebAssets.charset("image/webp"),null);
  for(String blocked:new String[]{"http://loom.local/index.html","https://loom.local:443/index.html","https://loom.local@other.test/index.html","https://other.test@loom.local/index.html","https://loom.local.other.test/index.html","https://loom.chaoticstudio.workers.dev/api/loom","https://loom.local/api/loom","https://loom.local/assets/%2e%2e/index.html","https://loom.local/assets/%5Csecret.png","https://loom.local/assets/.%2e/secret.png","https://loom.local/.env","file:///android_asset/web/index.html"})
   equal(path(blocked,false),null);
  equal(path("https://loom.local/main.js",true),null);
  equal(LoomWebAssets.packagedPath("https://loom.local/index.html","POST",true),null);
  System.out.println("Native web asset policy preserves the local HTTPS origin, routes offline assets, and rejects remote and malformed requests.");
 }
 private static String path(String url,boolean top){return LoomWebAssets.packagedPath(url,"GET",top);}
 private static void equal(String actual,String expected){
  if(expected==null?actual!=null:!expected.equals(actual))throw new AssertionError(String.valueOf(actual)+" != "+String.valueOf(expected));
 }
}
