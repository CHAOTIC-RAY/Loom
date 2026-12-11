package com.chaosstudio.loom;

public final class LoomMemoryCameraPolicyTest {
 static void check(boolean actual,boolean expected){if(actual!=expected)throw new AssertionError(actual+" != "+expected);}
 public static void main(String[] args){
  String h=LoomWebAssets.START,o=LoomWebAssets.ORIGIN,v=LoomMemoryCameraPolicy.VIDEO;
  long t=12345L,x=LoomMemoryCameraPolicy.expires(t);
  check(LoomMemoryCameraPolicy.allow(true,h,o,new String[]{v},t,x),true);
  check(LoomMemoryCameraPolicy.allow(true,h,o+"/",new String[]{v},t,x),true);
  check(LoomMemoryCameraPolicy.allow(false,h,o,new String[]{v},t,x),false);
  check(LoomMemoryCameraPolicy.allow(true,"https://loom.local/demo.html",o,new String[]{v},t,x),false);
  check(LoomMemoryCameraPolicy.allow(true,h,"https://site.invalid",new String[]{v},t,x),false);
  check(LoomMemoryCameraPolicy.allow(true,h,"https://loom.local@site.invalid",new String[]{v},t,x),false);
  check(LoomMemoryCameraPolicy.allow(true,h,o,new String[]{v,"android.webkit.resource.AUDIO_CAPTURE"},t,x),false);
  check(LoomMemoryCameraPolicy.allow(true,h,o,new String[0],t,x),false);
  check(LoomMemoryCameraPolicy.allow(true,h,o,new String[]{v},x,x),false);
  check(LoomMemoryCameraPolicy.allow(true,h,o,new String[]{v},t,x+1),false);
  System.out.println("Private camera grant accepts only fresh foreground video-only requests from the packaged Loom shell.");
 }
}
