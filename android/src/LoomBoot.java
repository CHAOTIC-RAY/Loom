package com.chaosstudio.loom;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

/** Policy for a single native-provided offline startup document. */
final class LoomBoot {
 static final String READY="(function(){var m=document.getElementById('main');return Boolean(window.origin==='"+
  LoomWebAssets.ORIGIN+"'&&document.baseURI==='"+LoomWebAssets.START+
  "'&&typeof window.loomBack==='function'&&m&&m.firstElementChild&&!m.querySelector('[data-loom-loading]'));})()";
 private static final String HTML_DATA="data:text/html;charset=utf-8;base64,";
 private static final String HTML_DATA_NO_CHARSET="data:text/html;base64,";
 private LoomBoot(){}

 static String payload(String bundledHtml){
  return Base64.getEncoder().encodeToString(bundledHtml.getBytes(StandardCharsets.UTF_8));
 }

 /** Only the exact bytes injected by native startup—not general data URLs—may use the WebView loader. */
 static boolean isInlineRequest(String url,String method,boolean mainFrame,boolean userGesture,
                                boolean redirect,String expected){
  if(expected==null||!mainFrame||userGesture||redirect||!"GET".equals(method)||url==null||
    url.length()>expected.length()*3+256)return false;
  int at=url.startsWith(HTML_DATA)?HTML_DATA.length():
    url.startsWith(HTML_DATA_NO_CHARSET)?HTML_DATA_NO_CHARSET.length():-1;
  if(at<0)return false;
  int seen=0;
  while(at<url.length()){
   char next=url.charAt(at++);
   if(next=='%'){
    if(at+1>=url.length())return false;
    int a=Character.digit(url.charAt(at++),16),b=Character.digit(url.charAt(at++),16);
    if(a<0||b<0)return false;
    next=(char)(a*16+b);
   }
   if(next=='\r'||next=='\n'||next=='\t')continue; // Chromium may wrap Base64 output.
   if(seen>=expected.length()||next!=expected.charAt(seen++))return false;
  }
  return seen==expected.length();
 }
}
