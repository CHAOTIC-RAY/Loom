package com.chaosstudio.loom;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

final class LoomGoogleCalendarTransport {
 static final String TITLE="Loom partner dates";
 private LoomGoogleCalendarTransport(){}
 static final class Request {
  final LoomGoogleCalendarPolicy.Route route;
  final byte[] json;
  final String namespace;
  Request(LoomGoogleCalendarPolicy.Route route,byte[] json,String namespace){this.route=route;this.json=json;this.namespace=namespace;}
 }
 static final class Result {
  final int status;final JSONObject data;
  Result(int status,JSONObject data){this.status=status;this.data=data;}
 }
 static Request request(JSONObject message){
  if(!keys(message,"id","op","method","path","query","body","etag"))return null;
  try{
   JSONObject query=message.optJSONObject("query");
   if(query==null&&message.has("query")&&!message.isNull("query"))return null;
   Map<String,String> params=new LinkedHashMap<>();
   if(query!=null){
    if(query.length()>6)return null;
    for(Iterator<String> it=query.keys();it.hasNext();){
     String key=it.next();Object value=query.opt(key);
     if(!(value instanceof String)||key.length()>30||((String)value).length()>1100)return null;
     params.put(key,(String)value);
    }
   }
   String etag=message.isNull("etag")?null:string(message,"etag");
   if(etag==null&&message.has("etag")&&!message.isNull("etag"))return null;
   LoomGoogleCalendarPolicy.Route route=LoomGoogleCalendarPolicy.route(string(message,"method"),string(message,"path"),params,etag);
   if(route==null)return null;
   JSONObject body=message.optJSONObject("body");
   if(body==null&&message.has("body")&&!message.isNull("body"))return null;
   String namespace=route.namespace;
   if("create-calendar".equals(route.kind)){
    String marker=string(body,"description");
    namespace=namespaceFor(marker);
    if(!keys(body,"summary","description")||!TITLE.equals(string(body,"summary"))||namespace==null)return null;
   }else if("insert".equals(route.kind)||"patch".equals(route.kind)){
    boolean insert="insert".equals(route.kind);
    if(!keys(body,"id","summary","start","end","recurrence","visibility","extendedProperties")||!"private".equals(string(body,"visibility")))return null;
    if(insert?!LoomGoogleCalendarPolicy.eventId(string(body,"id")):body.has("id"))return null;
    String summary=string(body,"summary");
    if(summary==null||summary.trim().isEmpty()||summary.codePointCount(0,summary.length())>80||summary.codePoints().anyMatch(c->c<32||c==127))return null;
    LocalDate start=date(body.optJSONObject("start")),end=date(body.optJSONObject("end"));
    if(start==null||end==null||!end.equals(start.plusDays(1)))return null;
    JSONArray recurrence=body.optJSONArray("recurrence");
    if(recurrence==null&&(body.has("recurrence")||!insert))return null;
    if(recurrence!=null&&(recurrence.length()>1||
       (recurrence.length()==1&&!matchesRule(recurrence.opt(0),start))))return null;
    JSONObject ext=body.optJSONObject("extendedProperties"), own=ext==null?null:ext.optJSONObject("private");
    namespace=string(own,LoomGoogleCalendarPolicy.PRIVATE_KEY);
    if(!keys(ext,"private")||!keys(own,LoomGoogleCalendarPolicy.PRIVATE_KEY)||!LoomGoogleCalendarPolicy.namespace(namespace))return null;
   }else if(body!=null)return null;
   byte[] encoded=body==null?null:body.toString().getBytes(StandardCharsets.UTF_8);
   if(encoded!=null&&encoded.length>LoomGoogleCalendarPolicy.MAX_BODY)return null;
   return new Request(route,encoded,namespace);
  }catch(RuntimeException invalid){return null;}
 }
 private static LocalDate date(JSONObject obj){
  String text=string(obj,"date");
  if(!keys(obj,"date")||text==null||!text.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))return null;
  LocalDate value=LocalDate.parse(text);
  return value.getYear()>=1900&&value.getYear()<=9999?value:null;
 }
 private static boolean matchesRule(Object rule,LocalDate start){
  if(!(rule instanceof String))return false;
  int d=start.getDayOfMonth(),m=start.getMonthValue();
  String month="RRULE:FREQ=MONTHLY;BYMONTHDAY="+d+(d>28?",-1;BYSETPOS=1":"");
  String year="RRULE:FREQ=YEARLY;BYMONTH="+m+";BYMONTHDAY="+(m==2&&d==29?-1:d);
  return "RRULE:FREQ=WEEKLY".equals(rule)||month.equals(rule)||year.equals(rule);
 }
 static String namespaceFor(String description){
  if(description==null||!description.startsWith(LoomGoogleCalendarPolicy.MARKER))return null;
  String s=description.substring(LoomGoogleCalendarPolicy.MARKER.length());
  return LoomGoogleCalendarPolicy.namespace(s)?s:null;
 }
 private static boolean keys(JSONObject o,String... allowed){
  if(o==null)return false;
  for(Iterator<String> it=o.keys();it.hasNext();){
   String key=it.next();boolean valid=false;
   for(String x:allowed)if(x.equals(key)){valid=true;break;}
   if(!valid)return false;
  }
  return true;
 }
 static String string(JSONObject o,String key){Object a=o==null?null:o.opt(key);return a instanceof String?(String)a:null;}
 static Result run(Request request,String token){
  if(request==null)return new Result(400,null);
  if(!LoomGoogleCalendarPolicy.token(token))return new Result(401,null);
  HttpsURLConnection https=null;
  try{
   LoomGoogleCalendarPolicy.Route route=request.route;
   https=(HttpsURLConnection)route.url.openConnection();
   https.setConnectTimeout(6000);https.setReadTimeout(6000);
   https.setUseCaches(false);https.setInstanceFollowRedirects(false);
   https.setRequestMethod(route.method);
   https.setRequestProperty("Authorization","Bearer "+token);
   https.setRequestProperty("Accept","application/json");
   https.setRequestProperty("Accept-Encoding","identity");
   if(route.etag!=null)https.setRequestProperty("If-Match",route.etag);
   if(request.json!=null){
    https.setDoOutput(true);https.setFixedLengthStreamingMode(request.json.length);
    https.setRequestProperty("Content-Type","application/json; charset=UTF-8");
    try(OutputStream output=https.getOutputStream()){output.write(request.json);}
   }
   int status=https.getResponseCode();
   if(status>=300&&status<=399)return new Result(502,null); // Never follow redirects with tokens or private date labels.
   if(status==204||status<200||status>299)return new Result(status,null);
   String type=https.getHeaderField("Content-Type");
   if(type==null||!("application/json".equalsIgnoreCase(type.split(";",2)[0].trim()))||
      https.getContentLengthLong()>route.maxBytes)return new Result(502,null);
   byte[] payload;
   try(InputStream in=https.getInputStream()){payload=bounded(in,route.maxBytes);}
   return new Result(status,new JSONObject(new String(payload,StandardCharsets.UTF_8)));
  }catch(Exception failed){return new Result(503,null);}
  finally{if(https!=null)https.disconnect();}
 }
 static byte[] bounded(InputStream in,int max) throws IOException {
  try(ByteArrayOutputStream out=new ByteArrayOutputStream()){
   byte[] chunk=new byte[4096];int read=0;
   long start=System.nanoTime(),total=0;
   while((read=in.read(chunk))!=-1){
    total+=read;
    if(total>max||(System.nanoTime()-start)>10_000_000_000L)throw new IOException("Calendar response exceeded bounds");
    out.write(chunk,0,read);
   }
   return out.toByteArray();
  }
 }
}
