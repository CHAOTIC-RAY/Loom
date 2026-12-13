import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('every Memories widget style keeps the photo and empty state but no extra nudge action',()=>{
 const manifest=read('android/AndroidManifest.xml');
 for(const type of ['polaroid','film','pixel']){
  const layout=read('android/res/layout/partner_memory_widget_'+type+'.xml');
  assert.doesNotMatch(layout,/widget_(?:nudge|wave_label)/);
  for(const id of ['root','photo','empty'])assert.ok(layout.includes('partner_memory_widget_'+id));
  assert.equal(layout.includes('@+id/partner_memory_widget_camera'),type==='polaroid');
  const provider=manifest.split('\n').find(line=>line.includes('LoomPartnerMemoryWidget$'+type[0].toUpperCase()+type.slice(1)));
  assert.match(provider,/APPWIDGET_UPDATE/);
  assert.match(provider,/MY_PACKAGE_REPLACED/);
 }
 const widget=read('android/src/LoomPartnerMemoryWidget.java');
 assert.match(widget,/ACTION_MY_PACKAGE_REPLACED[\s\S]+getAppWidgetIds/);
 assert.match(widget,/setAction\(OPEN_PHOTO\)/);
 assert.match(widget,/setAction\(OPEN\)/);
 assert.doesNotMatch(widget,/OPEN_NUDGE|widget_nudge/);
 const app=read('android/src/Main.java');
 assert.doesNotMatch(app,/OPEN_NUDGE|partnerMemoryRouteRequest\.set\("nudge"\)/);
 assert.match(app,/OPEN_PHOTO\.equals\(intent.getAction\(\)\)\)partnerMemoryRouteRequest\.set\("latest"\)/);
 assert.match(read('app/loom-partner-memories.js'),/momentsView\?\.openNudge\(\)/);
});
