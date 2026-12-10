package com.chaosstudio.loom;

public final class LoomBootTest {
 private static final String PREFIX="data:text/html;charset=utf-8;base64,";
 private static void check(boolean ok,String message){if(!ok)throw new AssertionError(message);}
 private static boolean main(String url,String expected){return LoomBoot.isInlineRequest(url,"GET",true,false,false,expected);}
 public static void main(String[] args){
  String payload=LoomBoot.payload("<!doctype html><title>Loom ©</title>");
  check(main(PREFIX+payload,payload),"Native document");
  check(main("data:text/html;base64,"+payload,payload),"Charset omitted by provider");
  check(main(PREFIX+payload.substring(0,4)+"%0A"+payload.substring(4).replace("=","%3D"),payload),"Wrapped encoded document");
  check(!main(PREFIX+LoomBoot.payload("<html>other</html>"),payload),"Different payload");
  check(!main(PREFIX+payload+"#other",payload),"Fragment");
  check(!main(PREFIX+payload+"/",payload),"Larger payload");
  check(!main(PREFIX+payload.substring(0,4),payload),"Truncated");
  check(!main(PREFIX+payload,null),"No active native fallback");
  check(!LoomBoot.isInlineRequest(PREFIX+payload,"POST",true,false,false,payload),"Methods limited to GET");
  check(!LoomBoot.isInlineRequest(PREFIX+payload,"GET",false,false,false,payload),"No subframes");
  check(!LoomBoot.isInlineRequest(PREFIX+payload,"GET",true,true,false,payload),"No user links");
  check(!LoomBoot.isInlineRequest(PREFIX+payload,"GET",true,false,true,payload),"No redirected navigation");
  check(!main("data:text/plain;charset=utf-8;base64,"+payload,payload),"Wrong content type");
  check(!main("https://loom.local.evil.example/index.html",payload),"Untrusted host");
  check(!main("https://loom.local/index.html",payload),"Direct HTTPS remains the normal asset path");
  check(LoomBoot.READY.contains("window.origin==='https://loom.local'"),"Same loaded security origin");
  check(LoomBoot.READY.contains("document.baseURI==='https://loom.local/index.html'"),"Canonical base URL");
  System.out.println("Native startup policy limits the inline rescue to the exact app document and checks the original journal origin.");
 }
}
