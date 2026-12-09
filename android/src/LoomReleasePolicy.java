package com.chaosstudio.loom;

final class LoomReleasePolicy {
 private static final String VERSION="[0-9]{1,7}\\.[0-9]{1,7}\\.[0-9]{1,7}";
 static final String APK="Loom.apk";
 static final String ORIGIN="https://github.com/CHAOTIC-RAY/Loom/releases/download/";
 private LoomReleasePolicy(){}
 static String versionForTag(String tag){
  return tag!=null && tag.matches("v"+VERSION) ? tag.substring(1):null;
 }
 static String urlForTag(String tag){
  return versionForTag(tag)==null ? null : ORIGIN+tag+"/"+APK;
 }
 static boolean newer(String offered,String installed){
  if(offered==null||installed==null||!offered.matches(VERSION)||!installed.matches(VERSION))return false;
  return compare(offered,installed)>0;
 }
 static int compare(String left,String right){
  String[] a=left.split("\\."), b=right.split("\\.");
  for(int i=0;i<3;i++){
   int c=Integer.compare(Integer.parseInt(a[i]),Integer.parseInt(b[i]));
   if(c!=0)return c;
  }
  return 0;
 }
}
