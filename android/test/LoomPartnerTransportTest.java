package com.chaosstudio.loom;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.CookieHandler;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.cert.Certificate;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import javax.net.ssl.HttpsURLConnection;

/** Full transport contract, with all network I/O replaced by a synthetic fixture. */
public final class LoomPartnerTransportTest {
 private static final String SLOT="abcdefghijklmnopqrstuv", OWNER=SLOT+"abcdefghijklmnopqrstu", IV="abcdefghijklmnop", BLOB="abcdefghij0123456789_-abcd";
 public static void main(String[] ignored){
  check(LoomPartnerTransport.shareCode("loom1."+SLOT+"."+OWNER));
  check(!LoomPartnerTransport.shareCode("loom1."+SLOT+"."+OWNER+"\n"));
  String invitation="loom2."+IV+"."+repeat('A',118);
  check(LoomPartnerTransport.shareCode(invitation));
  check(!LoomPartnerTransport.shareCode(invitation+"\n"));
  check(!LoomPartnerTransport.shareCode(invitation.replace("loom2","loom1")));
  Fixture read=new Fixture(200,"{\"snapshot\":null}");
  result(read,"read","","","",false,200,"{\"snapshot\":null}");
  check(read.body().equals("{\"action\":\"read\",\"slot\":\""+SLOT+"\"}"));
  verifyHeaders(read);
  Fixture publish=new Fixture(200,"{\"ok\":true}");
  result(publish,"publish",OWNER,IV,BLOB,true,200,"{\"ok\":true}");
  check(publish.body().equals("{\"action\":\"publish\",\"slot\":\""+SLOT+"\",\"owner\":\""+OWNER+"\",\"protocol\":2,\"iv\":\""+IV+"\",\"ciphertext\":\""+BLOB+"\",\"resumeOnly\":true}"));
  verifyHeaders(publish);
  Fixture revoke=new Fixture(200,"{\"ok\":true}");
  result(revoke,"revoke",OWNER,"","",false,200,"{\"ok\":true}");
  check(revoke.body().equals("{\"action\":\"revoke\",\"slot\":\""+SLOT+"\",\"owner\":\""+OWNER+"\"}"));
  Fixture dates=new Fixture(200,"{\"revision\":0,\"calendar\":null}");
  result(new Fixture(200,"{}"),"shopping-read",OWNER,"","",false,200,"{}");
  Fixture shopping=new Fixture(200,"{}");
  result(shopping,"shopping-write",OWNER,IV,"0."+BLOB,false,200,"{}");
  check(shopping.body().contains("\"iv\":\""+IV+"\"")&&shopping.body().contains("0."+BLOB));
  result(dates,"dates-read",OWNER,"","",false,200,"{\"revision\":0,\"calendar\":null}");
  check(dates.body().contains("\"owner\":\""+OWNER+"\""));
  Fixture initialized=new Fixture(200,"{\"ok\":true}");
  result(initialized,"dates-init",OWNER,"",OWNER,false,200,"{\"ok\":true}");
  check(initialized.body().contains("\"ciphertext\":\""+OWNER+"\""));
  Fixture written=new Fixture(200,"{\"ok\":true}");
  result(written,"dates-write",OWNER,IV,"0."+BLOB,false,200,"{\"ok\":true}");
  check(written.body().contains("\"ciphertext\":\"0."+BLOB+"\"")&&written.body().contains("\"iv\":\""+IV+"\""));
  Fixture markers=new Fixture(200,"{\"markers\":null}");
  result(markers,"dates-markers-read",OWNER,"","",false,200,"{\"markers\":null}");
  check(markers.body().contains("\"action\":\"dates-markers-read\""));
  check(LoomPartnerTransport.allowed("book-index",SLOT,OWNER,"","",false));
  String wish="0915a62a-e405-47c3-8e02-c90c60905eab";
  String large="{\"items\":[\""+new String(new char[4096]).replace('\0','a')+"\"]}";
  result(new Fixture(200,large),"wishlist-read",OWNER,"","",false,200,large);
  for(String action:new String[]{"wishlist-write","wishlist-toggle","wishlist-remove"}){
   Fixture response=new Fixture(200,large);
   boolean remove=action.equals("wishlist-remove");
   String packet=wish+(remove?".2":action.equals("wishlist-write")?".0."+BLOB:".1."+BLOB);
   result(response,action,OWNER,remove?"":IV,packet,false,200,large);
   check(response.body().contains("\"ciphertext\":\""+packet+"\""));
   check(response.body().contains("\"iv\":\""+IV+"\"")!=remove);
  }
  check(!LoomPartnerTransport.allowed("wishlist-remove",SLOT,OWNER,"",wish+".0",false));
  check(!LoomPartnerTransport.allowed("wishlist-toggle",SLOT,OWNER,IV,wish+".0."+BLOB,false));
  check(!LoomPartnerTransport.allowed("wishlist-write",SLOT,OWNER,IV,"plaintext",false));
  check(LoomPartnerTransport.allowed("book-read",SLOT,OWNER,"","2026-12-12.partner",false));
  check(LoomPartnerTransport.allowed("book-write",SLOT,OWNER,IV,"2026-12-12.0."+BLOB,false));
  check(!LoomPartnerTransport.allowed("book-write",SLOT,OWNER,IV,"2026-12-12.owner."+BLOB,false));
  check(LoomPartnerTransport.allowed("quiz-read",SLOT,OWNER,"","",false));
  check(LoomPartnerTransport.allowed("quiz-submit",SLOT,OWNER,IV,"2026-12-12."+BLOB,false));
  check(!LoomPartnerTransport.allowed("quiz-submit",SLOT,OWNER,IV,BLOB,false));
  check(LoomPartnerTransport.allowed("energy-read",SLOT,OWNER,"","",false));
  check(LoomPartnerTransport.allowed("energy-write",SLOT,OWNER,IV,BLOB,false));
  check(LoomPartnerTransport.allowed("energy-clear",SLOT,OWNER,"","",false));
  check(!LoomPartnerTransport.allowed("energy-clear",SLOT,OWNER,IV,BLOB,false));
  Fixture energyWrite=new Fixture(200,"{\"ok\":true}");
  result(energyWrite,"energy-write",OWNER,IV,BLOB,false,200,"{\"ok\":true}");
  verifyHeaders(energyWrite);
  check(energyWrite.body().equals("{\"action\":\"energy-write\",\"slot\":\""+SLOT+"\",\"owner\":\""+OWNER+"\",\"iv\":\""+IV+"\",\"ciphertext\":\""+BLOB+"\"}"));
  check(LoomPartnerTransport.allowed("mood-read",SLOT,OWNER,"","",false));
  check(LoomPartnerTransport.allowed("mood-clear",SLOT,OWNER,"","",false));
  check(LoomPartnerTransport.allowed("mood-write",SLOT,OWNER,IV,BLOB,false));
  check(!LoomPartnerTransport.allowed("mood-write",SLOT,OWNER,IV,"",false));
  check(!LoomPartnerTransport.allowed("mood-clear",SLOT,OWNER,IV,BLOB,false));
  Fixture moodWrite=new Fixture(200,"{\"mine\":null,\"theirs\":null}");
  result(moodWrite,"mood-write",OWNER,IV,BLOB,false,200,"{\"mine\":null,\"theirs\":null}");
  check(moodWrite.body().contains("\"action\":\"mood-write\"")&&moodWrite.body().contains("\"iv\":\""+IV+"\"")&&moodWrite.body().contains("\"ciphertext\":\""+BLOB+"\""));
  Fixture petWrite=new Fixture(200,"{\"mine\":null,\"theirs\":null}");
  result(petWrite,"pets-write",OWNER,IV,BLOB,false,200,"{\"mine\":null,\"theirs\":null}");
  check(petWrite.body().contains("\"iv\":\""+IV+"\"")&&petWrite.body().contains("\"ciphertext\":\""+BLOB+"\""));
  check(LoomPartnerTransport.allowed("pets-read",SLOT,OWNER,"","",false));
  check(LoomPartnerTransport.allowed("pets-clear",SLOT,OWNER,"","",false));
  check(!LoomPartnerTransport.allowed("pets-write",SLOT,OWNER,IV,"",false));
  check(!LoomPartnerTransport.allowed("pets-clear",SLOT,OWNER,IV,BLOB,false));
  Fixture quizSubmit=new Fixture(200,"{\"submitted\":true}");
  String quizBlob="2026-12-12."+BLOB;
  result(quizSubmit,"quiz-submit",OWNER,IV,quizBlob,false,200,"{\"submitted\":true}");
  verifyHeaders(quizSubmit);
  check(quizSubmit.body().equals("{\"action\":\"quiz-submit\",\"slot\":\""+SLOT+"\",\"owner\":\""+OWNER+"\",\"iv\":\""+IV+"\",\"ciphertext\":\""+quizBlob+"\"}"));
  check(LoomPartnerTransport.allowed("pigment-read",SLOT,OWNER,"","",false));
  check(!LoomPartnerTransport.allowed("pigment-submit",SLOT,OWNER,IV,"2026-12-12."+repeat('A',257),false));
  Fixture pigmentSubmit=new Fixture(200,"{\"submitted\":true}");
  result(pigmentSubmit,"pigment-submit",OWNER,IV,quizBlob,false,200,"{\"submitted\":true}");
  verifyHeaders(pigmentSubmit);
  check(pigmentSubmit.body().equals(quizSubmit.body().replace("quiz-submit","pigment-submit")));
  Fixture shared=new Fixture(200,"{\"ok\":true}");
  result(shared,"dates-markers-set",OWNER,IV,BLOB,false,200,"{\"ok\":true}");
  check(shared.body().contains("\"iv\":\""+IV+"\"")&&shared.body().contains("\"ciphertext\":\""+BLOB+"\""));
  Fixture clear=new Fixture(200,"{\"ok\":true}");
  result(clear,"dates-markers-clear",OWNER,"","",false,200,"{\"ok\":true}");
  check(!clear.body().contains("ciphertext"));
  String photoId="12345678-1234-4000-8000-123456789abc";
  Fixture sealedSend=new Fixture(200,"{\"ok\":true}");
  String sealed=photoId+"."+BLOB+"."+IV+"."+repeat('A',69300);
  check(!LoomPartnerTransport.allowed("photos-moment-enclosure-send",SLOT,OWNER,IV,sealed,false));
  sealed=photoId+"."+BLOB+"."+IV+"."+repeat('A',69294);
  result(sealedSend,"photos-moment-enclosure-send",OWNER,IV,sealed,false,200,"{\"ok\":true}");
  verifyHeaders(sealedSend);
  check(sealedSend.body().contains("\"ciphertext\":\""+sealed+"\"")&&sealedSend.body().contains("\"iv\":\""+IV+"\""));
  Fixture sealedRead=new Fixture(200,"{\"ciphertext\":\""+repeat('a',69500)+"\"}");
  result(sealedRead,"photos-moment-enclosure-read",OWNER,"",photoId,false,200,new String(sealedRead.data,StandardCharsets.UTF_8));
  result(new Fixture(200,"{\"ciphertext\":\""+repeat('a',70000)+"\"}"),"photos-moment-enclosure-read",OWNER,"",photoId,false,0,"{}");
  result(new Fixture(200,"{\"ciphertext\":\""+repeat('a',69500)+"\"}"),"photos-moment-read",OWNER,"",photoId,false,0,"{}");
  Fixture sealedAck=new Fixture(200,"{\"ok\":true}");
  result(sealedAck,"photos-moment-enclosure-ack",OWNER,"",photoId,false,200,"{\"ok\":true}");
  check(sealedAck.body().contains("\"ciphertext\":\""+photoId+"\"")&&!sealedAck.body().contains("\"iv\":"));
  check(LoomPartnerTransport.allowed("photos-moment-enclosure-list",SLOT,OWNER,"","",false));
  check(!LoomPartnerTransport.allowed("photos-moment-enclosure-send",SLOT,OWNER,IV,sealed+"/",false));
  check(!LoomPartnerTransport.allowed("photos-moment-send",SLOT,OWNER,IV,sealed,false));
  Fixture photoStatus=new Fixture(200,"{\"ready\":false}");
  result(photoStatus,"photos-status",OWNER,"","",false,200,"{\"ready\":false}");verifyHeaders(photoStatus);
  check(!photoStatus.body().contains("ciphertext"));
  Fixture photoSend=new Fixture(200,"{\"ok\":true}");
  String envelope=photoId+"."+repeat('A',262166);
  result(photoSend,"photos-send",OWNER,IV,envelope,false,200,"{\"ok\":true}");
  check(photoSend.body().contains("\"ciphertext\":\""+envelope+"\"")&&photoSend.body().contains("\"iv\":\""+IV+"\""));
  Fixture photoRead=new Fixture(200,"{\"ciphertext\":\""+repeat('a',262166)+"\"}");
  result(photoRead,"photos-read",OWNER,"",photoId,false,200,new String(photoRead.data,StandardCharsets.UTF_8));
  Fixture momentSend=new Fixture(200,"{\"ok\":true}");
  String momentPacket=photoId+".open-when."+BLOB;
  result(momentSend,"photos-moment-send",OWNER,IV,momentPacket,false,200,"{\"ok\":true}");
  verifyHeaders(momentSend);
  check(momentSend.body().contains("\"iv\":\""+IV+"\"")&&momentSend.body().contains("\"ciphertext\":\""+momentPacket+"\""));
  Fixture momentRead=new Fixture(200,"{\"envelope\":{\"iv\":\""+IV+"\",\"ciphertext\":\""+repeat('a',4096)+"\"}}");
  result(momentRead,"photos-moment-read",OWNER,"",photoId,false,200,new String(momentRead.data,StandardCharsets.UTF_8));
  Fixture momentInvalid=new Fixture(200,"{}");
  result(momentInvalid,"photos-moment-send",OWNER,IV,photoId+".url."+BLOB,false,0,"{}");
  result(momentInvalid,"photos-moment-send",OWNER,IV,photoId+".nudge."+repeat('a',4097),false,0,"{}");
  result(momentInvalid,"photos-moment-ack",OWNER,IV,photoId,false,0,"{}");
  Fixture photoOver=new Fixture(200,"{\"ciphertext\":\""+repeat('a',LoomPartnerTransport.PHOTO_READ_CAP)+"\"}");
  result(photoOver,"photos-read",OWNER,"",photoId,false,0,"{}");
  Fixture photoInvalid=new Fixture(200,"{}");
  result(photoInvalid,"photos-read",OWNER,"","https://bad.test",false,0,"{}");
  result(photoInvalid,"photos-read",OWNER,IV,photoId,false,0,"{}");
  result(photoInvalid,"photos-send",OWNER,IV,envelope+"xxx",false,0,"{}");
  result(photoInvalid,"photos-send",OWNER,IV,photoId+"."+repeat('a',30)+"/",false,0,"{}");
  result(photoInvalid,"photos-send",OWNER,IV,envelope,true,0,"{}");
  check(photoInvalid.count==0);

  Fixture clipSend=new Fixture(200,"{\"ok\":true}");
  String clipEnvelope=photoId+"."+repeat('A',LoomPartnerTransport.CLIP_CIPHER_MAX);
  result(clipSend,"clips-send",OWNER,IV,clipEnvelope,false,200,"{\"ok\":true}");verifyHeaders(clipSend);
  check(LoomPartnerTransport.CLIPS_ENDPOINT.equals(clipSend.conn.getURL().toExternalForm()));
  check("clips-send".equals(clipSend.conn.getRequestProperty("X-Loom-Clip-Action")));
  check(OWNER.equals(clipSend.conn.getRequestProperty("X-Loom-Clip-Token")));
  check(SLOT.equals(clipSend.conn.getRequestProperty("X-Loom-Clip-Slot")));
  check(!clipSend.body().contains(OWNER)&&clipSend.body().contains(clipEnvelope));
  Fixture clipRead=new Fixture(200,"{\"ciphertext\":\""+repeat('a',LoomPartnerTransport.CLIP_CIPHER_MAX)+"\"}");
  result(clipRead,"clips-read",OWNER,"",photoId,false,200,new String(clipRead.data,StandardCharsets.UTF_8));
  Fixture clipOver=new Fixture(200,"{\"ciphertext\":\""+repeat('a',LoomPartnerTransport.CLIP_READ_CAP)+"\"}");
  result(clipOver,"clips-read",OWNER,"",photoId,false,0,"{}");
  Fixture clipBad=new Fixture(200,"{}");
  result(clipBad,"clips-send",OWNER,IV,clipEnvelope+"aa",false,0,"{}");
  result(clipBad,"clips-ack",OWNER,"",photoId+"extra",false,0,"{}");
  check(clipBad.count==0);
  Fixture bad=new Fixture(200,"{}");
  result(bad,"read",OWNER,"","",false,0,"{}");
  result(bad,"read","","","",true,0,"{}");
  result(bad,"publish",OWNER,IV,"private entry with spaces",false,0,"{}");
  result(bad,"publish",OWNER,IV,new String(new char[641]).replace('\0','a'),false,0,"{}");
  result(bad,"https://somewhere.example",OWNER,IV,BLOB,true,0,"{}");
  result(bad,"revoke",OWNER,IV,BLOB,false,0,"{}");
  result(bad,"dates-write",OWNER,IV,BLOB,false,0,"{}");
  result(bad,"dates-write",OWNER,IV,"00."+BLOB,false,0,"{}");
  result(bad,"dates-read","","","",false,0,"{}");
  check(bad.count==0);
  Fixture expired=new Fixture(404,"{\"error\":\"not_found\"}");
  result(expired,"read","","","",false,404,"{\"error\":\"not_found\"}");check(expired.conn.opened);
  Fixture redirect=new Fixture(303,"{}");
  result(redirect,"read","","","",false,0,"{}");check(!redirect.conn.opened&&!redirect.conn.getInstanceFollowRedirects());
  Fixture error=new Fixture(502,"<html>Error</html>");error.type="text/html";
  result(error,"read","","","",false,0,"{}");check(!error.conn.opened);
  Fixture oversized=new Fixture(200,"{}");oversized.data=new byte[LoomPartnerTransport.MAX_RESPONSE_BYTES+1];Arrays.fill(oversized.data,(byte)'x');
  result(oversized,"read","","","",false,0,"{}");check(oversized.conn.opened);
  Fixture invalid=new Fixture(200,"{}");invalid.data=new byte[]{'{',(byte)0xC0,(byte)0x80,'}'};
  result(invalid,"read","","","",false,0,"{}");
  CookieHandler prior=CookieHandler.getDefault();
  try{
   CookieHandler.setDefault(new CookieHandler(){
    @Override public Map<String,List<String>> get(URI uri,Map<String,List<String>> req){throw new AssertionError();}
    @Override public void put(URI uri,Map<String,List<String>> resp){throw new AssertionError();}
   });
   result(bad,"read","","","",false,0,"{}");check(bad.count==0);
  }finally{CookieHandler.setDefault(prior);}
  System.out.println("Native partner relay passed: fixed TLS URL, encrypted bounded fields, no cookies or redirects, and bounded JSON results.");
 }
 private static void result(Fixture f,String action,String owner,String iv,String blob,boolean resume,int code,String json){
  LoomPartnerTransport.Result r=LoomPartnerTransport.exchange(action,SLOT,owner,iv,blob,resume,f);
  check(r.status==code&&json.equals(r.json));
 }
 private static void verifyHeaders(Fixture f){
  check(f.count==1&&f.conn.closed&&f.conn.getDoOutput()&&!f.conn.getInstanceFollowRedirects()&&!f.conn.getUseCaches());
  check(f.conn.getConnectTimeout()>0&&f.conn.getReadTimeout()>0);
  check("POST".equals(f.conn.getRequestMethod())&&"https://loom.local".equals(f.conn.getRequestProperty("Origin")));
  check("1".equals(f.conn.getRequestProperty("X-Loom-Native"))&&"application/json".equals(f.conn.getRequestProperty("Accept")));
  for(String name:new String[]{"Cookie","Cookie2","Authorization","Sec-Fetch-Site","Referer"})check(f.conn.getRequestProperty(name)==null);
 }
 private static String repeat(char c,int size){char[] chars=new char[size];Arrays.fill(chars,c);return new String(chars);}
 private static void check(boolean ok){if(!ok)throw new AssertionError("Native partner relay contract");}
 private static final class Fixture implements LoomPartnerTransport.ConnectionFactory {
  final int status;
  int count;
  String type="application/json; charset=utf-8";
  byte[] data;
  Connection conn;
  Fixture(int code,String body){status=code;data=body.getBytes(StandardCharsets.UTF_8);}
  @Override public HttpsURLConnection open(URL url){
   check(LoomPartnerTransport.ENDPOINT.equals(url.toExternalForm())||LoomPartnerTransport.PHOTOS_ENDPOINT.equals(url.toExternalForm())||LoomPartnerTransport.CLIPS_ENDPOINT.equals(url.toExternalForm()));count++;return conn=new Connection(url,this);
  }
  String body(){return new String(conn.body.toByteArray(),StandardCharsets.UTF_8);}
 }
 private static final class Connection extends HttpsURLConnection {
  final Fixture fixture;
  final ByteArrayOutputStream body=new ByteArrayOutputStream();
  boolean opened,closed;
  Connection(URL url,Fixture f){super(url);fixture=f;}
  @Override public InputStream getInputStream(){opened=true;return new ByteArrayInputStream(fixture.data);}
  @Override public InputStream getErrorStream(){return getInputStream();}
  @Override public OutputStream getOutputStream(){return body;}
  @Override public int getResponseCode(){return fixture.status;}
  @Override public String getContentType(){return fixture.type;}
  @Override public void disconnect(){closed=true;}
  @Override public boolean usingProxy(){return false;}
  @Override public void connect(){}
  @Override public String getCipherSuite(){return null;}
  @Override public Certificate[] getLocalCertificates(){return null;}
  @Override public Certificate[] getServerCertificates(){return null;}
 }
}
