package com.chaosstudio.loom;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Bundle;
import android.util.AtomicFile;
import android.util.Base64;
import android.view.View;
import android.widget.RemoteViews;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** This widget never accesses Loom's network, keys, journal, or full-quality memory photos. */
public abstract class LoomPartnerMemoryWidget extends AppWidgetProvider {
 static final String OPEN="com.chaosstudio.loom.OPEN_PARTNER_MEMORY";
 static final String OPEN_PHOTO="com.chaosstudio.loom.OPEN_PARTNER_MEMORY_PHOTO";
 static final String OPEN_NUDGE="com.chaosstudio.loom.OPEN_PARTNER_NUDGE";
 static final int MAX_INPUT=120*1024, MAX_SIDE=512, RENDER_SIDE=320;
 private static final int MAX_ENCODED=((MAX_INPUT+2)/3)*4;
 public static final class Polaroid extends LoomPartnerMemoryWidget {
  @Override String style(){return "polaroid";}
 }
 public static final class Film extends LoomPartnerMemoryWidget {
  @Override String style(){return "film";}
 }
 public static final class Pixel extends LoomPartnerMemoryWidget {
  @Override String style(){return "pixel";}
 }
 abstract String style();
 private static Class<?> provider(String style){
  switch(style==null?"":style){
   case "polaroid":return Polaroid.class;
   case "film":return Film.class;
   case "pixel":return Pixel.class;
   default:return null;
  }
 }
 private static AtomicFile thumbnail(Context context){
  // Not exported, not in MediaStore and never backed up.
  return new AtomicFile(new File(context.getNoBackupFilesDir(),"partner-memory-widget.jpg"));
 }
 private static int rid(Context c,String type,String name){
  return c.getResources().getIdentifier(name,type,c.getPackageName());
 }
 static boolean canPin(Context c){
  AppWidgetManager m=AppWidgetManager.getInstance(c);
  return m!=null&&m.isRequestPinAppWidgetSupported();
 }
 static boolean isInstalled(Context c){
  AppWidgetManager m=AppWidgetManager.getInstance(c);
  if(m==null)return false;
  for(String style:new String[]{"polaroid","film","pixel"})
   if(m.getAppWidgetIds(new ComponentName(c,provider(style))).length>0)return true;
  return false;
 }
 static boolean requestPin(Context c,String style){
  Class<?> type=provider(style);
  if(type==null||!canPin(c))return false;
  try{return AppWidgetManager.getInstance(c).requestPinAppWidget(new ComponentName(c,type),null,null);}
  catch(RuntimeException unavailable){return false;}
 }
 static synchronized boolean setPhoto(Context c,String text){
  if(text==null||text.length()>MAX_ENCODED)return false;
  if(text.isEmpty()){
   thumbnail(c).delete();
   refresh(c,null);
   return true;
  }
  if(!isInstalled(c))return false;
  Bitmap image=decode(text);
  if(image==null)return false;
  AtomicFile file=thumbnail(c);
  FileOutputStream out=null;
  try{
   out=file.startWrite();
   // Re-encode bounded pixels only; no EXIF, original bytes, or location.
   if(!image.compress(Bitmap.CompressFormat.JPEG,87,out))throw new IOException("JPEG encoding failed");
   file.finishWrite(out);
  }catch(IOException|RuntimeException error){
   if(out!=null)file.failWrite(out);
   return false;
  }
  refresh(c,image);
  return true;
 }
 private static Bitmap decode(String data){
  if(data==null||data.length()>MAX_ENCODED||data.isEmpty())return null;
  byte[] b;
  try{b=Base64.decode(data,Base64.NO_WRAP);}catch(IllegalArgumentException invalid){return null;}
  return decodeBytes(b);
 }
 private static Bitmap decodeBytes(byte[] b){
  if(b==null||b.length<12||b.length>MAX_INPUT||(b[0]&255)!=255||(b[1]&255)!=216||(b[2]&255)!=255)return null;
  BitmapFactory.Options options=new BitmapFactory.Options();
  options.inJustDecodeBounds=true;
  BitmapFactory.decodeByteArray(b,0,b.length,options);
  if(!"image/jpeg".equals(options.outMimeType)||options.outWidth<=0||options.outHeight<=0
    ||options.outWidth>MAX_SIDE||options.outHeight>MAX_SIDE)return null;
  options.inJustDecodeBounds=false;
  Bitmap original=BitmapFactory.decodeByteArray(b,0,b.length,options);
  if(original==null)return null;
  int side=Math.max(original.getWidth(),original.getHeight());
  if(side<=RENDER_SIDE)return original;
  Bitmap fit=Bitmap.createScaledBitmap(original,
   Math.max(1,(original.getWidth()*RENDER_SIDE)/side),
   Math.max(1,(original.getHeight()*RENDER_SIDE)/side),true);
  if(fit!=original)original.recycle();
  return fit;
 }
 private static Bitmap current(Context c){
  try{
   AtomicFile f=thumbnail(c);
   if(f.getBaseFile().length()>MAX_INPUT)return null;
   return decodeBytes(f.readFully());
  }catch(IOException|RuntimeException unavailable){return null;}
 }
 private static void refresh(Context c,Bitmap image){
  AppWidgetManager m=AppWidgetManager.getInstance(c);if(m==null)return;
  for(String style:new String[]{"polaroid","film","pixel"}){
   int[] ids=m.getAppWidgetIds(new ComponentName(c,provider(style)));
   for(int id:ids)update(c,m,style,id,image);
  }
 }
 private static void update(Context c,AppWidgetManager m,String style,int id,Bitmap image){
  RemoteViews v=new RemoteViews(c.getPackageName(),rid(c,"layout","partner_memory_widget_"+style));
  int photo=rid(c,"id","partner_memory_widget_photo");
  int empty=rid(c,"id","partner_memory_widget_empty");
  v.setViewVisibility(photo,image==null?View.GONE:View.VISIBLE);
  v.setViewVisibility(empty,image==null?View.VISIBLE:View.GONE);
  if(image!=null)v.setImageViewBitmap(photo,image);
  Intent into=new Intent(c,Main.class).setAction(OPEN).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent open=PendingIntent.getActivity(c,id,into,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  v.setOnClickPendingIntent(rid(c,"id","partner_memory_widget_root"),open);
  if("polaroid".equals(style))v.setOnClickPendingIntent(rid(c,"id","partner_memory_widget_camera"),open);
  if(image!=null){
   Intent detail=new Intent(c,Main.class).setAction(OPEN_PHOTO).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
   PendingIntent openPhoto=PendingIntent.getActivity(c,id,detail,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
   v.setOnClickPendingIntent(photo,openPhoto);
  }else v.setOnClickPendingIntent(photo,open);
  int nudge=rid(c,"id","partner_memory_widget_nudge");
  if(nudge!=0){
   // No connection identity, code, or key is attached. This click only opens Loom.
   Intent compose=new Intent(c,Main.class).setAction(OPEN_NUDGE).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
   PendingIntent openNudge=PendingIntent.getActivity(c,id,compose,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
   v.setOnClickPendingIntent(nudge,openNudge);
  }
  m.updateAppWidget(id,v);
 }
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){
  Bitmap image=current(c);
  for(int id:ids)update(c,m,style(),id,image);
 }
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){
  update(c,m,style(),id,current(c));
 }
 @Override public void onDisabled(Context c){
  if(!isInstalled(c))thumbnail(c).delete();
 }
}
