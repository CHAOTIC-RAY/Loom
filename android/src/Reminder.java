package com.chaosstudio.loom;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import java.util.Calendar;

public final class Reminder extends BroadcastReceiver {
 private static final String ACTION="com.chaosstudio.loom.REMINDER";
 static final String CHANNEL="loom-private";
 static String notificationBlock(Context c){
  NotificationManager n=c.getSystemService(NotificationManager.class);
  if(n==null||!n.areNotificationsEnabled()||(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED))return "settings";
  NotificationChannel channel=n.getNotificationChannel(CHANNEL);
  return channel!=null&&channel.getImportance()==NotificationManager.IMPORTANCE_NONE?"channel":"allowed";
 }
 static boolean allowed(Context c){return "allowed".equals(notificationBlock(c));}
 static String time(Context c){return c.getSharedPreferences("reminder",Context.MODE_PRIVATE).getString("time",null);}
 private static String day(Calendar day){return String.format(java.util.Locale.ROOT,"%04d-%02d-%02d",day.get(Calendar.YEAR),day.get(Calendar.MONTH)+1,day.get(Calendar.DAY_OF_MONTH));}
 private static String doseDate(Context c){return c.getSharedPreferences("reminder",Context.MODE_PRIVATE).getString("doseDate","");}
 static void doseDate(Context c,String date){if(date.equals(doseDate(c)))return;c.getSharedPreferences("reminder",Context.MODE_PRIVATE).edit().putString("doseDate",date).commit();if(date.equals(day(Calendar.getInstance())))c.getSystemService(NotificationManager.class).cancel(23);schedule(c);}
 static void store(Context c,String time){c.getSharedPreferences("reminder",Context.MODE_PRIVATE).edit().putString("time",time).commit();schedule(c);}
 static PendingIntent pending(Context c){return PendingIntent.getBroadcast(c,17,new Intent(c,Reminder.class).setAction(ACTION),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);}
 static void cancel(Context c){c.getSharedPreferences("reminder",Context.MODE_PRIVATE).edit().remove("time").commit();c.getSystemService(AlarmManager.class).cancel(pending(c));c.getSystemService(NotificationManager.class).cancel(23);}
 static void schedule(Context c){
  String t=time(c);if(t==null)return;
  Calendar when=Calendar.getInstance();when.set(Calendar.HOUR_OF_DAY,Integer.parseInt(t.substring(0,2)));when.set(Calendar.MINUTE,Integer.parseInt(t.substring(3,5)));when.set(Calendar.SECOND,0);when.set(Calendar.MILLISECOND,0);
  if(when.getTimeInMillis()<=System.currentTimeMillis()||day(when).equals(doseDate(c)))when.add(Calendar.DATE,1);
  c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,when.getTimeInMillis(),pending(c));
 }
 @Override public void onReceive(Context c,Intent i){
  if(time(c)==null)return;
  if(ACTION.equals(i.getAction())&&allowed(c)&&!day(Calendar.getInstance()).equals(doseDate(c))){
   NotificationManager n=c.getSystemService(NotificationManager.class); NotificationChannel ch=new NotificationChannel(CHANNEL,"Daily reminder",NotificationManager.IMPORTANCE_DEFAULT);ch.setDescription("Optional reminder with discreet text");ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);n.createNotificationChannel(ch);
   PendingIntent open=PendingIntent.getActivity(c,19,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
   n.notify(23,new Notification.Builder(c,CHANNEL).setContentTitle("Loom reminder").setContentText("Open Loom when you have a moment.").setSmallIcon(android.R.drawable.ic_dialog_info).setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(open).setAutoCancel(true).build());
  }
  schedule(c);
 }
}