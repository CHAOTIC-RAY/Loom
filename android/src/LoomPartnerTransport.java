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
 static final String PHOTOS_ENDPOINT="https://loom.chaoticstudio.workers.dev/api/partner-photos";
 static final String CLIPS_ENDPOINT="https://loom.chaoticstudio.workers.dev/api/partner-clips";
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
 private static final String PHOTO_ID="[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
 private static final int PHOTO_CIPHER_MAX=262166;
 static final int PHOTO_READ_CAP=PHOTO_CIPHER_MAX+512;
 static final int CLIP_CIPHER_MAX=415096;
 static final int CLIP_READ_CAP=CLIP_CIPHER_MAX+512;
 // Binary header + note + flattened 48 KiB JPEG, then base64url and scoped hint.
 private static final int ENCLOSURE_CIPHER_MAX=((2+2800+48*1024+16)*4+2)/3;
 private static final int ENCLOSURE_READ_CAP=ENCLOSURE_CIPHER_MAX+512;
 private static final String ENCLOSURE="photos-moment-enclosure-";
 private static boolean mediaWrite(String value,int cap){
  if(value==null||value.length()<64||value.length()>37+cap||value.charAt(36)!='.'||
    !value.substring(0,36).matches(PHOTO_ID)||(value.length()-37)%4==1)return false;
  for(int i=37;i<value.length();i++){
   char c=value.charAt(i);
   if(!(c>='a'&&c<='z'||c>='A'&&c<='Z'||c>='0'&&c<='9'||c=='-'||c=='_'))return false;
  }
  return true;
 }

 private static boolean enclosureWrite(String s){
  if(s==null||s.length()>ENCLOSURE_CIPHER_MAX+183||s.length()<37||s.charAt(36)!='.'||
    !s.substring(0,36).matches(PHOTO_ID))return false;
  int a=s.indexOf('.',37), b=a<0?-1:s.indexOf('.',a+1);
  if(a<0||b<0||a-37<24||a-37>128||(a-37)%4==1||b-a!=17||
     s.length()-b-1<24||s.length()-b-1>ENCLOSURE_CIPHER_MAX||(s.length()-b-1)%4==1)return false;
  for(int i=37;i<s.length();i++){
   if(i==a||i==b)continue;
   char c=s.charAt(i);
   if(!(c>='a'&&c<='z'||c>='A'&&c<='Z'||c>='0'&&c<='9'||c=='-'||c=='_'))return false;
  }
  return true;
 }
 static boolean allowed(String action,String slot,String owner,String iv,String ciphertext,boolean resumeOnly){
  if(action==null||!exact(slot,22))return false;
  switch(action){
   case "clips-list":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "clips-read":case "clips-ack":
    return exact(owner,43)&&empty(iv)&&ciphertext!=null&&ciphertext.length()==36&&ciphertext.matches(PHOTO_ID)&&!resumeOnly;
   case "clips-send":
    return exact(owner,43)&&exact(iv,16)&&mediaWrite(ciphertext,CLIP_CIPHER_MAX)&&ciphertext.length()>=107&&!resumeOnly;
   case ENCLOSURE+"list":case "photos-moment-list":case "photos-status":case "photos-enable":case "photos-disable":case "photos-list":
    return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "photos-init":return exact(owner,43)&&empty(iv)&&exact(ciphertext,43)&&!resumeOnly;
   case ENCLOSURE+"read":case ENCLOSURE+"ack":case "photos-moment-read":case "photos-moment-ack":case "photos-read":case "photos-ack":
    return exact(owner,43)&&empty(iv)&&ciphertext!=null&&ciphertext.length()==36&&ciphertext.matches(PHOTO_ID)&&!resumeOnly;
   case ENCLOSURE+"send":return exact(owner,43)&&exact(iv,16)&&enclosureWrite(ciphertext)&&!resumeOnly;
   case "photos-moment-send":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()<=4160&&
    ciphertext.matches(PHOTO_ID+"\\.(photo-reply|open-when|nudge)\\.[A-Za-z0-9_-]{24,4096}")&&!resumeOnly;
   case "photos-send":return exact(owner,43)&&exact(iv,16)&&mediaWrite(ciphertext,PHOTO_CIPHER_MAX)&&!resumeOnly;

   case "wishlist-read":case "book-index":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "wishlist-remove":return exact(owner,43)&&empty(iv)&&ciphertext!=null&&ciphertext.length()<=46&&
    ciphertext.matches(PHOTO_ID+"\\.[1-9][0-9]{0,8}")&&!resumeOnly;
   case "wishlist-toggle":case "wishlist-write":{
    boolean toggle=action.equals("wishlist-toggle");
    return exact(owner,43)&&exact(iv,16)&&!resumeOnly&&ciphertext!=null&&ciphertext.length()<=14047&&
     ciphertext.matches(PHOTO_ID+(toggle?"\\.[1-9][0-9]{0,8}\\.[A-Za-z0-9_-]{24,32}":"\\.(0|[1-9][0-9]{0,8})\\.[A-Za-z0-9_-]{24,14000}"))&&
     (ciphertext.length()-ciphertext.lastIndexOf('.')-1)%4!=1;
   }
   case "book-read":return exact(owner,43)&&empty(iv)&&ciphertext!=null&&ciphertext.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}\\.(owner|partner)")&&!resumeOnly;
   case "book-write":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()<=60021&&
    ciphertext.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}\\.[0-9]{1,9}\\.[A-Za-z0-9_-]{24,60000}")&&!resumeOnly;
   case "pets-read":case "pets-clear":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "pets-write":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()<=6100&&ciphertext.matches("[A-Za-z0-9_-]{24,6100}")&&!resumeOnly;
   case "pigment-read":case "quiz-read":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "quiz-submit":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()<=1035&&
    ciphertext.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}\\.[A-Za-z0-9_-]{24,1024}")&&!resumeOnly;
   case "pigment-submit":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()<=267&&
    ciphertext.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}\\.[A-Za-z0-9_-]{24,256}")&&!resumeOnly;
   case "mood-read":case "mood-clear":case "energy-read":case "energy-clear":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "mood-write":case "energy-write":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()<=640&&ciphertext.matches("[A-Za-z0-9_-]{24,640}")&&!resumeOnly;
   case "dates-markers-read":case "dates-markers-clear":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "dates-markers-set":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()<=10000&&
    ciphertext.matches("[A-Za-z0-9_-]{24,10000}")&&!resumeOnly;
   case "dates-init":return exact(owner,43)&&empty(iv)&&exact(ciphertext,43)&&!resumeOnly;
   case "shopping-read":case "dates-read":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "shopping-write":case "dates-write":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()<=60013&&
    ciphertext.matches("(0|[1-9][0-9]{0,11})\\.[A-Za-z0-9_-]{24,60000}")&&!resumeOnly;
   case "read":return empty(owner)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "revoke":return exact(owner,43)&&empty(iv)&&empty(ciphertext)&&!resumeOnly;
   case "publish":return exact(owner,43)&&exact(iv,16)&&ciphertext!=null&&ciphertext.length()>=24&&
    ciphertext.length()<=640&&ciphertext.matches("[A-Za-z0-9_-]+");
   default:return false;
  }
 }
 static boolean shareCode(String code){
  return code!=null&&(
   code.length()==72&&code.matches("loom1\\.[A-Za-z0-9_-]{22}\\.[A-Za-z0-9_-]{43}")||
   code.length()==141&&code.matches("loom2\\.[A-Za-z0-9_-]{16}\\.[A-Za-z0-9_-]{118}"));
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
   boolean clip=action.startsWith("clips-");
   conn=factory.open(new URL(clip?CLIPS_ENDPOINT:action.startsWith("photos-")?PHOTOS_ENDPOINT:ENDPOINT));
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
   if("wishlist-remove".equals(action)||"book-read".equals(action)||"dates-init".equals(action)||"shopping-write".equals(action)||"dates-write".equals(action)||"dates-markers-set".equals(action))body+=",\"ciphertext\":\""+ciphertext+"\"";
   // These actions use the same prevalidated encrypted envelope as the web relay.
   if("wishlist-write".equals(action)||"wishlist-toggle".equals(action)||"book-write".equals(action)||"energy-write".equals(action)||"mood-write".equals(action)||"quiz-submit".equals(action)||"pigment-submit".equals(action)||"pets-write".equals(action))
    body+=",\"iv\":\""+iv+"\",\"ciphertext\":\""+ciphertext+"\"";
   if("shopping-write".equals(action)||"dates-write".equals(action)||"dates-markers-set".equals(action))body+=",\"iv\":\""+iv+"\"";
   if((ENCLOSURE+"send").equals(action)||(ENCLOSURE+"read").equals(action)||(ENCLOSURE+"ack").equals(action)||"photos-moment-send".equals(action)||"photos-moment-read".equals(action)||"photos-moment-ack".equals(action)||"photos-init".equals(action)||"photos-read".equals(action)||"photos-ack".equals(action)||"photos-send".equals(action))
    body+=",\"ciphertext\":\""+ciphertext+"\"";
   if("photos-send".equals(action)||"photos-moment-send".equals(action)||(ENCLOSURE+"send").equals(action))body+=",\"iv\":\""+iv+"\"";
   int responseCap="photos-read".equals(action)?PHOTO_READ_CAP:"photos-moment-read".equals(action)?4608:(ENCLOSURE+"read").equals(action)?ENCLOSURE_READ_CAP:(action.startsWith("shopping-")||action.startsWith("dates-")||action.startsWith("book-")||action.startsWith("wishlist-"))?61024:action.startsWith("quiz-")?4096:action.startsWith("pets-")?12400:MAX_RESPONSE_BYTES;
   if(clip){
    conn.setRequestProperty("X-Loom-Clip-Slot",slot);
    conn.setRequestProperty("X-Loom-Clip-Token",owner);
    conn.setRequestProperty("X-Loom-Clip-Action",action);
    body="{";responseCap="clips-read".equals(action)?CLIP_READ_CAP:MAX_RESPONSE_BYTES;
    if("clips-read".equals(action)||"clips-ack".equals(action)||"clips-send".equals(action))
     body+="\"ciphertext\":\""+ciphertext+"\"";
    if("clips-send".equals(action))body+=",\"iv\":\""+iv+"\"";
   }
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
