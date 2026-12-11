package com.chaosstudio.loom;

/** No microphone, foreign page, hidden app or stale camera authorization. */
final class LoomMemoryCameraPolicy {
 static final String VIDEO="android.webkit.resource.VIDEO_CAPTURE";
 private static final long TTL_MS=15_000L;
 private LoomMemoryCameraPolicy(){}
 static long expires(long now){return now+TTL_MS;}
 static boolean allow(boolean ready,String currentPage,String origin,String[] request,long now,long expires){
  return ready && LoomWebAssets.isHome(currentPage)
   && (LoomWebAssets.ORIGIN.equals(origin)||(LoomWebAssets.ORIGIN+"/").equals(origin))
   && request!=null && request.length==1 && VIDEO.equals(request[0])
   && expires>now && expires-now<=TTL_MS;
 }
}
