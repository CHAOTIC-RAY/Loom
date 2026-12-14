package com.chaosstudio.loom;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.Map;

public final class LogReminderScheduleTest {
 private static void require(boolean condition){if(!condition)throw new AssertionError();}
 public static void main(String[] args){
  LocalDate day=LocalDate.parse("2026-10-31");
  Map<LocalDate,Integer> date=LogReminderSchedule.dates("2026-11-01:48",day,LogReminderSchedule.OWNER_CYCLE);
  require(date!=null&&date.get(day.plusDays(1))==48);
  require(LogReminderSchedule.dates("2026-11-01:256",day,LogReminderSchedule.OWNER_CYCLE)==null);
  require(LogReminderSchedule.dates("2026-11-01:256",day,LogReminderSchedule.PARTNER_CYCLE)==null);
  require(LogReminderSchedule.dates("2026-10-31:256",day,LogReminderSchedule.PARTNER_CYCLE)!=null);
  require(LogReminderSchedule.dates("2026-11-01:32,2026-11-01:16",day,LogReminderSchedule.OWNER_CYCLE)==null);
  require(LogReminderSchedule.dates("2026-02-29:16",day,LogReminderSchedule.OWNER_CYCLE)==null);
  require(LogReminderSchedule.mask(day,3,day,1,date)==2);
  require(LogReminderSchedule.mask(day.plusDays(1),3,day,3,date)==51);
  ZonedDateTime now=ZonedDateTime.parse("2026-10-31T19:30:00-04:00[America/New_York]");
  ZonedDateTime next=LogReminderSchedule.next(now,LocalTime.of(19,0),3,day,0,date,"");
  require(next.toLocalDate().equals(day.plusDays(1))&&next.getOffset().getTotalSeconds()==-18000);
  require(LogReminderSchedule.next(now.minusHours(1),LocalTime.of(19,0),3,day,3,date,"").equals(next));
  require(LogReminderSchedule.next(now.minusHours(1),LocalTime.of(19,0),3,day,0,date,day.toString()).equals(next));
 }
}
