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

/** Exercises the full request/response contract without sending any traffic. */
public final class LoomAiPreviewTransportTest {
 private static final String CODE="aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789_-aBcDe";
 private static final String ORIGIN="https://loom.local";
 public static void main(String[] args){
  expect(CODE.length()==43);
  expect(LoomAiPreviewTransport.requestId("ai-37"));
  expect(!LoomAiPreviewTransport.requestId("ai-37');evil()"));
  expect(!LoomAiPreviewTransport.allowed(CODE+"a","capability",""));
  expect(!LoomAiPreviewTransport.allowed(CODE.replace('a','+'),"capability",""));
  expect(!LoomAiPreviewTransport.allowed(CODE,"capability","cycles"));
  expect(!LoomAiPreviewTransport.allowed(CODE,"reflection","cycles"));
  expect(!LoomAiPreviewTransport.allowed(CODE,"guide","pressure"));
  expect(!LoomAiPreviewTransport.allowed(CODE,"guide","my notes"));
  expect(!LoomAiPreviewTransport.allowed(CODE,"external","symptoms"));
  for(String topic:new String[]{"pressure","focus","next","worry","low","frustrated","positive","support","alone","feelings","general"})expect(LoomAiPreviewTransport.allowed(CODE,"reflection",topic));
  for(String topic:new String[]{"cycles","mood","pill","pcos","libido","symptoms"})expect(LoomAiPreviewTransport.allowed(CODE,"guide",topic));
  checkNoConnect("guide","https://other.test/path");
  Fixture capability=new Fixture(200,"{\"available\":true}");
  equal(LoomAiPreviewTransport.exchange(CODE,"capability","",capability),200,"{\"available\":true}");
  expect("GET".equals(capability.conn.getRequestMethod()));
  expect(capability.conn.sent.size()==0&&!capability.conn.getDoOutput());
  verifyHeaders(capability);
  Fixture guide=new Fixture(200,"{\"kind\":\"guide\"}");
  equal(LoomAiPreviewTransport.exchange(CODE,"guide","cycles",guide),200,"{\"kind\":\"guide\"}");
  expect("POST".equals(guide.conn.getRequestMethod())&&guide.conn.getDoOutput());
  expect("{\"mode\":\"guide\",\"topic\":\"cycles\",\"consent\":true}".equals(new String(guide.conn.sent.toByteArray(),StandardCharsets.UTF_8)));
  verifyHeaders(guide);
  Fixture reflection=new Fixture(200,"{\"kind\":\"reply\"}");
  equal(LoomAiPreviewTransport.exchange(CODE,"reflection","focus",reflection),200,"{\"kind\":\"reply\"}");
  expect("{\"mode\":\"reflection\",\"topic\":\"focus\",\"consent\":true}".equals(new String(reflection.conn.sent.toByteArray(),StandardCharsets.UTF_8)));
  Fixture publicFollowup=new Fixture(200,"{\"kind\":\"reply\"}");
  publicFollowup.endpoint=LoomAiPreviewTransport.FOLLOWUP_ENDPOINT;
  equal(LoomAiPreviewTransport.followup("support",publicFollowup),200,"{\"kind\":\"reply\"}");
  expect("POST".equals(publicFollowup.conn.getRequestMethod()));
  expect("{\"mode\":\"reflection\",\"topic\":\"support\",\"consent\":true}".equals(new String(publicFollowup.conn.sent.toByteArray(),StandardCharsets.UTF_8)));
  expect(ORIGIN.equals(publicFollowup.conn.getRequestProperty("Origin"))&&"1".equals(publicFollowup.conn.getRequestProperty("X-Loom-Native")));
  expect(publicFollowup.conn.getRequestProperty("Authorization")==null&&publicFollowup.conn.getRequestProperty("Cookie")==null);
  for(String bad:new String[]{null,"general","pcos","private real message","https://example.test"}){
   Fixture noConnect=new Fixture(200,"{}");
   equal(LoomAiPreviewTransport.followup(bad,noConnect),0,"{}");
   expect(noConnect.count==0);
  }
  Fixture draft=new Fixture(200,"{\"kind\":\"guide-draft\"}");draft.endpoint=LoomAiPreviewTransport.FOLLOWUP_ENDPOINT;
  equal(LoomAiPreviewTransport.guideDraft("contraception-effects",draft),200,"{\"kind\":\"guide-draft\"}");
  expect("{\"mode\":\"guide-draft\",\"topic\":\"contraception-effects\",\"consent\":true}".equals(new String(draft.conn.sent.toByteArray(),StandardCharsets.UTF_8)));
  expect(draft.conn.getRequestProperty("Authorization")==null&&draft.conn.getRequestProperty("Cookie")==null);
  Fixture privateDraft=new Fixture(200,"{}");
  equal(LoomAiPreviewTransport.guideDraft("Side effects of birth control",privateDraft),0,"{}");
  expect(privateDraft.count==0);
  Fixture forbidden=new Fixture(403,"{\"error\":\"unavailable\"}");
  equal(LoomAiPreviewTransport.exchange(CODE,"capability","",forbidden),403,"{\"error\":\"unavailable\"}");
  expect(forbidden.conn.errorRead);
  Fixture redirect=new Fixture(302,"{\"available\":true}");
  equal(LoomAiPreviewTransport.exchange(CODE,"capability","",redirect),0,"{}");
  expect(!redirect.conn.bodyRead&&!redirect.conn.getInstanceFollowRedirects()&&redirect.count==1);
  Fixture html=new Fixture(502,"<html>Error</html>");html.type="text/html";
  equal(LoomAiPreviewTransport.exchange(CODE,"capability","",html),0,"{}");
  Fixture large=new Fixture(200,"{}");large.declared=LoomAiPreviewTransport.MAX_RESPONSE_BYTES+1;
  equal(LoomAiPreviewTransport.exchange(CODE,"capability","",large),0,"{}");expect(!large.conn.bodyRead);
  Fixture unbounded=new Fixture(200,"{}");
  unbounded.contents=new byte[LoomAiPreviewTransport.MAX_RESPONSE_BYTES+512];Arrays.fill(unbounded.contents,(byte)' ');
  equal(LoomAiPreviewTransport.exchange(CODE,"capability","",unbounded),0,"{}");expect(unbounded.conn.bodyRead);
  Fixture invalidUtf8=new Fixture(200,"{}");invalidUtf8.contents=new byte[]{'{','"',(byte)0xC0,(byte)0xAF,'"',':','0','}'};
  equal(LoomAiPreviewTransport.exchange(CODE,"capability","",invalidUtf8),0,"{}");
  Fixture unavailable=new Fixture(200,"[]");
  equal(LoomAiPreviewTransport.exchange(CODE,"capability","",unavailable),0,"{}");
  CookieHandler prior=CookieHandler.getDefault();
  try{
   CookieHandler.setDefault(new CookieHandler(){
    @Override public Map<String,List<String>> get(URI uri,Map<String,List<String>> request){throw new AssertionError();}
    @Override public void put(URI uri,Map<String,List<String>> response){throw new AssertionError();}
   });
   checkNoConnect("capability","");
  }finally{CookieHandler.setDefault(prior);}
  System.out.println("Native Loom relay tests passed: fixed TLS URL, strict allowlists, no cookies/redirects, binary and oversized responses denied.");
 }
 private static void checkNoConnect(String mode,String topic){
  Fixture fixture=new Fixture(200,"{}");
  equal(LoomAiPreviewTransport.exchange(CODE,mode,topic,fixture),0,"{}");expect(fixture.count==0);
 }
 private static void verifyHeaders(Fixture f){
  expect(f.count==1&&f.conn.disconnected&&!f.conn.getInstanceFollowRedirects()&&!f.conn.getUseCaches());
  expect(f.conn.getConnectTimeout()>0&&f.conn.getReadTimeout()>0);
  expect(ORIGIN.equals(f.conn.getRequestProperty("Origin"))&&"1".equals(f.conn.getRequestProperty("X-Loom-Native")));
  expect(("Bearer "+CODE).equals(f.conn.getRequestProperty("Authorization")));
  expect(f.conn.getRequestProperty("Cookie")==null&&f.conn.getRequestProperty("Cookie2")==null);
 }
 private static void equal(LoomAiPreviewTransport.Result r,int status,String content){expect(r.status==status&&content.equals(r.json));}
 private static void expect(boolean ok){if(!ok)throw new AssertionError("Native AI relay contract");}
 private static final class Fixture implements LoomAiPreviewTransport.ConnectionFactory {
  int count,status;
  long declared=-1;
  byte[] contents;
  String type="application/json; charset=utf-8",endpoint=LoomAiPreviewTransport.ENDPOINT;
  Connection conn;
  Fixture(int status,String content){this.status=status;contents=content.getBytes(StandardCharsets.UTF_8);}
  @Override public HttpsURLConnection open(URL url){
   expect(endpoint.equals(url.toExternalForm()));
   count++;
   return conn=new Connection(url,this);
  }
 }
 private static final class Connection extends HttpsURLConnection {
  final Fixture f;
  final ByteArrayOutputStream sent=new ByteArrayOutputStream();
  boolean bodyRead,errorRead,disconnected;
  Connection(URL url,Fixture fixture){super(url);f=fixture;}
  @Override public OutputStream getOutputStream(){return sent;}
  @Override public InputStream getInputStream(){bodyRead=true;return new ByteArrayInputStream(f.contents);}
  @Override public InputStream getErrorStream(){errorRead=true;return new ByteArrayInputStream(f.contents);}
  @Override public int getResponseCode(){return f.status;}
  @Override public long getContentLengthLong(){return f.declared;}
  @Override public String getContentType(){return f.type;}
  @Override public void disconnect(){disconnected=true;}
  @Override public boolean usingProxy(){return false;}
  @Override public void connect(){}
  @Override public String getCipherSuite(){return null;}
  @Override public Certificate[] getLocalCertificates(){return null;}
  @Override public Certificate[] getServerCertificates(){return null;}
 }
}
