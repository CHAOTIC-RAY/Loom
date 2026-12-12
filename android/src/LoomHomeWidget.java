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
import android.widget.RemoteViews;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.Arrays;

/** An opt-in launcher widget that reads only the latest local decorative scene. */
public final class LoomHomeWidget extends AppWidgetProvider {
 static final String OPEN="com.chaosstudio.loom.OPEN_HOME_WIDGET";

 private static ComponentName provider(Context c){return new ComponentName(c,LoomHomeWidget.class);}
 private static int rid(Context c,String type,String name){return c.getResources().getIdentifier(name,type,c.getPackageName());}
 private static AtomicFile snapshot(Context c){return new AtomicFile(new File(c.getNoBackupFilesDir(),"loom-home-widget.jpg"));}

 static synchronized boolean setScene(Context c,String dataUrl){
  if(dataUrl==null)return false;
  AtomicFile file=snapshot(c);
  if(dataUrl.isEmpty()){
   file.delete();refresh(c,null);return true;
  }
  Bitmap image=decode(LoomHomeWidgetPolicy.decode(dataUrl));
  if(image==null)return false;
  try{
   // Persist just pixels re-encoded by Android, never input bytes, EXIF or linked data.
   byte[] clean=flatten(image);
   if(clean==null)return false;
   byte[] old=read(file);
   if(!Arrays.equals(old,clean)){
    FileOutputStream output=null;
    try{
     output=file.startWrite();output.write(clean);file.finishWrite(output);
    }catch(IOException|RuntimeException error){
     if(output!=null)file.failWrite(output);
     return false;
    }
   }
   refresh(c,image);
   return true;
  }catch(RuntimeException invalid){return false;}
  finally{image.recycle();}
 }

 private static byte[] flatten(Bitmap image){
  ByteArrayOutputStream out=new ByteArrayOutputStream(16*1024);
  if(!image.compress(Bitmap.CompressFormat.JPEG,87,out))return null;
  if(out.size()>LoomHomeWidgetPolicy.MAX_BYTES){
   out.reset();if(!image.compress(Bitmap.CompressFormat.JPEG,68,out))return null;
  }
  byte[] clean=out.toByteArray();
  return LoomHomeWidgetPolicy.isBoundedJpeg(clean)?clean:null;
 }

 private static byte[] read(AtomicFile file){
  try{
   if(file.getBaseFile().length()>LoomHomeWidgetPolicy.MAX_BYTES)return null;
   byte[] bytes=file.readFully();
   return LoomHomeWidgetPolicy.isBoundedJpeg(bytes)?bytes:null;
  }catch(IOException|RuntimeException unavailable){return null;}
 }

 private static Bitmap decode(byte[] bytes){
  if(!LoomHomeWidgetPolicy.isBoundedJpeg(bytes))return null;
  try{
   BitmapFactory.Options info=new BitmapFactory.Options();
   info.inJustDecodeBounds=true;
   BitmapFactory.decodeByteArray(bytes,0,bytes.length,info);
   if(!LoomHomeWidgetPolicy.hasSupportedBounds(info.outMimeType,info.outWidth,info.outHeight))return null;
   info.inJustDecodeBounds=false;
   info.inPreferredConfig=Bitmap.Config.RGB_565;
   Bitmap image=BitmapFactory.decodeByteArray(bytes,0,bytes.length,info);
   if(image==null||LoomHomeWidgetPolicy.hasSupportedBounds(info.outMimeType,image.getWidth(),image.getHeight()))return image;
   image.recycle();return null;
  }catch(RuntimeException invalid){return null;}
 }

 private static void refresh(Context c,Bitmap image){
  try{
   AppWidgetManager m=AppWidgetManager.getInstance(c);
   if(m!=null)update(c,m,m.getAppWidgetIds(provider(c)),image);
  }catch(RuntimeException unavailable){}
 }

 private static void update(Context c,AppWidgetManager m,int[] ids,Bitmap image){
  if(ids==null||ids.length==0)return;
  RemoteViews v=new RemoteViews(c.getPackageName(),rid(c,"layout","loom_home_widget"));
  int art=rid(c,"id","loom_home_widget_image");
  if(image!=null)v.setImageViewBitmap(art,image);
  else v.setImageViewResource(art,rid(c,"drawable","loom_home_widget_preview"));
  // The click only opens Loom; the intent carries no scene bytes, IDs, or personal information.
  Intent intent=new Intent(c,Main.class).setAction(OPEN).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent open=PendingIntent.getActivity(c,0,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  v.setOnClickPendingIntent(rid(c,"id","loom_home_widget_root"),open);
  m.updateAppWidget(ids,v);
 }

 private static synchronized void display(Context c,AppWidgetManager m,int[] ids){
  Bitmap image=decode(read(snapshot(c)));
  try{update(c,m,ids,image);}catch(RuntimeException unavailable){}
  finally{if(image!=null)image.recycle();}
 }

 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){display(c,m,ids);}
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle options){display(c,m,new int[]{id});}
}
