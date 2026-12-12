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

/** Narrow native relay. It accepts neither user prose nor any URL supplied at runtime. */
final class LoomAiPreviewTransport {
 static final String ENDPOINT="https://loom.chaoticstudio.workers.dev/api/openrouter-loom";
 static final String FOLLOWUP_ENDPOINT="https://loom.chaoticstudio.workers.dev/api/loom-followups";
 static final String ACCESS_ENDPOINT="https://loom.chaoticstudio.workers.dev/api/loom-ai-access";
 static final String PERSONAL_ENDPOINT="https://loom.chaoticstudio.workers.dev/api/loom-personal-followup";
 static final int MAX_RESPONSE_BYTES=4096;
 private static final int CONNECT_MS=4000, READ_MS=12000;
 private LoomAiPreviewTransport(){}
 interface ConnectionFactory {HttpsURLConnection open(URL url)throws IOException;}
 static final class Result {
  final int status;
  final String json;
  Result(int status,String json){this.status=status;this.json=json;}
 }
 static Result failed(){return new Result(0,"{}");}
 static boolean requestId(String id){return id!=null&&id.matches("[A-Za-z0-9_-]{1,64}");}
 static boolean allowed(String code,String mode,String topic){
  if(code==null||!code.matches("[A-Za-z0-9_-]{43}")||mode==null||topic==null)return false;
  switch(mode){
   case "capability":return topic.isEmpty();
   case "reflection":return reflectionTopic(topic);
   case "guide":
    switch(topic){
     case "cycles":case "mood":case "pill":case "pcos":case "libido":case "symptoms":return true;
     default:return false;
    }
   default:return false;
  }
 }
 private static boolean reflectionTopic(String topic){
  if(topic==null)return false;
  switch(topic){
   case "pressure":case "focus":case "next":case "worry":case "low":case "frustrated":
   case "positive":case "support":case "alone":case "feelings":case "general":return true;
   default:return false;
  }
 }
 static boolean allowedFollowup(String topic){return reflectionTopic(topic)&&!"general".equals(topic);}
 static boolean allowedGuideDraft(String topic){
  if(topic==null)return false;
  switch(topic){
   case "cycles":case "mood":case "pill":case "pcos":case "libido":case "symptoms":case "contraception-effects":return true;
   default:return false;
  }
 }
 static Result guideDraft(String topic){return guideDraft(topic,url->(HttpsURLConnection)url.openConnection());}
 static Result guideDraft(String topic,ConnectionFactory connections){
  if(!allowedGuideDraft(topic))return failed();
  return exchangeFixed(null,"guide-draft",topic,FOLLOWUP_ENDPOINT,connections);
 }
 static Result followup(String topic){return followup(topic,url->(HttpsURLConnection)url.openConnection());}
 static Result followup(String topic,ConnectionFactory connections){
  if(!allowedFollowup(topic))return failed();
  return exchangeFixed(null,"reflection",topic,FOLLOWUP_ENDPOINT,connections);
 }
 static Result exchange(String code,String mode,String topic){
  return exchange(code,mode,topic,url->(HttpsURLConnection)url.openConnection());
 }
 static Result exchange(String code,String mode,String topic,ConnectionFactory connections){
  if(!allowed(code,mode,topic))return failed();
  return exchangeFixed(code,mode,topic,ENDPOINT,connections);
 }
 private static boolean configuredFollowup(String topic){return "log-date".equals(topic)||allowedFollowup(topic);}
 static boolean configuredAllowed(String credential,String kind,String mode,String topic){
  if(credential==null||kind==null||mode==null||topic==null||credential.length()>8192)return false;
  if("shared".equals(kind))return credential.matches("[-A-Za-z0-9_]+\\.[-A-Za-z0-9_]+\\.[-A-Za-z0-9_]+")&&
    (("access".equals(mode)&&topic.isEmpty())||("reflection".equals(mode)&&configuredFollowup(topic))||("guide-draft".equals(mode)&&allowedGuideDraft(topic)));
  if(!("reflection".equals(mode)&&configuredFollowup(topic))&&!("gemini".equals(kind)&&"greetings".equals(mode)&&"greetings".equals(topic)))return false;
  return "gemini".equals(kind)?credential.matches("(?:[A-Za-z0-9_-]{30,128}|AQ\\.[A-Za-z0-9_-]{30,125})"):
    "openrouter".equals(kind)&&credential.matches("sk-or-v1-[A-Za-z0-9_-]{40,150}");
 }
 static Result configured(String credential,String kind,String mode,String topic){return configured(credential,kind,mode,topic,url->(HttpsURLConnection)url.openConnection());}
 static Result configured(String credential,String kind,String mode,String topic,ConnectionFactory connections){
  if(!configuredAllowed(credential,kind,mode,topic))return failed();
  final boolean shared="shared".equals(kind);
  final String endpoint=shared?("access".equals(mode)?ACCESS_ENDPOINT:FOLLOWUP_ENDPOINT):PERSONAL_ENDPOINT;
  return exchangeFixed(credential,mode,topic,endpoint,shared?null:kind,connections);
 }
 private static Result exchangeFixed(String code,String mode,String topic,String endpoint,ConnectionFactory connections){
  return exchangeFixed(code,mode,topic,endpoint,null,connections);
 }
 private static Result exchangeFixed(String code,String mode,String topic,String endpoint,String provider,ConnectionFactory connections){
  HttpsURLConnection conn=null;
  final long cutoff=System.nanoTime()+17000000000L;
  try{
   // A WebView's CookieManager isn't used here. Do not use a process-wide CookieHandler
   // either: if another component installs one, fail closed rather than exchanging cookies.
   if(CookieHandler.getDefault()!=null)return failed();
   conn=connections.open(new URL(endpoint));
   conn.setInstanceFollowRedirects(false);
   conn.setUseCaches(false);
   conn.setConnectTimeout(CONNECT_MS);conn.setReadTimeout(READ_MS);
   if(code!=null)conn.setRequestProperty("Authorization","Bearer "+code);
   conn.setRequestProperty("Origin","https://loom.local");
   conn.setRequestProperty("X-Loom-Native","1");
   conn.setRequestProperty("Accept","application/json");
   conn.setRequestProperty("Accept-Encoding","identity");
   conn.setRequestProperty("Cache-Control","no-store");
   boolean get="capability".equals(mode);
   conn.setRequestMethod(get?"GET":"POST");
   if(!get){
    // Both interpolated strings are exact enum members. No other input is serialized.
    String body=provider==null?("access".equals(mode)?"{}":"{\"mode\":\""+mode+"\",\"topic\":\""+topic+"\",\"consent\":true}"):
     "{\"provider\":\""+provider+"\",\"topic\":\""+topic+"\",\"consent\":true}";
    byte[] bytes=body.getBytes(StandardCharsets.UTF_8);
    conn.setDoOutput(true);conn.setFixedLengthStreamingMode(bytes.length);
    conn.setRequestProperty("Content-Type","application/json; charset=utf-8");
    try(OutputStream out=conn.getOutputStream()){out.write(bytes);}
   }
   int status=conn.getResponseCode();
   if(status<200||status>=600||(status>=300&&status<400)||conn.getContentLengthLong()>MAX_RESPONSE_BYTES)return failed();
   String type=conn.getContentType();
   if(type==null||!"application/json".equals(type.split(";",2)[0].trim().toLowerCase(Locale.ROOT)))return failed();
   InputStream response=status>=400?conn.getErrorStream():conn.getInputStream();
   if(response==null)return failed();
   try(InputStream in=response){
    ByteArrayOutputStream bytes=new ByteArrayOutputStream();
    byte[] buffer=new byte[1024];int n;
    while((n=in.read(buffer))!=-1){
     if(System.nanoTime()>cutoff||bytes.size()+n>MAX_RESPONSE_BYTES)return failed();
     bytes.write(buffer,0,n);
    }
    String json=StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes.toByteArray())).toString().trim();
    if(json.length()<2||json.charAt(0)!='{'||json.charAt(json.length()-1)!='}')return failed();
    return new Result(status,json);
   }
  }catch(IOException|RuntimeException ignored){
   // No logging of headers, body, transport exceptions, or the owner code.
   return failed();
  }finally{if(conn!=null)conn.disconnect();}
 }
}
