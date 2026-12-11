package com.chaosstudio.loom;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import org.json.JSONArray;
import org.json.JSONObject;
public final class LoomGoogleCalendarTransportTest {
 static final String NS="4b16f947-ca23-4db8-8a8f-a3a4419f5fd3";
 static final String CAL="calendars/c_fictional9%40group.calendar.google.com/events";
 static final String ID="loom0123456789abcdef0123456789abcdef01234567";
 static void need(boolean ok){if(!ok)throw new AssertionError();}
 static JSONObject date(String day)throws Exception{return new JSONObject().put("date",day);}
 static JSONObject event()throws Exception{
  return new JSONObject().put("id",ID).put("summary","Tea together")
   .put("start",date("2028-02-29")).put("end",date("2028-03-01")).put("visibility","private")
   .put("extendedProperties",new JSONObject().put("private",new JSONObject().put("loomDatesSyncV1",NS)));
 }
 static JSONObject message(String method,String path,JSONObject body)throws Exception{
  return new JSONObject().put("id","calendar-41").put("op","request").put("method",method).put("path",path).put("body",body);
 }
 static JSONObject write(JSONObject body)throws Exception{return message("POST",CAL,body).put("query",new JSONObject().put("sendUpdates","none"));}
 public static void main(String[] args)throws Exception{
  need(LoomGoogleCalendarTransport.request(message("POST","calendars",new JSONObject().put("summary","Loom partner dates")
   .put("description","Loom partner dates (sync v1): "+NS)))!=null);
  need(LoomGoogleCalendarTransport.request(write(event()))!=null);
  need(LoomGoogleCalendarTransport.request(write(event().put("recurrence",new JSONArray().put("RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1"))))!=null);
  need(LoomGoogleCalendarTransport.request(write(event().put("attendees",new JSONArray())))==null);
  need(LoomGoogleCalendarTransport.request(write(event().put("description","private note")))==null);
  need(LoomGoogleCalendarTransport.request(write(event().put("location","private place")))==null);
  need(LoomGoogleCalendarTransport.request(write(event().put("start",new JSONObject().put("dateTime","2028-02-28T08:00:00Z"))))==null);
  need(LoomGoogleCalendarTransport.request(write(event().put("end",date("2028-03-02"))))==null);
  need(LoomGoogleCalendarTransport.request(write(event().put("visibility","public")))==null);
  need(LoomGoogleCalendarTransport.request(write(event().put("recurrence",new JSONArray().put("RRULE:FREQ=MINUTELY"))))==null);
  need(LoomGoogleCalendarTransport.request(write(event().put("extendedProperties",new JSONObject().put("shared",new JSONObject()))))==null);
  need(LoomGoogleCalendarTransport.request(write(event().put("summary","new\nline")))==null);
  JSONObject patch=event();patch.remove("id");patch.put("recurrence",new JSONArray());
  need(LoomGoogleCalendarTransport.request(message("PATCH",CAL+"/"+ID,patch).put("query",new JSONObject().put("sendUpdates","none"))
   .put("etag","\"etag-1\""))!=null);
  need(LoomGoogleCalendarTransport.bounded(new ByteArrayInputStream(new byte[1024]),1024).length==1024);
  try{LoomGoogleCalendarTransport.bounded(new ByteArrayInputStream(new byte[1025]),1024);throw new AssertionError();}
  catch(IOException expected){}
  System.out.println("Calendar request fixture tests passed: sandboxed title, app marker, all-day range, recurrence, and body/response bounds.");
 }
}
