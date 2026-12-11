package com.chaosstudio.loom;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import java.time.LocalTime;
import java.time.ZonedDateTime;

/** On-device reminder; holds no account, connection, role, or insight data. */
public final class LoomDailyInsightReminder extends BroadcastReceiver {
 static final String CHANNEL="loom-daily-note";
 static final String OPEN="com.chaosstudio.loom.OPEN_DAILY_NOTE";
 private static final String FIRE="com.chaosstudio.loom.SHOW_DAILY_NOTE";
 private static final int ALARM_REQUEST=14001, OPEN_REQUEST=14002, NOTICE=14003;

 private static SharedPreferences prefs(Context c){
  return c.getSharedPreferences("daily-insight-reminder",Context.MODE_PRIVATE);
 }
 static String time(Context c){return prefs(c).getString("time","");}
 static String block(Context c){
  NotificationManager manager=c.getSystemService(NotificationManager.class);
  if(manager==null||!manager.areNotificationsEnabled()
   ||(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED))return "settings";
  NotificationChannel channel=manager.getNotificationChannel(CHANNEL);
  return channel!=null&&channel.getImportance()==NotificationManager.IMPORTANCE_NONE?"channel":"allowed";
 }
 private static PendingIntent alarm(Context c){
  return PendingIntent.getBroadcast(c,ALARM_REQUEST,new Intent(c,LoomDailyInsightReminder.class).setAction(FIRE),
   PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
 }
 static synchronized String enable(Context c,String value){
  if(DailyInsightSchedule.parse(value)==null)return "invalid";
  String block=block(c);
  if(!"allowed".equals(block))return block;
  if(!prefs(c).edit().putString("time",value).commit())return "unavailable";
  if(rearm(c))return "ok";
  disable(c);
  return "unavailable";
 }
 static synchronized boolean disable(Context c){
  if(!prefs(c).edit().remove("time").remove("trigger").remove("day").commit())return false;
  AlarmManager alarms=c.getSystemService(AlarmManager.class);
  NotificationManager notifications=c.getSystemService(NotificationManager.class);
  if(alarms!=null)alarms.cancel(alarm(c));
  if(notifications!=null)notifications.cancel(NOTICE);
  return true;
 }
 static synchronized boolean rearm(Context c){
  SharedPreferences p=prefs(c);
  LocalTime time=DailyInsightSchedule.parse(p.getString("time",""));
  if(time==null)return false;
  AlarmManager manager=c.getSystemService(AlarmManager.class);
  if(manager==null)return false;
  ZonedDateTime when=DailyInsightSchedule.next(ZonedDateTime.now(),time,p.getString("lastDay",""));
  long instant=when.toInstant().toEpochMilli();
  if(!p.edit().putLong("trigger",instant).putString("day",when.toLocalDate().toString()).commit())return false;
  try{manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,instant,alarm(c));return true;}
  catch(RuntimeException unavailable){return false;}
 }
 private static void show(Context c){
  NotificationManager manager=c.getSystemService(NotificationManager.class);
  NotificationChannel channel=new NotificationChannel(CHANNEL,"Daily Loom reminders",NotificationManager.IMPORTANCE_DEFAULT);
  channel.setDescription("Optional daily reminder with no personal details");
  channel.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
  manager.createNotificationChannel(channel);
  Intent route=new Intent(c,Main.class).setAction(OPEN)
   .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent open=PendingIntent.getActivity(c,OPEN_REQUEST,route,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  manager.notify(NOTICE,new Notification.Builder(c,CHANNEL).setContentTitle("Loom")
   .setContentText("Open Loom when you have a moment.").setSmallIcon(android.R.drawable.ic_dialog_info)
   .setVisibility(Notification.VISIBILITY_PRIVATE).setShowWhen(false).setContentIntent(open).setAutoCancel(true).build());
 }
 @Override public void onReceive(Context c,Intent i){
  synchronized(LoomDailyInsightReminder.class){
   if(time(c).isEmpty())return;
   String action=i.getAction();
   if(FIRE.equals(action)){
    SharedPreferences p=prefs(c);
    ZonedDateTime now=ZonedDateTime.now();
    if(DailyInsightSchedule.due(now,p.getLong("trigger",0),p.getString("day",""),p.getString("lastDay",""))
       &&"allowed".equals(block(c))
       &&p.edit().putString("lastDay",now.toLocalDate().toString()).commit()){
     // A permission or channel can be revoked between checking and posting.
     try{show(c);}catch(SecurityException ignored){}
    }
   }else if(!Intent.ACTION_BOOT_COMPLETED.equals(action)&&!Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
       &&!Intent.ACTION_TIME_CHANGED.equals(action)&&!Intent.ACTION_TIMEZONE_CHANGED.equals(action))return;
   rearm(c);
  }
 }
}
