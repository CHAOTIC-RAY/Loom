package com.chaosstudio.loom;

import android.animation.ValueAnimator;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.widget.RemoteViews;

/** Launcher-only ambient companion. No photos, partner association, recurring job, or network. */
public final class LoomCompanionWidget extends AppWidgetProvider {
 static boolean canPin(Context c){
  AppWidgetManager m=AppWidgetManager.getInstance(c);
  return m!=null&&m.isRequestPinAppWidgetSupported();
 }
 static boolean pin(Context c){
  if(!canPin(c))return false;
  try{return AppWidgetManager.getInstance(c).requestPinAppWidget(new ComponentName(c,LoomCompanionWidget.class),null,null);}
  catch(RuntimeException unavailable){return false;}
 }
 private static int rid(Context c,String type,String name){
  return c.getResources().getIdentifier(name,type,c.getPackageName());
 }
 private static void show(Context c,AppWidgetManager manager,int id){
  String layout=ValueAnimator.areAnimatorsEnabled()?"loom_companion_widget_animated":"loom_companion_widget_static";
  RemoteViews widget=new RemoteViews(c.getPackageName(),rid(c,"layout",layout));
  Intent intent=new Intent(c,Main.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
   .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent open=PendingIntent.getActivity(c,id,intent,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  widget.setOnClickPendingIntent(rid(c,"id","loom_companion_widget_root"),open);
  manager.updateAppWidget(id,widget);
 }
 @Override public void onUpdate(Context c,AppWidgetManager manager,int[] ids){
  for(int id:ids)show(c,manager,id);
 }
 @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager manager,int id,Bundle options){
  show(c,manager,id);
 }
}
