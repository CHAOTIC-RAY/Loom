package com.chaosstudio.loom;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
public final class LoomGoogleCalendarPolicyTest {
 static void need(boolean ok){if(!ok)throw new AssertionError();}
 static final Map<String,String> EMPTY=Collections.emptyMap(), NO_SEND=Collections.singletonMap("sendUpdates","none");
 static final String ROOT="calendars/c_12345%40group.calendar.google.com", MID=ROOT+"/events",
  EVENT=MID+"/loom0123456789abcdef0123456789abcdef01234567", ETAG="\"123-abc\"";
 public static void main(String[] args){
  need(LoomGoogleCalendarPolicy.route("POST","calendars",EMPTY,null).url.toString().equals("https://www.googleapis.com/calendar/v3/calendars?fields=id%2Cdescription"));
  need(LoomGoogleCalendarPolicy.route("GET",ROOT,EMPTY,null)!=null);
  need(LoomGoogleCalendarPolicy.route("POST",MID,NO_SEND,null)!=null);
  need(LoomGoogleCalendarPolicy.route("PATCH",EVENT,NO_SEND,ETAG)!=null);
  need(LoomGoogleCalendarPolicy.route("DELETE",EVENT,NO_SEND,ETAG)!=null);
  need(LoomGoogleCalendarPolicy.route("DELETE",EVENT,NO_SEND,"*")==null);
  need(LoomGoogleCalendarPolicy.route("PATCH",EVENT,NO_SEND,"\"good\"\r\nX: attack")==null);
  need(LoomGoogleCalendarPolicy.route("POST",MID,Collections.singletonMap("sendUpdates","all"),null)==null);
  need(LoomGoogleCalendarPolicy.route("GET",ROOT+"/acl",EMPTY,null)==null);
  need(LoomGoogleCalendarPolicy.route("GET","calendars/primary/events",EMPTY,null)==null);
  need(LoomGoogleCalendarPolicy.route("GET","calendars/c_12345%2540group.calendar.google.com",EMPTY,null)==null);
  need(LoomGoogleCalendarPolicy.route("GET","calendars/c_12345%40group.calendar.google.com%2Fevents%3FshowDeleted",EMPTY,null)==null);
  need(LoomGoogleCalendarPolicy.route("GET","https://attacker.invalid/"+EVENT,EMPTY,null)==null);
  Map<String,String> list=new LinkedHashMap<>();
  list.put("fields",LoomGoogleCalendarPolicy.LIST_FIELDS);list.put("privateExtendedProperty","loomDatesSyncV1=4b16f947-ca23-4db8-8a8f-a3a4419f5fd3");
  list.put("showDeleted","false");list.put("singleEvents","false");list.put("maxResults","100");
  need(LoomGoogleCalendarPolicy.route("GET",MID,list,null).maxBytes==LoomGoogleCalendarPolicy.MAX_LIST_RESPONSE);
  list.put("pageToken","abc+=");need(LoomGoogleCalendarPolicy.route("GET",MID,list,null).url.toString().contains("pageToken=abc%2B%3D"));
  list.put("pageToken","abc?inject=true");need(LoomGoogleCalendarPolicy.route("GET",MID,list,null)==null);
  need(LoomGoogleCalendarPolicy.token("ya29.example-safe_token")&&!LoomGoogleCalendarPolicy.token("crlf\r\nexample-safe_token"));
  System.out.println("Bounded Google Calendar policy passed allowlist, injection, etag, scope and non-primary tests.");
 }
}
