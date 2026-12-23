package com.chaosstudio.loom;

import android.app.*;
import android.content.*;
import java.time.ZonedDateTime;

/** Re-arm one approximate daytime alarm at a time, in the device time zone. */
public final class LoomWaterReminder extends BroadcastReceiver {
 private static final int REQUEST=14301;
 private static final String FIRE="com.chaosstudio.loom.WATER_BREAK";
 private static SharedPreferences prefs(Context c){return c.getSharedPreferences("water-reminders",Context.MODE_PRIVATE);}
 static synchronized String set(Context c,int interval){
  if(interval<0||interval>4)return "invalid";
  AlarmManager alarms=c.getSystemService(AlarmManager.class);
  if(alarms==null)return "unavailable";
  PendingIntent pending=PendingIntent.getBroadcast(c,REQUEST,new Intent(c,LoomWaterReminder.class).setAction(FIRE),
   PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  if(interval==0||!"allowed".equals(LoomDailyInsightReminder.block(c))){
   alarms.cancel(pending);
   NotificationManager manager=c.getSystemService(NotificationManager.class);
   if(manager!=null)manager.cancel(REQUEST);
   prefs(c).edit().clear().apply();
   return interval==0?"ok":"permission";
  }
  ZonedDateTime now=ZonedDateTime.now(),next=now.withHour(8).withMinute(0).withSecond(0).withNano(0);
  while(!next.isAfter(now)){
   if(next.getHour()+interval>20){next=next.plusDays(1).withHour(8);break;}
   next=next.plusHours(interval);
  }
  long target=next.toInstant().toEpochMilli();
  try{
   alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,target,pending);
   prefs(c).edit().putInt("interval",interval).putLong("target",target).apply();
   return "ok";
  }catch(RuntimeException error){return "unavailable";}
 }
 @Override public void onReceive(Context c,Intent intent){
  synchronized(LoomWaterReminder.class){
   SharedPreferences p=prefs(c);int interval=p.getInt("interval",0);
   if(interval<1)return;
   long delay=System.currentTimeMillis()-p.getLong("target",0);
   if(FIRE.equals(intent.getAction())&&delay>=0&&delay<3600000&&"allowed".equals(LoomDailyInsightReminder.block(c))){
    NotificationManager manager=c.getSystemService(NotificationManager.class);
    manager.createNotificationChannel(new NotificationChannel(LoomDailyInsightReminder.CHANNEL,"Daily Loom reminders",NotificationManager.IMPORTANCE_DEFAULT));
    Intent launch=new Intent(c,Main.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
    PendingIntent open=PendingIntent.getActivity(c,REQUEST,launch,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    try{
     manager.notify(REQUEST,new Notification.Builder(c,LoomDailyInsightReminder.CHANNEL)
      .setContentTitle("Loom").setContentText("Time for a water break.").setSmallIcon(android.R.drawable.ic_dialog_info)
      .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(open).setAutoCancel(true).build());
    }catch(SecurityException ignored){}
   }
   set(c,interval);
  }
 }
}
