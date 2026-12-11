package com.chaosstudio.loom;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.google.android.gms.auth.api.identity.AuthorizationClient;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Optional Android calendar client. The bearer token lives only in this live native WebView session. */
public final class LoomGoogleCalendarNative implements LoomGoogleCalendarHost {
 private static final String BRIDGE="LoomCalendarNative";
 private static final int FLOW_REQUEST=44, MAX_MESSAGE=12*1024;
 private static final long AUTH_MAX_AGE=45*60*1000L;
 private final Activity activity;
 private final WebView web;
 private final AuthorizationClient client;
 private final ExecutorService work=Executors.newSingleThreadExecutor();
 private boolean closed,busy;
 private int epoch;
 private String token,calendar,namespace,accountKey;
 private long tokenDeadline;
 private Pending authorization;
 private static final class Pending {
  final String id;final JavaScriptReplyProxy reply;final int epoch;
  Pending(String id,JavaScriptReplyProxy reply,int epoch){this.id=id;this.reply=reply;this.epoch=epoch;}
 }
 public static LoomGoogleCalendarHost attach(Activity activity,WebView web){
  if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)
    ||GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(activity)!=ConnectionResult.SUCCESS)return null;
  LoomGoogleCalendarNative adapter=new LoomGoogleCalendarNative(activity,web);
  WebViewCompat.addWebMessageListener(web,BRIDGE,Collections.singleton(LoomWebAssets.ORIGIN),adapter::message);
  return adapter;
 }
 private LoomGoogleCalendarNative(Activity activity,WebView web){
  this.activity=activity;this.web=web;this.client=Identity.getAuthorizationClient(activity);
 }
 private void message(WebView view,WebMessageCompat packet,Uri origin,boolean mainFrame,JavaScriptReplyProxy reply){
  if(closed||view!=web||activity.isDestroyed()||!mainFrame||origin==null
     ||!LoomWebAssets.ORIGIN.equals(origin.toString())||!LoomWebAssets.isHome(view.getUrl())
     ||packet.getType()!=WebMessageCompat.TYPE_STRING)return;
  String text=packet.getData();
  if(text==null||text.length()>MAX_MESSAGE)return;
  JSONObject json;
  try{json=new JSONObject(text);}catch(Exception invalid){return;}
  String id=LoomGoogleCalendarTransport.string(json,"id");
  if(id==null||!id.matches("calendar-[1-9][0-9]{0,12}"))return;
  String op=json.optString("op");
  if("disconnect".equals(op)){
   if(authorization!=null)answer(authorization.reply,authorization.id,499,null);
   epoch++;authorization=null;busy=false;
   clearSession(); // Google approval itself can be revoked separately without affecting app data.
   answer(reply,id,204,null);return;
  }
  if(busy){answer(reply,id,423,null);return;}
  if("authorize".equals(op)&&json.opt("interactive") instanceof Boolean){
   if(!activity.hasWindowFocus()){answer(reply,id,409,null);return;}
   authorize(id,reply,json.optBoolean("interactive"));return;
  }
  if("request".equals(op)){
   if(token==null||tokenDeadline<=SystemClock.elapsedRealtime()){clearSession();answer(reply,id,401,null);return;}
   LoomGoogleCalendarTransport.Request request=LoomGoogleCalendarTransport.request(json);
   if(request==null){answer(reply,id,400,null);return;}
   String type=request.route.kind;
   if(!("create-calendar".equals(type)||"verify-calendar".equals(type))
       &&(!request.route.calendar.equals(calendar)||(request.namespace!=null&&!request.namespace.equals(namespace)))){
    answer(reply,id,403,null);return;
   }
   if("create-calendar".equals(type)||"verify-calendar".equals(type)){calendar=null;namespace=null;}
   busy=true;int stamp=epoch;String current=token;
   work.execute(()->{
    LoomGoogleCalendarTransport.Result result=LoomGoogleCalendarTransport.run(request,current);
    activity.runOnUiThread(()->onRequest(stamp,id,reply,request,result));
   });
   return;
  }
  answer(reply,id,400,null);
 }
 private void authorize(String id,JavaScriptReplyProxy reply,boolean interactive){
  if(token!=null&&tokenDeadline>SystemClock.elapsedRealtime()){
   answer(reply,id,200,accountData());return;
  }
  clearSession();busy=true;
  Pending p=new Pending(id,reply,epoch);
  AuthorizationRequest request=AuthorizationRequest.builder()
    .setRequestedScopes(Collections.singletonList(new Scope(LoomGoogleCalendarPolicy.SCOPE))).build();
  try{
   client.authorize(request).addOnSuccessListener(result->{
    if(!same(p))return;
    if(result.hasResolution()){
     if(!interactive){finish(p,401);return;}
     PendingIntent intent=result.getPendingIntent();
     if(intent==null){finish(p,503);return;}
     authorization=p;
     try{activity.startIntentSenderForResult(intent.getIntentSender(),FLOW_REQUEST,null,0,0,0);}
     catch(Exception unavailable){finish(p,503);}
    }else accept(p,result);
   }).addOnFailureListener(error->finish(p,503));
  }catch(RuntimeException unavailable){finish(p,503);}
 }
 @Override public boolean onActivityResult(int request,int result,Intent intent){
  if(request!=FLOW_REQUEST)return false;
  Pending p=authorization;authorization=null;
  if(p==null||!same(p))return true;
  if(result!=Activity.RESULT_OK||intent==null){finish(p,499);return true;}
  try{accept(p,client.getAuthorizationResultFromIntent(intent));}
  catch(Exception failed){finish(p,503);}
  return true;
 }
 private boolean same(Pending p){return !closed&&!activity.isDestroyed()&&p.epoch==epoch;}
 private void accept(Pending p,AuthorizationResult result){
  if(!same(p))return;
  String obtained=result==null?null:result.getAccessToken();
  if(!LoomGoogleCalendarPolicy.token(obtained)||result.getGrantedScopes()==null||
     !Collections.singletonList(LoomGoogleCalendarPolicy.SCOPE).equals(result.getGrantedScopes())){finish(p,403);return;}
  token=obtained;tokenDeadline=SystemClock.elapsedRealtime()+AUTH_MAX_AGE;
  accountKey=providedAccountKey(result);
  busy=false;authorization=null;answer(p.reply,p.id,200,accountData());
 }
 private JSONObject accountData(){
  if(accountKey==null)return null;
  try{return new JSONObject().put("accountKey",accountKey);}
  catch(Exception invalid){return null;}
 }
 // The Calendar scope does not request a profile or OpenID. Only use a local hash
 // if Play Services already included an opaque ID; never ask it for an email address.
 private static String providedAccountKey(AuthorizationResult result){
  try{
   GoogleSignInAccount optional=result.toGoogleSignInAccount();
   String id=optional==null?null:optional.getId();
   if(id==null||!id.matches("[A-Za-z0-9._-]{1,128}"))return null;
   byte[] digest=MessageDigest.getInstance("SHA-256").digest(("loom-calendar-android-v1:"+id).getBytes(StandardCharsets.UTF_8));
   char[] alphabet="0123456789abcdef".toCharArray();
   StringBuilder out=new StringBuilder(64);
   for(byte b:digest){out.append(alphabet[(b>>4)&15]).append(alphabet[b&15]);}
   return out.toString();
  }catch(Exception unavailable){return null;}
 }
 private void finish(Pending p,int status){
  if(!same(p))return;
  busy=false;authorization=null;answer(p.reply,p.id,status,null);
 }
 private void onRequest(int stamp,String id,JavaScriptReplyProxy reply,LoomGoogleCalendarTransport.Request request,LoomGoogleCalendarTransport.Result result){
  if(closed||stamp!=epoch||activity.isDestroyed())return;
  busy=false;
  if(result.status==401)clearSession();
  String kind=request.route.kind;
  if(("verify-calendar".equals(kind)||"create-calendar".equals(kind))&&result.status>=200&&result.status<=299){
   String gId=LoomGoogleCalendarTransport.string(result.data,"id");
   String verified=LoomGoogleCalendarTransport.namespaceFor(LoomGoogleCalendarTransport.string(result.data,"description"));
   if(!LoomGoogleCalendarPolicy.calendarId(gId)||verified==null||
      (request.route.calendar!=null&&!request.route.calendar.equals(gId))||
      (request.namespace!=null&&!request.namespace.equals(verified))){
    calendar=null;namespace=null;answer(reply,id,409,null);return;
   }
   calendar=gId;namespace=verified;
  }
  answer(reply,id,result.status,result.data);
 }
 private void answer(JavaScriptReplyProxy reply,String id,int status,JSONObject data){
  if(closed||activity.isDestroyed()||!LoomWebAssets.isHome(web.getUrl()))return;
  try{
   JSONObject response=new JSONObject();response.put("id",id).put("status",status)
    .put("data",data==null?JSONObject.NULL:data);reply.postMessage(response.toString());
  }catch(Exception ignored){}
 }
 private void clearSession(){token=null;tokenDeadline=0;calendar=null;namespace=null;accountKey=null;}
 @Override public void close(){
  closed=true;epoch++;clearSession();authorization=null;
  work.shutdownNow();
  try{WebViewCompat.removeWebMessageListener(web,BRIDGE);}catch(RuntimeException ignored){}
 }
}
