package com.chaosstudio.loom;

import java.util.Base64;

/** Bounds the decorative canvas image accepted by the Home-widget bridge. */
final class LoomHomeWidgetPolicy {
 static final int MAX_BYTES=140*1024, MAX_WIDTH=600, MAX_HEIGHT=340;
 private static final String JPEG_DATA="data:image/jpeg;base64,";
 private static final int MAX_ENCODING=((MAX_BYTES+2)/3)*4;

 private LoomHomeWidgetPolicy(){}

 static byte[] decode(String input){
  if(input==null||input.length()<=JPEG_DATA.length()||input.length()>JPEG_DATA.length()+MAX_ENCODING||!input.startsWith(JPEG_DATA))return null;
  try{
   byte[] data=Base64.getDecoder().decode(input.substring(JPEG_DATA.length()));
   return isBoundedJpeg(data)?data:null;
  }catch(IllegalArgumentException invalid){return null;}
 }

 static boolean isBoundedJpeg(byte[] data){
  int n=data==null?0:data.length;
  return n>=16&&n<=MAX_BYTES&&(data[0]&255)==255&&(data[1]&255)==216&&(data[2]&255)==255
   &&(data[n-2]&255)==255&&(data[n-1]&255)==217;
 }

 static boolean hasSupportedBounds(String mime,int width,int height){
  return "image/jpeg".equals(mime)&&width>0&&width<=MAX_WIDTH&&height>0&&height<=MAX_HEIGHT;
 }
}
