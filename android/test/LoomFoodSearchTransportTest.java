package com.chaosstudio.loom;

import java.net.URL;

public final class LoomFoodSearchTransportTest {
 private static void check(boolean condition){if(!condition)throw new AssertionError("Unexpected food request policy");}
 public static void main(String[] args){
  String origin="https://loom.local",path="/api/food-products";
  URL barcode=LoomFoodSearchTransport.remoteUrl(origin+path+"?barcode=3017620422003","GET",false);
  check(barcode!=null&&barcode.toString().equals("https://loom.chaoticstudio.workers.dev"+path+"?barcode=3017620422003"));
  URL text=LoomFoodSearchTransport.remoteUrl(origin+path+"?q=Cr%C3%A8me+%26+Oats","GET",false);
  check(text!=null&&text.getQuery().equals("q=Cr%C3%A8me+%26+Oats"));
  for(String rejected:new String[]{
   origin+path+"?q=good&private=1234",origin+path+"?barcode=123",origin+path+"?q=food#preview",origin+path,
   origin+path+"/?q=food","https://evil.test"+path+"?q=food","https://loom.local.evil.test"+path+"?q=food",
   "https://loom.local:443"+path+"?q=food","https://a@loom.local"+path+"?q=food","http://loom.local"+path+"?q=food",
   origin+"/%61pi/food-products?q=food",origin+"/api/ask?q=food"
  })check(LoomFoodSearchTransport.remoteUrl(rejected,"GET",false)==null);
  check(LoomFoodSearchTransport.remoteUrl(origin+path+"?q=food","GET",true)==null);
  check(LoomFoodSearchTransport.remoteUrl(origin+path+"?q=food","POST",false)==null);
  System.out.println("Food catalog relay allows one bounded, local subresource route");
 }
}