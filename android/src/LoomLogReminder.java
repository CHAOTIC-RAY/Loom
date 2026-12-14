package com.chaosstudio.loom;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.Collections;
import java.util.Map;

/** Discreet reminders, scheduled natively and never uploaded. */
public final class LoomLogReminder extends BroadcastReceiver {
 static final String OPEN="com.chaosstudio.loom.OPEN_LOG_REMINDER";
 private static final String FIRE="com.chaosstudio.loom.SHOW_LOG_REMINDER";
 private static final int ALARM=14101,TAP=14102,NOTICE=14103;
 private static SharedPreferences prefs(Context c){return c.getSharedPreferences("log-reminders",Context.MODE_PRIVATE);}
 private static PendingIntent alarm(Context c){
  return PendingIntent.getBroadcast(c,ALARM,new Intent(c,LoomLogReminder.class).setAction(FIRE),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
 }
 private static void cancelNotice(Context c){
  NotificationManager n=c.getSystemService(NotificationManager.class);
  if(n!=null)n.cancel(NOTICE);
 }
 static synchronized String sync(Context c,String role,String time,String day,int repeating,int skip,String dates){
  LocalDate today=LocalDate.now(),sourceDay=LogReminderSchedule.parseDay(day);
  int cycle="owner".equals(role)?LogReminderSchedule.OWNER_CYCLE:"partner".equals(role)?LogReminderSchedule.PARTNER_CYCLE:0;
  Map<LocalDate,Integer> plan=LogReminderSchedule.dates(dates,sourceDay,cycle);
  if(cycle==0||!today.equals(sourceDay)||DailyInsightSchedule.parse(time)==null||plan==null||
     (repeating&~LogReminderSchedule.REPEATING)!=0||(skip&~LogReminderSchedule.REPEATING)!=0)return "invalid";
  SharedPreferences p=prefs(c);
  boolean sameRole=role.equals(p.getString("role",""));
  int current=LogReminderSchedule.mask(today,repeating,sourceDay,skip,plan);
  if(repeating==0&&plan.isEmpty()){
   cancelNotice(c);
   if(!p.edit().remove("role").remove("time").remove("sourceDay").remove("dates").remove("repeating").remove("skip").remove("shownMask").commit())return "unavailable";
   return rearm(c,null)?"ok":"unavailable";
  }
  int shown=sameRole?p.getInt("shownMask",0)&current:0;
  if(shown!=p.getInt("shownMask",0)||shown==0)cancelNotice(c);
  if(!p.edit().putString("role",role).putString("time",time).putString("sourceDay",day).putString("dates",dates)
   .putInt("repeating",repeating).putInt("skip",skip).putInt("shownMask",shown).commit())return "unavailable";
  String block=LoomDailyInsightReminder.block(c);
  if(!"allowed".equals(block)){rearm(c,null);return block;}
  // An unchanged, already due alarm may be waiting on Android's idle policy.
  return rearm(c,sameRole?time:null)?"ok":"unavailable";
 }
 static synchronized int viewMask(Context c){
  SharedPreferences p=prefs(c);
  return LocalDate.now().toString().equals(p.getString("shownDay",""))?p.getInt("shownMask",0):0;
 }
 private static Map<LocalDate,Integer> readDates(SharedPreferences p){
  int allowed="partner".equals(p.getString("role",""))?LogReminderSchedule.PARTNER_CYCLE:LogReminderSchedule.OWNER_CYCLE;
  Map<LocalDate,Integer> result=LogReminderSchedule.dates(p.getString("dates",""),LogReminderSchedule.parseDay(p.getString("sourceDay","")),allowed);
  return result==null?Collections.emptyMap():result;
 }
 private static boolean rearm(Context c,String keepTime){
  SharedPreferences p=prefs(c);AlarmManager alarms=c.getSystemService(AlarmManager.class);
  if(alarms==null)return false;
  ZonedDateTime now=ZonedDateTime.now();LocalTime time=DailyInsightSchedule.parse(p.getString("time",""));
  Map<LocalDate,Integer> plan=readDates(p);
  LocalDate origin=LogReminderSchedule.parseDay(p.getString("sourceDay",""));
  int recurring=p.getInt("repeating",0),skip=p.getInt("skip",0);
  String role=p.getString("role","");
  String last=p.getString("last_"+role,"");
  if(time!=null&&"allowed".equals(LoomDailyInsightReminder.block(c))){
   LocalDate today=now.toLocalDate();
   long currentInstant=today.atTime(time).atZone(now.getZone()).toInstant().toEpochMilli();
   if(keepTime!=null&&keepTime.equals(p.getString("armedTime",""))&&currentInstant==p.getLong("trigger",0)&&
      DailyInsightSchedule.due(now,currentInstant,p.getString("triggerDay",""),last)&&
      LogReminderSchedule.mask(today,recurring,origin,skip,plan)!=0)return true;
   ZonedDateTime when=LogReminderSchedule.next(now,time,recurring,origin,skip,plan,last);
   if(when!=null){
    long trigger=when.toInstant().toEpochMilli();String day=when.toLocalDate().toString();
    if(trigger==p.getLong("trigger",0)&&day.equals(p.getString("triggerDay",""))&&role.equals(p.getString("triggerRole","")))return true;
    if(!p.edit().putLong("trigger",trigger).putString("triggerDay",day).putString("triggerRole",role)
     .putString("armedTime",time.toString()).commit())return false;
    try{alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,trigger,alarm(c));return true;}
    catch(RuntimeException unavailable){p.edit().remove("trigger").commit();return false;}
   }
  }
  alarms.cancel(alarm(c));
  return p.edit().remove("trigger").remove("triggerDay").remove("triggerRole").remove("armedTime").commit();
 }
 private static void show(Context c){
  NotificationManager manager=c.getSystemService(NotificationManager.class);
  NotificationChannel channel=new NotificationChannel(LoomDailyInsightReminder.CHANNEL,"Daily Loom reminders",NotificationManager.IMPORTANCE_DEFAULT);
  channel.setDescription("Optional daily reminder with no personal details");
  channel.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
  manager.createNotificationChannel(channel);
  Intent route=new Intent(c,Main.class).setAction(OPEN).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent open=PendingIntent.getActivity(c,TAP,route,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  manager.notify(NOTICE,new Notification.Builder(c,LoomDailyInsightReminder.CHANNEL).setContentTitle("Loom")
   .setContentText("Open Loom when you have a moment.").setSmallIcon(android.R.drawable.ic_dialog_info)
   .setVisibility(Notification.VISIBILITY_PRIVATE).setShowWhen(false).setContentIntent(open).setAutoCancel(true).build());
 }
 @Override public void onReceive(Context c,Intent intent){
  synchronized(LoomLogReminder.class){
   SharedPreferences p=prefs(c);String action=intent.getAction(),role=p.getString("role","");
   if(role.isEmpty())return;
   if(FIRE.equals(action)){
    ZonedDateTime now=ZonedDateTime.now();LocalDate today=now.toLocalDate();
    int mask=LogReminderSchedule.mask(today,p.getInt("repeating",0),LogReminderSchedule.parseDay(p.getString("sourceDay","")),p.getInt("skip",0),readDates(p));
    if(mask!=0&&role.equals(p.getString("triggerRole",""))&&DailyInsightSchedule.due(now,p.getLong("trigger",0),
       p.getString("triggerDay",""),p.getString("last_"+role,""))&&"allowed".equals(LoomDailyInsightReminder.block(c))&&
       p.edit().putString("last_"+role,today.toString()).putString("shownDay",today.toString()).putInt("shownMask",mask).commit()){
     try{show(c);}catch(SecurityException ignored){}
    }
   }else if(Intent.ACTION_TIMEZONE_CHANGED.equals(action)||Intent.ACTION_TIME_CHANGED.equals(action)){
    // Refresh date-specific predictions from the current journal next time Loom opens.
    p.edit().remove("dates").remove("shownMask").commit();cancelNotice(c);
   }else if(!Intent.ACTION_BOOT_COMPLETED.equals(action)&&!Intent.ACTION_MY_PACKAGE_REPLACED.equals(action))return;
   p.edit().remove("trigger").commit();rearm(c,null);
  }
 }
}
