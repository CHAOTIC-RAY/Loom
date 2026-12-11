package com.chaosstudio.loom;

import java.net.URL;
import java.net.URLEncoder;
import java.util.Map;
import java.util.TreeMap;

/** Builds the entire destination; callers cannot supply domains, raw queries or headers. */
final class LoomGoogleCalendarPolicy {
 static final String SCOPE="https://www.googleapis.com/auth/calendar.app.created";
 static final String MARKER="Loom partner dates (sync v1): ";
 static final String EVENT_FIELDS="id,summary,start(date),end(date),recurrence,etag,extendedProperties,recurringEventId,status,attendees,attachments,conferenceData";
 static final String LIST_FIELDS="nextPageToken,items("+EVENT_FIELDS+")";
 static final String PRIVATE_KEY="loomDatesSyncV1";
 static final int MAX_BODY=4096;
 static final int MAX_RESPONSE=32*1024, MAX_LIST_RESPONSE=256*1024;
 private static final String CALENDAR_ID="(?:[A-Za-z0-9._+-]|%2B){1,240}(@|%40)(?i:group[.]calendar[.]google[.]com)";
 private static final String EVENT_ID="loom[0-9a-f]{40}";
 private static final String UUID="[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
 private LoomGoogleCalendarPolicy(){}
 static boolean namespace(String s){return s!=null&&s.matches(UUID);}
 static boolean eventId(String s){return s!=null&&s.matches(EVENT_ID);}
 static boolean calendarId(String s){return s!=null&&s.matches(CALENDAR_ID);}
 static boolean token(String s){return s!=null&&s.length()>=12&&s.length()<=4096&&s.matches("[A-Za-z0-9._~+/-]+=*");}
 static final class Route {
  final String method,kind,calendar,event,etag,namespace;
  final URL url;
  final int maxBytes;
  Route(String method,String kind,String calendar,String event,String etag,String namespace,URL url){
   this.method=method;this.kind=kind;this.calendar=calendar;this.event=event;this.etag=etag;this.namespace=namespace;this.url=url;
   this.maxBytes="list".equals(kind)?MAX_LIST_RESPONSE:MAX_RESPONSE;
  }
 }
 static Route route(String method,String path,Map<String,String> params,String etag){
  if(method==null||path==null||path.length()>320||params==null||params.size()>6)return null;
  String[] items=path.split("/",-1);if(!"calendars".equals(items[0]))return null;
  String kind=null,calendar=null,event=null,namespace=null;
  TreeMap<String,String> q=new TreeMap<>();
  if(items.length>1){
   if(!calendarId(items[1]))return null;
   calendar=items[1].replace("%40","@").replace("%2B","+");
  }
  if(items.length==1&&"POST".equals(method)){kind="create-calendar";q.put("fields","id,description");}
  else if(items.length==2&&"GET".equals(method)){kind="verify-calendar";q.put("fields","id,description");}
  else if(items.length==3&&"events".equals(items[2])&&"GET".equals(method)){
   kind="list";
   if(!"false".equals(params.get("showDeleted"))||!"false".equals(params.get("singleEvents"))||
      !"100".equals(params.get("maxResults"))||!LIST_FIELDS.equals(params.get("fields")))return null;
   String marker=params.get("privateExtendedProperty");
   if(marker==null||!marker.startsWith(PRIVATE_KEY+"="))return null;
   namespace=marker.substring(PRIVATE_KEY.length()+1);
   if(!namespace(namespace))return null;
   String page=params.get("pageToken");
   if(page!=null&&!page.matches("[A-Za-z0-9=_+./-]{1,1024}"))return null;
   if(params.size()!=(page==null?5:6))return null;
   q.putAll(params);
  }else if(items.length==3&&"events".equals(items[2])&&"POST".equals(method)){
   kind="insert";q.put("sendUpdates","none");q.put("fields",EVENT_FIELDS);
  }else if(items.length==4&&"events".equals(items[2])&&eventId(items[3])){
   event=items[3];
   if("GET".equals(method)){kind="read-event";q.put("fields",EVENT_FIELDS);}
   else if("PATCH".equals(method)){kind="patch";q.put("sendUpdates","none");q.put("fields",EVENT_FIELDS);}
   else if("DELETE".equals(method)){kind="delete";q.put("sendUpdates","none");}
  }
  if(kind==null)return null;
  boolean writes="insert".equals(kind)||"patch".equals(kind)||"delete".equals(kind);
  if(writes){
   if(params.size()!=1||!"none".equals(params.get("sendUpdates")))return null;
  }else if(!"list".equals(kind)&&(!params.isEmpty()&&!(params.size()==1&&EVENT_FIELDS.equals(params.get("fields"))&&"read-event".equals(kind))))return null;
  if("patch".equals(kind)||"delete".equals(kind)){
   if(etag==null||!etag.matches("\"[!#-~]{1,162}\""))return null;
  }else if(etag!=null)return null;
  try{
   StringBuilder full=new StringBuilder("https://www.googleapis.com/calendar/v3/calendars");
   if(calendar!=null)full.append('/').append(URLEncoder.encode(calendar,"UTF-8"));
   if(items.length>=3)full.append("/events");
   if(event!=null)full.append('/').append(event);
   boolean start=true;
   for(Map.Entry<String,String> item:q.entrySet()){
    full.append(start?'?':'&').append(item.getKey()).append('=').append(URLEncoder.encode(item.getValue(),"UTF-8"));start=false;
   }
   return new Route(method,kind,calendar,event,etag,namespace,new URL(full.toString()));
  }catch(Exception invalid){return null;}
 }
}
