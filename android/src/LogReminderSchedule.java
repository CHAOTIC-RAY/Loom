package com.chaosstudio.loom;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.Map;
import java.util.TreeMap;

/** Stores delivery dates and category flags only. No mood or shared record contents. */
final class LogReminderSchedule {
 static final int REPEATING=3, OWNER_CYCLE=124, PARTNER_CYCLE=384;
 private LogReminderSchedule(){}
 static LocalDate parseDay(String value){
  if(value==null||!value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))return null;
  try{return LocalDate.parse(value);}catch(RuntimeException bad){return null;}
 }
 static Map<LocalDate,Integer> dates(String value,LocalDate start,int allowed){
  if(value==null||value.length()>100||start==null)return null;
  Map<LocalDate,Integer> result=new TreeMap<>();
  if(value.isEmpty())return result;
  for(String row:value.split(",",-1)){
   if(!row.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}:[0-9]{1,3}"))return null;
   LocalDate date=parseDay(row.substring(0,10));int mask=Integer.parseInt(row.substring(11));
   if(date==null||date.isBefore(start)||date.isAfter(start.plusDays(35))||mask==0||(mask&~allowed)!=0||result.put(date,mask)!=null)return null;
   if(allowed==PARTNER_CYCLE&&!date.equals(start))return null;
  }
  return result;
 }
 static int mask(LocalDate date,int recurring,LocalDate skipDay,int skip,Map<LocalDate,Integer> dates){
  return (recurring&~(date.equals(skipDay)?skip:0))|dates.getOrDefault(date,0);
 }
 static ZonedDateTime next(ZonedDateTime now,LocalTime time,int recurring,LocalDate skipDay,int skip,Map<LocalDate,Integer> dates,String last){
  LocalDate start=now.toLocalDate();
  for(int i=0;i<=35;i++){
   LocalDate date=start.plusDays(i);
   ZonedDateTime trigger=date.atTime(time).atZone(now.getZone());
   if(!date.toString().equals(last)&&trigger.toLocalDate().equals(date)&&trigger.isAfter(now)&&mask(date,recurring,skipDay,skip,dates)!=0)
    return trigger;
  }
  return null;
 }
}
