package com.chaosstudio.loom;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

/** A device-only opt-in alert for a newly discovered official release. */
final class LoomUpdateAlerts {
 static final String CHANNEL="loom-app-updates";
 private static final int NOTIFICATION_ID=4313, INTENT_ID=4314;
 private final Context app;
 private final SharedPreferences prefs;
 LoomUpdateAlerts(Context app){this.app=app;this.prefs=app.getSharedPreferences("loom_update_alerts",Context.MODE_PRIVATE);}
 private NotificationManager manager(){return app.getSystemService(NotificationManager.class);}
 boolean enabled(){return prefs.getBoolean("enabled",false);}
 String permission(){
  if(Build.VERSION.SDK_INT>=33&&app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return "settings";
  NotificationManager manager=manager();if(manager==null||!manager.areNotificationsEnabled())return "settings";
  NotificationChannel channel=manager.getNotificationChannel(CHANNEL);
  return channel!=null&&channel.getImportance()==NotificationManager.IMPORTANCE_NONE?"channel":"allowed";
 }
 synchronized boolean setEnabled(boolean value){
  if(value&&!"allowed".equals(permission()))return false;
  if(!prefs.edit().putBoolean("enabled",value).commit())return false;
  if(!value){NotificationManager manager=manager();if(manager!=null)manager.cancel(NOTIFICATION_ID);}
  return true;
 }
 synchronized void announce(String version){
  if(!enabled()||version==null||!version.matches("[0-9]{1,4}\\.[0-9]{1,4}\\.[0-9]{1,6}")||
   version.equals(prefs.getString("last_version",""))||!"allowed".equals(permission()))return;
  NotificationManager manager=manager();if(manager==null)return;
  NotificationChannel channel=new NotificationChannel(CHANNEL,"Loom app updates",NotificationManager.IMPORTANCE_DEFAULT);
  channel.setDescription("Alerts for newer Loom releases, without any personal information.");
  manager.createNotificationChannel(channel);
  Intent launch=new Intent(app,Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
  PendingIntent pending=PendingIntent.getActivity(app,INTENT_ID,launch,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  try{
   manager.notify(NOTIFICATION_ID,new Notification.Builder(app,CHANNEL).setSmallIcon(android.R.drawable.stat_sys_download_done)
    .setContentTitle("Loom update available").setContentText("Version "+version+" is ready to download.").setContentIntent(pending).setAutoCancel(true).build());
   prefs.edit().putString("last_version",version).apply();
  }catch(SecurityException ignored){}
 }
}