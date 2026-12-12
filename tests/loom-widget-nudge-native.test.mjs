import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('widget nudge intent is immutable, payload-free and only requests foreground composition',()=>{
 const widget=read('android/src/LoomPartnerMemoryWidget.java');
 const block=widget.slice(widget.indexOf('  int nudge=rid('),widget.indexOf('  m.updateAppWidget'));
 assert.match(block,/new Intent\(c,Main.class\)\.setAction\(OPEN_NUDGE\)/);
 assert.match(block,/PendingIntent\.getActivity\(c,id,compose,PendingIntent\.FLAG_IMMUTABLE/);
 assert.doesNotMatch(block,/putExtra|setData|send|Http|secret|partnerSlot/);
 const app=read('android/src/Main.java');
 const branch=app.split('\n').find(line=>line.includes('OPEN_NUDGE'));
 assert.match(branch,/partnerMemoryRouteRequest\.set\("nudge"\)/);
 assert.match(app,/window\.loomOpenPartnerMemories\(/);
 for(const type of ['polaroid','film','pixel']){
  const layout=read('android/res/layout/partner_memory_widget_'+type+'.xml');
  const action=layout.match(/<TextView android:id="@\+id\/partner_memory_widget_nudge"[^>]+>/)?.[0];
  assert.match(action,/layout_width="48dp" android:layout_height="48dp"/);
  assert.match(action,/android:contentDescription="@string\/partner_memory_widget_nudge"/);
 }
});
