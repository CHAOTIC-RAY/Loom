package com.chaosstudio.loom;
import java.time.*;
public final class DailyInsightScheduleTest {
 private static ZonedDateTime z(String text){return ZonedDateTime.parse(text);}
 private static void eq(Object a,Object b){if(!a.equals(b))throw new AssertionError(a+" != "+b);}
 public static void main(String[] args){
  for(String invalid:new String[]{"","00:60","24:00","4:05"," 09:00","09:00:00","０９:００"})
   if(DailyInsightSchedule.parse(invalid)!=null)throw new AssertionError(invalid);
  LocalTime time=DailyInsightSchedule.parse("09:00");
  eq(time,LocalTime.of(9,0));
  ZonedDateTime mor=z("2026-12-12T08:59:00+05:00[Indian/Maldives]"), due=mor.with(time);
  eq(DailyInsightSchedule.next(mor,time,""),due);
  eq(DailyInsightSchedule.next(due,time,""),due.plusDays(1));
  eq(DailyInsightSchedule.next(mor,time,"2026-12-12"),due.plusDays(1));
  long epoch=due.toInstant().toEpochMilli();
  eq(DailyInsightSchedule.due(mor,epoch,"2026-12-12",""),false);
  eq(DailyInsightSchedule.due(due,epoch,"2026-12-12",""),true);
  eq(DailyInsightSchedule.due(due.plusHours(7),epoch,"2026-12-12",""),true);
  eq(DailyInsightSchedule.due(due.plusHours(15),epoch,"2026-12-12",""),false);
  eq(DailyInsightSchedule.due(due,epoch,"2026-12-12","2026-12-12"),false);
  eq(DailyInsightSchedule.next(z("2026-03-08T00:00:00-05:00[America/New_York]"),LocalTime.of(2,30),""),
   z("2026-03-08T03:30:00-04:00[America/New_York]"));
  eq(DailyInsightSchedule.next(z("2026-11-01T01:30:00-04:00[America/New_York]"),LocalTime.of(1,30),""),
   z("2026-11-02T01:30:00-05:00[America/New_York]"));
  System.out.println("Daily insight scheduling checks passed");
 }
}
