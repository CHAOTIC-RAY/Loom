package com.chaosstudio.loom;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;

final class DailyInsightSchedule {
 private DailyInsightSchedule(){}
 static LocalTime parse(String value){
  if(value==null||!value.matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]"))return null;
  return LocalTime.parse(value);
 }
 static ZonedDateTime next(ZonedDateTime now,LocalTime time,String lastDay){
  LocalDate date=now.toLocalDate();
  ZonedDateTime candidate=date.atTime(time).atZone(now.getZone());
  if(date.toString().equals(lastDay)||!candidate.isAfter(now))
   return date.plusDays(1).atTime(time).atZone(now.getZone());
  return candidate;
 }
 static boolean due(ZonedDateTime now,long trigger,String triggerDay,String lastDay){
  String today=now.toLocalDate().toString();
  return trigger>0&&now.toInstant().toEpochMilli()>=trigger&&today.equals(triggerDay)&&!today.equals(lastDay);
 }
}
