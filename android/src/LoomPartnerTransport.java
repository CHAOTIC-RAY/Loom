package com.chaosstudio.loom;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.CookieHandler;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import javax.net.ssl.HttpsURLConnection;

/** Fixed encrypted partner relay for the otherwise offline WebView. */
final class LoomPartnerTransport {
 static final String ENDPOINT="https://loom.chaoticstudio.workers.dev/api/partner-share";
 private static final String ORIGIN="https://loom.local";
 static final int MAX_RESPONSE_BYTES=2048;
 private static final int CONNECT_MS=4000, READ_MS=8500;
 private LoomPartnerTransport(){}
 interface ConnectionFactory {HttpsURLConnection open(URL url)throws IOException;}
 static final class Result {
  final int status;
  final String json;
  Result(int status,String json){this.status=status;this.json=json;}
 }
 static Result failed(){return new Result(0,"{}");}
 private static boolean exact(String text,int size){
  return text!=null&&text.length()==size&&text.matches("[A-Za-z0-9_-]+");
 }
 private static boolean empty(String s){return s!=null&&s.isEmpty();}
 static boolean allowed(String action,String slot,String owner,String iv,String ciphertext,boolean resumeOnly){
  if(action==null||!exact(slot,22))return false;
  switch(action){
   case "dates-markers-read":case "dates-markers-clear":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "dates-markers-set":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()<=10000&&
    ciphertext.matches("[A-Za-z0-9_-]{24,10000}")&&!resumeOnly;
   case "dates-init":return exact(owner,43)&&empty(iv)&&exact(ciphertext,43)&&!resumeOnly;
   case "dates-read":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "dates-write":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()<=60013&&
    ciphertext.matches("(0|[1-9][0-9]{0,11})\\.[A-Za-z0-9_-]{24,60000}")&&!resumeOnly;
   case "read":return empty(owner)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "revoke":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "publish":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()>=24&&
    ciphertext.length()<=640&&ciphertext.matches("[A-Za-z0-9_-]+");
   default:return false;
  }
 }
 static boolean shareCode(String code){
  return code!=null&&code.length()==72&&code.matches("loom1\\.[A-Za-z0-9_-]{22}\\.[A-Za-z0-9_-]{43}");
 }
 static Result exchange(String action,String slot,String owner,String iv,String ciphertext,boolean resumeOnly){
  return exchange(action,slot,owner,iv,ciphertext,resumeOnly,url->(HttpsURLConnection)url.openConnection());
 }
 static Result exchange(String action,String slot,String owner,String iv,String ciphertext,boolean resumeOnly,ConnectionFactory factory){
  if(!allowed(action,slot,owner,iv,ciphertext,resumeOnly))return failed();
  HttpsURLConnection conn=null;
  long deadline=System.nanoTime()+14000000000L;
  try{
   if(CookieHandler.getDefault()!=null)return failed();
   conn=factory.open(new URL(ENDPOINT));
   conn.setInstanceFollowRedirects(false);
   conn.setUseCaches(false);
   conn.setConnectTimeout(CONNECT_MS);conn.setReadTimeout(READ_MS);
   conn.setRequestMethod("POST");conn.setDoOutput(true);
   conn.setRequestProperty("Origin",ORIGIN);
   conn.setRequestProperty("X-Loom-Native","1");
   conn.setRequestProperty("Accept","application/json");
   conn.setRequestProperty("Accept-Encoding","identity");
   conn.setRequestProperty("Cache-Control","no-store");
   conn.setRequestProperty("Content-Type","application/json; charset=utf-8");
   String body="{\"action\":\""+action+"\",\"slot\":\""+slot+"\"";
   if(!"read".equals(action))body+=",\"owner\":\""+owner+"\"";
   if("publish".equals(action)){
    body+=",\"protocol\":2,\"iv\":\""+iv+"\",\"ciphertext\":\""+ciphertext+"\"";
    if(resumeOnly)body+=",\"resumeOnly\":true";
   }
   if("dates-init".equals(action)||"dates-write".equals(action)||"dates-markers-set".equals(action))body+=",\"ciphertext\":\""+ciphertext+"\"";
   if("dates-write".equals(action)||"dates-markers-set".equals(action))body+=",\"iv\":\""+iv+"\"";
   int responseCap=action.startsWith("dates-")?61024:MAX_RESPONSE_BYTES;
   byte[] bytes=(body+"}").getBytes(StandardCharsets.UTF_8);
   conn.setFixedLengthStreamingMode(bytes.length);
   try(OutputStream out=conn.getOutputStream()){out.write(bytes);}
   int status=conn.getResponseCode();
   if(status<200||status>=600||(status>=300&&status<400)||conn.getContentLengthLong()>responseCap)return failed();
   String type=conn.getContentType();
   if(type==null||!"application/json".equals(type.split(";",2)[0].trim().toLowerCase(Locale.ROOT)))return failed();
   InputStream response=status>=400?conn.getErrorStream():conn.getInputStream();
   if(response==null)return failed();
   try(InputStream in=response){
    ByteArrayOutputStream result=new ByteArrayOutputStream();
    byte[] buffer=new byte[512];int n;
    while((n=in.read(buffer))!=-1){
     if(System.nanoTime()>deadline||result.size()+n>responseCap)return failed();
     result.write(buffer,0,n);
    }
    String json=StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(result.toByteArray())).toString().trim();
    if(json.length()<2||json.charAt(0)!='{'||json.charAt(json.length()-1)!='}')return failed();
    return new Result(status,json);
   }
  }catch(IOException|RuntimeException ignored){return failed();}
  finally{if(conn!=null)conn.disconnect();}
 }
}
