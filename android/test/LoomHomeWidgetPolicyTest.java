package com.chaosstudio.loom;

import java.util.Arrays;
import java.util.Base64;

public final class LoomHomeWidgetPolicyTest {
 private static final String PREFIX="data:image/jpeg;base64,";
 private static void check(boolean passed,String message){if(!passed)throw new AssertionError(message);}
 private static byte[] frame(int size){
  byte[] packet=new byte[size];
  packet[0]=(byte)255;packet[1]=(byte)216;packet[2]=(byte)255;
  packet[size-2]=(byte)255;packet[size-1]=(byte)217;
  return packet;
 }
 private static String encode(byte[] bytes){return PREFIX+Base64.getEncoder().encodeToString(bytes);}

 public static void main(String[] args){
  byte[] markerFrame=frame(32);
  check(Arrays.equals(markerFrame,LoomHomeWidgetPolicy.decode(encode(markerFrame))),"JPEG data URL accepted");
  check(LoomHomeWidgetPolicy.decode(null)==null,"null rejected");
  check(LoomHomeWidgetPolicy.decode("")==null,"empty is handled by explicit provider clear");
  check(LoomHomeWidgetPolicy.decode(PREFIX)==null,"empty payload rejected");
  check(LoomHomeWidgetPolicy.decode(encode(markerFrame).replace("image/jpeg","image/png"))==null,"PNG MIME rejected");
  check(LoomHomeWidgetPolicy.decode(encode(markerFrame).substring(PREFIX.length()))==null,"bare base64 rejected");
  check(LoomHomeWidgetPolicy.decode(PREFIX+"@@@")==null,"malformed base64 rejected");
  check(LoomHomeWidgetPolicy.decode(PREFIX+"\n"+encode(markerFrame).substring(PREFIX.length()))==null,"embedded newline rejected");
  check(LoomHomeWidgetPolicy.decode(encode(frame(15)))==null,"short packet rejected");
  check(LoomHomeWidgetPolicy.decode(encode(frame(LoomHomeWidgetPolicy.MAX_BYTES)))!=null,"exact byte maximum");
  check(LoomHomeWidgetPolicy.decode(encode(frame(LoomHomeWidgetPolicy.MAX_BYTES+1)))==null,"over byte maximum rejected");
  markerFrame[markerFrame.length-1]=0;
  check(LoomHomeWidgetPolicy.decode(encode(markerFrame))==null,"JPEG without end-of-image marker rejected");

  check(LoomHomeWidgetPolicy.hasSupportedBounds("image/jpeg",600,340),"exact pixel maximum");
  check(!LoomHomeWidgetPolicy.hasSupportedBounds("image/jpeg",601,340),"over width");
  check(!LoomHomeWidgetPolicy.hasSupportedBounds("image/jpeg",600,341),"over height");
  check(!LoomHomeWidgetPolicy.hasSupportedBounds("image/jpeg",0,340),"nonpositive width");
  check(!LoomHomeWidgetPolicy.hasSupportedBounds("image/jpeg",600,-1),"nonpositive height");
  check(!LoomHomeWidgetPolicy.hasSupportedBounds("image/png",600,340),"decoded non-JPEG rejected");
  System.out.println("18 Loom Home widget input policy checks passed");
 }
}
