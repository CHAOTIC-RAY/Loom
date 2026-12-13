package com.chaosstudio.loom;

import android.app.Activity;
import android.net.Uri;
import android.os.CancellationSignal;
import android.webkit.WebView;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.Timestamp;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.auth.GoogleAuthProvider;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FieldValue;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.FirebaseFirestoreException;
import com.google.firebase.firestore.FirebaseFirestoreSettings;
import com.google.firebase.firestore.MemoryCacheSettings;
import com.google.firebase.firestore.Source;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.Executor;
import org.json.JSONObject;

/** Optional SDK module. It never accepts plaintext, a passphrase, a provider token, or a caller-supplied endpoint. */
public final class LoomFirebaseBackup {
 private static FirebaseFirestore processStore;
 private static final String AUTO_UID = "automatic_backup_uid";
 private android.content.SharedPreferences automaticPreferences() {
  return activity.getSharedPreferences("loom_backup_session",android.content.Context.MODE_PRIVATE);
 }
 private boolean trustedBackupUser(FirebaseUser user,String uid) {
  if(user==null||uid==null||!uid.matches("[A-Za-z0-9_-]{1,128}")||!uid.equals(user.getUid()))return false;
  for(com.google.firebase.auth.UserInfo provider:user.getProviderData()){
   if("google.com".equals(provider.getProviderId()))return true;
  }
  return false;
 }
 private static final String AI_UID = "approved_ai_uid";
 private android.content.SharedPreferences aiPreferences() {
  return activity.getSharedPreferences("loom_approved_ai",android.content.Context.MODE_PRIVATE);
 }
 private boolean rememberAi(String uid) {
  return aiPreferences().edit().putString(AI_UID,uid).commit();
 }
 private boolean forgetAi() {return aiPreferences().edit().remove(AI_UID).commit();}
 private static final int MAX_REQUEST = 1_050_000;
 private static final int MAX_CIPHER = 983064;
 private final Activity activity;
 private final WebView web;
 private final FirebaseApp app;
 private final String webClientId;
 private final Executor ui;
 private final CredentialManager credentials;
 private FirebaseAuth auth;
 private FirebaseFirestore store;
 private CancellationSignal signIn;
 private boolean busy,closed;

 public static Runnable attach(Activity activity, WebView web) {
  if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return null;
  FirebaseApp app = FirebaseApp.initializeApp(activity);
  if (app == null) return null;
  FirebaseOptions c = app.getOptions();
  String project = c.getProjectId();
  int id = activity.getResources().getIdentifier("default_web_client_id","string",activity.getPackageName());
  if (id == 0 || project == null || !project.matches("[a-z][a-z0-9-]{4,28}[a-z0-9]")) return null;
  String webClientId = activity.getString(id);
  if (!webClientId.matches("[0-9]+-[a-zA-Z0-9_-]+\\.apps\\.googleusercontent\\.com")) return null;
  LoomFirebaseBackup controller = new LoomFirebaseBackup(activity, web, app, webClientId);
  WebViewCompat.addWebMessageListener(web, "LoomBackupNative", Collections.singleton(LoomWebAssets.ORIGIN),
   controller::message);
  return controller::close;
 }

 private LoomFirebaseBackup(Activity activity, WebView web, FirebaseApp app, String webClientId) {
  this.activity=activity; this.web=web; this.app=app; this.webClientId=webClientId;
  this.ui=activity::runOnUiThread;
  this.credentials=CredentialManager.create(activity);
 }

 private void message(WebView view, WebMessageCompat message, Uri origin, boolean mainFrame, JavaScriptReplyProxy reply) {
  if (closed || view != web || activity.isDestroyed() || !mainFrame || !LoomWebAssets.ORIGIN.equals(origin.toString()) ||
      !LoomWebAssets.isHome(view.getUrl()) || message.getType()!=WebMessageCompat.TYPE_STRING) return;
  String raw=message.getData();
  if (raw==null || raw.length()>MAX_REQUEST) return;
  JSONObject value;
  try { value=new JSONObject(raw); } catch (Exception ignored) { return; }
  String id=value.optString("id");
  if (!id.matches("backup-[1-9][0-9]{0,12}")) return;
  String op=value.optString("op");
  if (busy) { answer(reply,id,null,"native/busy"); return; }
  try {
   init("status".equals(op)?value.optString("resumeUid"):"");
   switch(op) {
    case "status": answer(reply,id,account(),null); return;
    case "signIn": openGoogle(id,reply); return;
    case "aiToken": aiToken(id,value.optString("uid"),reply); return;
    case "aiRemember":
     if (!sameUser(value.optString("uid")) || !rememberAi(value.optString("uid"))) {
      answer(reply,id,null,"native/failed"); return;
     }
     answer(reply,id,account(),null); return;
    case "aiForget":
     if (!forgetAi()) {answer(reply,id,null,"native/failed");return;}
     answer(reply,id,account(),null); return;
    case "rememberAutomaticSession":
     String keep=value.optString("uid");
     if(!trustedBackupUser(auth.getCurrentUser(),keep)||!automaticPreferences().edit().putString(AUTO_UID,keep).commit()){
      answer(reply,id,null,"native/failed");return;
     }
     answer(reply,id,account(),null);return;
    case "forgetAutomaticSession":
     if(!automaticPreferences().edit().remove(AUTO_UID).commit()){answer(reply,id,null,"native/failed");return;}
     answer(reply,id,account(),null);return;
    case "signOut":
     automaticPreferences().edit().remove(AUTO_UID).apply();
     auth.signOut();
     forgetAi();
     credentials.clearCredentialStateAsync(new ClearCredentialStateRequest(),null,ui,
      new CredentialManagerCallback<Void,androidx.credentials.exceptions.ClearCredentialException>() {
       @Override public void onResult(Void result) {}
       @Override public void onError(androidx.credentials.exceptions.ClearCredentialException ex) {}
      });
     answer(reply,id,account(),null); return;
    case "read": case "write": case "delete": data(value,op,id,reply); return;
    default: answer(reply,id,null,"native/failed");
   }
  } catch (Exception ignored) { busy=false; answer(reply,id,null,"native/failed"); }
 }

 private void init(String resumeUid) {
  if (auth!=null) return;
  if (processStore==null) {
   FirebaseFirestore database=FirebaseFirestore.getInstance(app);
   database.setFirestoreSettings(new FirebaseFirestoreSettings.Builder()
    .setLocalCacheSettings(MemoryCacheSettings.newBuilder().build()).build());
   processStore=database;
  }
  FirebaseAuth session=FirebaseAuth.getInstance(app);
  // Resume only a match from explicitly authorized automatic backup or the existing AI opt-in.
  FirebaseUser remembered=session.getCurrentUser();
  boolean backupOk=resumeUid.equals(automaticPreferences().getString(AUTO_UID,""))&&trustedBackupUser(remembered,resumeUid);
  if(!backupOk&&(remembered==null||!remembered.getUid().equals(aiPreferences().getString(AI_UID,null)))){
   session.signOut();forgetAi();
  }
  store=processStore; auth=session;
 }

 private JSONObject account() throws Exception {
  JSONObject out=new JSONObject().put("project",app.getOptions().getProjectId());
  FirebaseUser user=auth.getCurrentUser();
  if (user!=null) out.put("uid",user.getUid()).put("email",user.getEmail());
  return out;
 }

 private void aiToken(String id, String expectedUid, JavaScriptReplyProxy reply) {
  FirebaseUser user=auth.getCurrentUser();
  if(user==null||!user.getUid().equals(expectedUid)){answer(reply,id,null,"native/account-changed");return;}
  final String uid=user.getUid();
  user.getIdToken(false).addOnCompleteListener(ui,task->{
   if(!sameUser(uid)||!task.isSuccessful()||task.getResult()==null){answer(reply,id,null,"native/failed");return;}
   String token=task.getResult().getToken();
   if(token==null||token.length()>8192||!token.matches("[-A-Za-z0-9_]+\\.[-A-Za-z0-9_]+\\.[-A-Za-z0-9_]+")){answer(reply,id,null,"native/failed");return;}
   try{answer(reply,id,new JSONObject().put("token",token),null);}catch(Exception ignored){answer(reply,id,null,"native/failed");}
  });
 }
 private void openGoogle(String id, JavaScriptReplyProxy reply) {
  if (!activity.hasWindowFocus()) { answer(reply,id,null,"native/cancelled"); return; }
  GetCredentialRequest request=new GetCredentialRequest.Builder()
   .addCredentialOption(new GetSignInWithGoogleOption.Builder(webClientId).build()).build();
  busy=true;
  signIn=new CancellationSignal();
  credentials.getCredentialAsync(activity,request,signIn,ui,
   new CredentialManagerCallback<GetCredentialResponse,GetCredentialException>() {
    @Override public void onResult(GetCredentialResponse result) {
     try {
      if (closed || activity.isDestroyed()) {busy=false; return;}
      Credential item=result.getCredential();
      if (!(item instanceof CustomCredential) ||
          !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(item.getType()))
       throw new IllegalArgumentException();
      GoogleIdTokenCredential google=GoogleIdTokenCredential.createFrom(item.getData());
      auth.signInWithCredential(GoogleAuthProvider.getCredential(google.getIdToken(),null))
       .addOnCompleteListener(ui, task -> {
        busy=false; signIn=null;
        if (closed || activity.isDestroyed()) { if (task.isSuccessful()) auth.signOut(); return; }
        try { answer(reply,id,task.isSuccessful()?account():null,task.isSuccessful()?null:"native/failed"); }
        catch (Exception ignored) { answer(reply,id,null,"native/failed"); }
       });
     } catch (Exception ignored) { busy=false; signIn=null; answer(reply,id,null,"native/failed"); }
    }
    @Override public void onError(GetCredentialException error) {
     busy=false; signIn=null;
     answer(reply,id,null,error instanceof GetCredentialCancellationException ? "native/cancelled" :
      error instanceof NoCredentialException ? "native/no-credential" : "native/failed");
    }
   });
 }

 private void data(JSONObject request,String op,String id,JavaScriptReplyProxy reply) throws Exception {
  FirebaseUser user=auth.getCurrentUser();
  String uid=request.optString("uid");
  if (user==null || !user.getUid().equals(uid) || !uid.matches("[A-Za-z0-9_-]{1,128}"))
   {answer(reply,id,null,"native/failed");return;}
  DocumentReference ref=store.collection("loomCloudBackups").document(uid);
  if (request.has("role") && !request.isNull("role")) {
   String role=request.optString("role");
   if (!"publisher".equals(role) && !"reader".equals(role)) { answer(reply,id,null,"native/failed");return; }
   ref=ref.collection("loomCloudBackups").document(role);
  }
  final DocumentReference target=ref;
  if ("read".equals(op)) {
   busy=true;
   target.get(Source.SERVER).addOnCompleteListener(ui,task -> {
    busy=false;
    if (!sameUser(uid)) {answer(reply,id,null,"native/failed");return;}
    if (!task.isSuccessful()) {answer(reply,id,null,error(task.getException()));return;}
    try {answer(reply,id,envelope(task.getResult()),null);}
    catch (Exception ignored) {answer(reply,id,null,"native/failed");}
   });
   return;
  }
  if (!request.has("expectedSalt")) {answer(reply,id,null,"native/failed");return;}
  String expected=request.isNull("expectedSalt")?null:request.optString("expectedSalt");
  if (expected!=null && !expected.matches("[A-Za-z0-9+/]{22}==")) {answer(reply,id,null,"native/failed");return;}
  final Map<String,Object> sealed="write".equals(op)?sealed(request.optJSONObject("envelope")):null;
  if ("write".equals(op) && sealed==null) {answer(reply,id,null,"native/failed");return;}
  busy=true;
  store.<Boolean>runTransaction(tx -> {
   if (!sameUser(uid)) throw new FirebaseFirestoreException("Account changed",FirebaseFirestoreException.Code.PERMISSION_DENIED);
   DocumentSnapshot current=tx.get(target);
   if (current.exists()!=(expected!=null) || (current.exists() && !Objects.equals(expected,current.getString("salt")))) return false;
   if (sealed==null) tx.delete(target);
   else tx.set(target,sealed);
   return true;
  }).addOnCompleteListener(ui,task -> {
    busy=false;
    String failure=!sameUser(uid)?"native/failed":!task.isSuccessful()?error(task.getException()):
     Boolean.TRUE.equals(task.getResult())?null:"backup/conflict";
    answer(reply,id,null,failure);
  });
 }

 private boolean sameUser(String uid) {
  FirebaseUser user=auth.getCurrentUser();
  return user!=null&&uid.equals(user.getUid());
 }

 private static Map<String,Object> sealed(JSONObject object) {
  if (object==null||object.length()!=4||!Integer.valueOf(1).equals(object.opt("version"))) return null;
  String salt=object.optString("salt"), iv=object.optString("iv"), cipher=object.optString("ciphertext");
  if (!salt.matches("[A-Za-z0-9+/]{22}==") || !iv.matches("[A-Za-z0-9+/]{16}") ||
      cipher.length()<24 || cipher.length()>MAX_CIPHER || cipher.length()%4!=0 ||
      !cipher.matches("[A-Za-z0-9+/]+={0,2}")) return null;
  Map<String,Object> values=new HashMap<>();
  values.put("version",1L); values.put("salt",salt); values.put("iv",iv);
  values.put("ciphertext",cipher); values.put("updatedAt",FieldValue.serverTimestamp());
  return values;
 }

 private static JSONObject envelope(DocumentSnapshot snapshot) throws Exception {
  if (!snapshot.exists()) return null;
  JSONObject output=new JSONObject().put("version",snapshot.getLong("version"))
   .put("salt",snapshot.getString("salt")).put("iv",snapshot.getString("iv"))
   .put("ciphertext",snapshot.getString("ciphertext"));
  Timestamp updated=snapshot.getTimestamp("updatedAt");
  if (updated!=null) output.put("updatedAt",updated.toDate().getTime());
  return output;
 }

 private String error(Exception e) {
  if (e instanceof FirebaseFirestoreException) {
   FirebaseFirestoreException.Code code=((FirebaseFirestoreException)e).getCode();
   if (code==FirebaseFirestoreException.Code.UNAVAILABLE || code==FirebaseFirestoreException.Code.DEADLINE_EXCEEDED)
    return "unavailable";
   if (code==FirebaseFirestoreException.Code.ABORTED) return "backup/conflict";
  }
  return "native/failed";
 }

 private void close() {
  closed=true;
  if (signIn!=null) signIn.cancel();
  if(auth!=null){
   FirebaseUser current=auth.getCurrentUser();
   if(!trustedBackupUser(current,automaticPreferences().getString(AUTO_UID,""))&&(current==null||!current.getUid().equals(aiPreferences().getString(AI_UID,null)))){
    auth.signOut();forgetAi();
   }
  }
 }

 private void answer(JavaScriptReplyProxy reply,String id,JSONObject value,String error) {
  if (closed || activity.isDestroyed()) return;
  try {
   JSONObject data=new JSONObject().put("id",id).put("ok",error==null);
   if (error!=null) data.put("code",error);
   else data.put("value",value==null?JSONObject.NULL:value);
   reply.postMessage(data.toString());
  } catch (Exception ignored) {}
 }
}
