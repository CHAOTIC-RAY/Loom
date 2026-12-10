package com.chaosstudio.loom;

import java.net.URL;

final class LoomReleasePolicy {
 private static final String PART="(?:0|[1-9][0-9]{0,6})";
 private static final String VERSION=PART+"\\."+PART+"\\."+PART;
 static final String APK="Loom.apk", PREVIEW="android-test-";
 static final String ORIGIN="https://github.com/CHAOTIC-RAY/Loom/releases/download/";
 static final long MAX_APK_BYTES=48L*1024*1024;
 private LoomReleasePolicy(){}
 static String versionForTag(String tag){return versionForTag(tag,false);}
 static String versionForTag(String tag,boolean includePreview){
  if(tag==null)return null;
  if(tag.matches("v"+VERSION))return tag.substring(1);
  return includePreview&&tag.matches(PREVIEW+VERSION)?tag.substring(PREVIEW.length()):null;
 }
 static boolean allows(String tag,boolean prerelease,boolean includePreview){
  return versionForTag(tag,includePreview)!=null&&prerelease==tag.startsWith(PREVIEW);
 }
 static String urlForTag(String tag){return urlForTag(tag,false);}
 static String urlForTag(String tag,boolean includePreview){
  return versionForTag(tag,includePreview)==null?null:ORIGIN+tag+"/"+APK;
 }
 static boolean newer(String offered,String installed){
  return offered!=null&&installed!=null&&offered.matches(VERSION)&&installed.matches(VERSION)&&compare(offered,installed)>0;
 }
 static int compare(String left,String right){
  String[] a=left.split("\\."), b=right.split("\\.");
  for(int i=0;i<3;i++){
   int c=Integer.compare(Integer.parseInt(a[i]),Integer.parseInt(b[i]));
   if(c!=0)return c;
  }
  return 0;
 }
 static boolean acceptableBuild(String offeredName,long offeredCode,String installedName,long installedCode,String releaseVersion){
  return offeredCode>installedCode&&newer(offeredName,installedName)&&offeredName.equals(releaseVersion);
 }
 static boolean validSize(long size){return size>0&&size<=MAX_APK_BYTES;}
 static boolean validDigest(String digest){return digest!=null&&(digest.isEmpty()||digest.matches("sha256:[0-9a-f]{64}"));}
 /** GitHub's signed, short-lived redirects may go only to its known release-asset hosts. */
 static boolean allowedRedirect(URL url,String official){
  if(!"https".equals(url.getProtocol())||url.getUserInfo()!=null||url.getRef()!=null||
    (url.getPort()!=-1&&url.getPort()!=443)||url.toExternalForm().length()>8192)return false;
  String host=url.getHost();
  return official.equals(url.toExternalForm())||
    ("release-assets.githubusercontent.com".equalsIgnoreCase(host)||"objects.githubusercontent.com".equalsIgnoreCase(host)||
     "github-releases.githubusercontent.com".equalsIgnoreCase(host))&&url.getPath().startsWith("/");
 }
}
