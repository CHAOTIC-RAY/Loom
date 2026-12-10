import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
const chrome=process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const saveDir='deliverables';await mkdir(saveDir,{recursive:true});
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-ui-')), port=39261, base=process.env.LOOM_TEST_URL||'http://127.0.0.1:4173/';
const launch=()=>spawn(chrome,['--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--mute-audio','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore'});
let bin=launch();
const delay=n=>new Promise(r=>setTimeout(r,n));
async function wait(fn){let err;for(let i=0;i<90;i++){try{const r=await fn();if(r)return r}catch(e){err=e}await delay(90)}throw Error('Timed out '+fn.toString()+' '+(err?.message||''))}
let ws;const events=[],pending=new Map();let j=0;
async function send(method,params={}){return new Promise((resolve,reject)=>{const id=++j;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})}
async function ev(expression){const x=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value}
const str=JSON.stringify;
const has=t=>ev('document.body.innerText.includes('+str(t)+')');
const waitText=t=>wait(()=>has(t));
const click=(t,root='body')=>ev('(()=>{const b=[...document.querySelector('+str(root)+').querySelectorAll("button")].find(e=>e.textContent.trim()==='+str(t)+'||e.getAttribute("aria-label")==='+str(t)+');if(!b)throw Error("No such button: "+' + str(t) + ');b.click();return 1})()');
const set=(name,val)=>ev('(()=>{const e=document.querySelector("[name=\\\"' + name + '\\\"]");if(!e)throw Error("No field");e.value='+str(val)+';e.dispatchEvent(new Event("change",{bubbles:true}));e.dispatchEvent(new Event("input",{bubbles:true}));return e.value})()');
const check=(name,val)=>ev('(()=>{const e=[...document.querySelectorAll("input")].find(a=>a.name==='+str(name)+'&&a.value==='+str(val)+');e.click();return e.checked})()');
const sheet=t=>click(t,'#sheet');
const chat=t=>click(t,'#main[data-page=Checkin]');const endChat=async(t='Close check-in')=>{await wait(()=>ev('Array.from(document.querySelectorAll("#main[data-page=Checkin] button")).some(b=>!b.disabled&&(b.textContent.trim()==='+str(t)+'||b.getAttribute("aria-label")==='+str(t)+'))'));await chat(t);await wait(()=>ev('document.querySelector("#main").dataset.page!=="Checkin"'));};
const css=async(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
const snap=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});await writeFile(path.join(saveDir,name+'.png'),Buffer.from(r.data,'base64'))};
async function go(url){await send('Page.navigate',{url});await delay(1200)}
const date=await (async()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')})();
function shift(n){return new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10)}
async function connect(){
const t=await wait(async()=>{const a=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return a.find(x=>x.type==='page')});
ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no});ws.onmessage=e=>{const x=JSON.parse(e.data);if(x.id){const p=pending.get(x.id);pending.delete(x.id);if(x.error)p?.reject(Error(x.error.message));else p?.resolve(x.result)}else events.push(x)};
for(const method of ['Page.enable','Runtime.enable','Network.enable','Accessibility.enable'])await send(method);
}
try{
await connect();
await send('Page.addScriptToEvaluateOnNewDocument',{source:"window.__loomCanvas={};const c=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(...a){const k=this.canvas.parentElement?.className;if(k==='bloom-stage'||k==='talk-mascot')window.__loomCanvas[k]=(window.__loomCanvas[k]||0)+1;return c.apply(this,a)};"});
await css(390,844);
if(process.env.LOOM_SKIP_REFERENCE!=='1'){
 await go('http://127.0.0.1:38137/prototype/loom-bloom-insights.html');await wait(()=>ev('!!document.querySelector("iframe")?.srcdoc'));await snap('Reference Loom preview');
 await go('http://127.0.0.1:38137/character/Bloom/index.html');await wait(()=>ev('!!document.querySelector("canvas")'));await snap('Reference Bloom preview');
}
events.length=0;await go(base);await waitText('Welcome to Loom');await snap('Loom Welcome Tour 390');
assert.equal(await ev('document.querySelector("#tabs").hidden'),true);
await click('Next','#main');await waitText('See what changes over time');
await click('Back','#main');await waitText('Welcome to Loom');
await click('Skip tour','#main');await waitText('Make Loom yours');
await go(base);await waitText('Make Loom yours'); // Skip is persistent, but keeps the questionnaire available.
await go('about:blank');await send('Storage.clearDataForOrigin',{origin:new URL(base).origin,storageTypes:'all'});
await css(320,560);await go(base);await waitText('Welcome to Loom');
await click('Next','#main');await click('Next','#main');await waitText('Find support at your pace');
assert.equal(await ev('document.documentElement.scrollWidth'),320);
assert.ok(await ev('document.querySelector(".loom-welcome-actions .primary").getBoundingClientRect().bottom<=innerHeight'));
await click('Next','#main');await waitText('One Loom, many blooms');
await click('Tulip','#main');await waitText('Pick Steady in Mood');
await click('Poppy','#main');await waitText('Pick Tender in Mood');
await click('Cosmos','#main');await waitText('Log Low in Energy');
assert.equal(await ev('document.querySelector(".loom-welcome-bloom-art").dataset.form'),'Cosmos');
await click('After ovulation','#main');
assert.equal(await ev('document.querySelector(".loom-welcome-bloom-art").dataset.phase'),'luteal');
assert.equal(await ev('document.querySelector(".loom-welcome-bloom-art").dataset.form'),'Cosmos');
await click('Start setup','#main');await waitText('Make Loom yours');
await css(390,844);await snap('Loom Setup 390');await click('Skip setup','#main');await wait(()=>ev('document.querySelector("#main").dataset.page==="Today"'));await wait(()=>ev('Boolean(document.querySelector("#main[data-page=Today] .greeting h1")?.textContent.trim())'));await wait(()=>ev('document.querySelector(".bloom-stage")?.dataset.rendered==="peony"'));await snap('Loom Today 390');assert.equal(await ev('document.querySelectorAll("#tabs .tab svg").length'),5);await wait(()=>ev('window.__loomCanvas["bloom-stage"]>2'));
assert.equal(await ev('document.querySelector(".loom-dock").hidden'),true);
await ev('scrollTo(0,document.documentElement.scrollHeight)');await wait(()=>ev('!document.querySelector(".loom-dock").hidden'));
await delay(450);
assert.ok(await ev('(()=>{const dock=document.querySelector(".loom-home-dock"), r=dock.getBoundingClientRect(), nav=document.querySelector("#tabs").getBoundingClientRect(), note=document.querySelector(".home-notebook").getBoundingClientRect();return nav.top-r.bottom>=4&&nav.top-r.bottom<=20&&note.bottom<=r.top})()'));
assert.ok(await ev('(()=>{const m=document.querySelector(".loom-dock-message"), b=document.querySelector(".bloom-garden>.speech");return m.textContent.trim().length>0&&m.textContent===b.textContent&&parseFloat(getComputedStyle(m).fontSize)<parseFloat(getComputedStyle(b).fontSize)})()'));
assert.ok(await ev('parseFloat(getComputedStyle(document.querySelector(".bloom-garden")).marginBlockEnd)<-100'));
await snap('Loom Floating Sticker 390');
await ev('document.querySelector(".loom-home-dock").click()');await waitText('Have you noticed any symptoms today?');assert.equal(await ev('!!document.querySelector(".bloom-stage")'),false);const pausedFrames=await ev('window.__loomCanvas["bloom-stage"]');await delay(260);assert.equal(await ev('window.__loomCanvas["bloom-stage"]'),pausedFrames);await wait(()=>ev('window.__loomCanvas["talk-mascot"]>2'));await endChat();
await ev('scrollTo(0,0)');await wait(()=>ev('document.querySelector(".loom-dock").hidden'));
assert.equal(await ev('document.querySelector(".bloom-stage").tabIndex'),0);
assert.equal(await ev('parseFloat(getComputedStyle(document.querySelector(".bloom-garden")).marginBlockEnd)'),0);

await ev('document.querySelector(".bloom-stage").focus();document.querySelector(".bloom-stage").click()');await waitText('What would you like to log right now?');await wait(()=>ev('document.querySelector(".talk-mascot")?.dataset.rendered==="peony"'));await snap('Loom Guided Check-in');
await chat('Period dates');assert.equal(await ev('document.querySelectorAll("#main[data-page=Checkin] input[type=date]").length'),1);await set('start',shift(-3));await chat('Continue');await set('end',date);await chat('Save dates');await waitText('Dates saved');await endChat('Done');await waitText('Period · Day 4');await waitText('Period day 4');
await ev('document.querySelector(".bloom-stage").click()');await waitText('What would you like to log right now?');await chat('Mood');await waitText('How are you feeling today?');assert.equal(await ev('document.querySelectorAll("#main input[name=energy],#main input[name=symptom],#main textarea").length'),0);
await check('mood','Tender');await wait(()=>ev('document.querySelector(".talk-mascot")?.dataset.rendered==="poppy"'));await snap('Loom Guided Mood');await chat('Save mood');await waitText('Want to log anything else?');
await chat('Log something else');await chat('Energy');await check('energy','Low');await chat('Save energy');await waitText('Want to log anything else?');
await chat('Log something else');await chat('Symptoms');await check('symptom','Cramps');await chat('Save symptoms');await waitText('Want to log anything else?');
await chat('Log something else');await chat('A private note');await set('notes','Persisted local test');await chat('Save note');await waitText('Private note saved');await endChat('Done');await wait(()=>ev('document.querySelector(".bloom-stage")?.dataset.rendered==="poppy"'));await waitText('When cramps show up');await snap('Loom check-in result');
await wait(()=>ev('!!navigator.serviceWorker.controller'));await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});await go(base);await waitText('Period · Day 4');await wait(()=>ev('document.querySelector(".bloom-stage")?.dataset.rendered==="poppy"'));
await click('Journal','#tabs');await ev('document.querySelector(".journal-entry .cal-note summary").click()');await waitText('Persisted local test');await click('Edit check-in');await waitText('Write with Loom');await chat('Edit mood');await check('mood','Steady');await chat('Save mood');await waitText('Mood updated. Want to write a little more?');await endChat();await waitText('Steady');await waitText('Cramps');await ev('document.querySelector(".journal-entry .cal-note summary").click()');await waitText('Persisted local test');
await click('Edit dates');await set('start',shift(-2));await sheet('Save dates');await click('Today','#tabs');await waitText('Period · Day 3');await wait(()=>ev('document.querySelector(".bloom-stage")?.dataset.rendered==="tulip"'));
assert.equal(await ev('!!document.querySelector(".top")'),false);assert.equal(await ev('!!document.querySelector("#tabs [aria-label=Pills]")'),false);
await ev('document.querySelector(".bloom-stage").click()');await chat('Pill');await waitText('I don’t see a pack');await chat('Set up a pack');await set('name','Sample Pack');await sheet('Reply');await set('start',shift(-2));await sheet('Reply');await set('count','21');await sheet('Reply');await set('breakDays','7');await sheet('Reply');await sheet('Skip link');await sheet('Save confirmed pack');await wait(()=>ev('!document.querySelector("#sheet").open'));await waitText('Pack day 3');
await waitText('Did you take your pill?');await chat('Taken');await waitText('Pill logged as taken');
await chat('Log something else');await chat('Pill');await chat('Taken');await waitText('Pill logged as taken');await endChat('Done');await click('Insights','#tabs');await wait(()=>ev('document.querySelectorAll(".bento-tile").length===3'));await snap('Loom Insights Dashboard');
await ev('document.querySelector(".bento-tile.pills").click()');await waitText('PACK OVERVIEW');assert.equal(await ev('document.querySelectorAll(".row-button").length'),1);
await click('Log with Loom');await chat('Undo pill entry');await waitText('Pill entry cleared');await chat('Log something else');await chat('Pill');await chat('Choose another day');await set('dose-date',shift(-1));await chat('Continue');await chat('Skipped');await waitText('Pill logged as skipped');await endChat('Done');await waitText('Skipped');await snap('Loom Pills');
await click('Insights','#tabs');await click('Open calendar');await waitText('Tap a date to see your record.');
const calCell=d=>'document.querySelector('+JSON.stringify('.insight-day[data-date="'+d+'"]')+')';
assert.equal(await ev(calCell(date)+'.getAttribute("aria-current")'),'date');
const thisMonth=await ev('document.querySelector(".cal-month-name").textContent');
await click('Previous month','.insight-calendar');assert.notEqual(await ev('document.querySelector(".cal-month-name").textContent'),thisMonth);
await click('Next month','.insight-calendar');assert.equal(await ev('document.querySelector(".cal-month-name").textContent'),thisMonth);
await click('Today','.insight-calendar');await ev(calCell(date)+'.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowLeft",bubbles:true}))');
assert.equal(await ev(calCell(shift(-1))+'.getAttribute("aria-pressed")'),'true');
assert.match(await ev('document.querySelector(".calendar-detail").innerText'),/Skipped/);
await ev(calCell(date)+'.click()');
assert.match(await ev('document.querySelector(".calendar-detail").innerText'),/Cramps/);
await ev('document.querySelector(".cal-note summary").click()');assert.match(await ev('document.querySelector(".calendar-detail").innerText'),/Persisted local test/);
await click('Log this day with Loom','.calendar-detail');await waitText('What would you like to log right now?');await endChat();
await css(320,640);await ev('document.querySelector(".insight-calendar").scrollIntoView({block:"start"})');await ev(calCell(shift(-1))+'.click()');await wait(()=>ev('document.querySelector(".calendar-detail").getBoundingClientRect().bottom<=document.querySelector("#tabs").getBoundingClientRect().top'));assert.match(await ev('document.querySelector(".calendar-announcement").textContent'),/pill skipped/i);assert.equal(await ev('document.documentElement.scrollWidth'),320);await snap('Loom Insights Calendar 320');await css(390,844);await snap('Loom Insights Calendar');
await go(base);await waitText('Pack day 3');await click('Insights','#tabs');await ev('document.querySelector(".bento-tile.pills").click()');await waitText('Skipped');await click('Reminder');await waitText('does not schedule background reminders');await sheet('Close');
await click('Guides','#tabs');await waitText('Browse topics');assert.equal(await ev('document.querySelectorAll(".guide-shelf").length'),8);assert.ok(await ev('document.querySelectorAll(".guide-library-feature").length===1'));
await click('Cycle basics','.guide-shelf-jumps');await wait(()=>ev('document.activeElement.textContent==="Cycle basics"'));assert.equal(await ev('document.querySelectorAll(".guide-shelf").length'),8);
await set('search','cramps');await waitText('When cramps show up');assert.equal(await ev('!!document.querySelector(".guide-shelves")'),false);
await ev('[...document.querySelectorAll(".guide-card")].find(x=>x.textContent.includes("When cramps show up")).click()');await click('Bookmark guide','#main');await waitText('Remove bookmark');assert.equal(await ev('document.querySelector(".loom-guide-reader-source-links a").href'),'https://www.nhs.uk/symptoms/period-pain/');await click('Back from guide','#main');await wait(()=>ev('document.querySelector("#main").dataset.page==="Guides"'));await snap('Loom Guides');
await go(base);await wait(()=>ev('Boolean(document.querySelector("#main[data-page=Today] .greeting h1")?.textContent.trim())'));await click('Guides','#tabs');await click('Saved guides');await wait(()=>ev('document.querySelectorAll(".guide-card").length===1'));await waitText('When cramps show up');
await click('Saved guides');await waitText('Browse topics');await wait(()=>ev('!!document.querySelector(".guide-library-path.reading-path")'));await ev('document.querySelector(".reading-path").click()');await click('Period support','.guide-reading-paths');await waitText('Reading your flow');
await click('Tools','#tabs');await click('Settings','#main');await click('Shareable summary (manual)');await click('Suggest a note');await click('Preview share');await waitText('I could use a little extra support today.');await sheet('Close');
await click('Today','#tabs');await click('Tools','#tabs');await click('Settings','#main');await click('Reduce motion');await wait(()=>ev('document.documentElement.dataset.reduced==="true"'));await click('Today','#tabs');await css(320,640);await wait(()=>ev('document.querySelector(".bloom-stage canvas")?.dataset.still==="1"'));assert.equal(await ev('document.documentElement.scrollWidth'),320);await delay(3400);await snap('Loom Today 320');await ev('scrollTo(0,document.documentElement.scrollHeight)');await wait(()=>ev('!document.querySelector(".loom-dock").hidden'));assert.equal(await ev('document.querySelector(".loom-dock").getAnimations().length'),0);await ev('scrollTo(0,0)');await wait(()=>ev('document.querySelector(".loom-dock").hidden'));
const ax=await send('Accessibility.getFullAXTree');assert.ok(ax.nodes.some(n=>n.name?.value==='Check in with Loom'&&n.role?.value==='button'));assert.ok(ax.nodes.some(n=>n.name?.value==='Main navigation'));
await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});assert.ok(await ev('document.activeElement!==document.body'));
await css(1050,950);assert.equal(await ev('document.documentElement.scrollWidth'),await ev('document.documentElement.clientWidth'));await snap('Loom Today desktop');
assert.deepEqual(events.filter(e=>e.method==='Runtime.exceptionThrown').map(e=>e.params.exceptionDetails.text),[]);
const exited=new Promise(ok=>bin.once('exit',ok));
await Promise.race([send('Browser.close').catch(()=>{}),delay(1000)]);
await Promise.race([exited,delay(3500)]);
if(bin.exitCode===null&&bin.signalCode===null){bin.kill();await exited}
ws.close();bin=launch();await connect();await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
await go(base);await waitText('Pack day 3');await click('Journal','#tabs');await ev('document.querySelector(".journal-entry .cal-note summary").click()');await waitText('Persisted local test');await waitText('Pill · Skipped');await click('Guides','#tabs');await click('Saved guides');await waitText('When cramps show up');
await css(320,640);await click('Tools','#tabs');await click('Settings','#main');await waitText('Journal & backups');await click('Complete questionnaire');await waitText('Make Loom yours');await set('loom-setup-first-name','Test name');await check('loom-profile-goals','desire');await click('Continue','#main');await click('Prefer not to answer','#main');await click('Prefer not to answer','#main');await click('Prefer not to answer','#main');await click('Keep memory as is','#main');await wait(()=>ev('document.querySelector("#main").dataset.page==="Settings"'));await click('Insights','#tabs');await waitText('Sex drive you logged');assert.equal(await ev('document.querySelector(".insight-bento button").classList.contains("patterns")'),true);await click('Journal','#tabs');await click('Check in today');await waitText('Write with Loom');await chat('Log sex drive');await check('desire','About usual');await chat('Save sex drive');await waitText('Sex drive saved');await endChat();await click('Tools','#tabs');await click('Settings','#main');assert.equal(await ev('document.documentElement.scrollWidth'),320);await snap('Loom Settings 320');
await click('Discreet Home');await wait(()=>ev('document.querySelector("[data-setting=discreet]")?.getAttribute("aria-pressed")==="true"'));await click('Today','#tabs');assert.equal(await has('Pack day 3'),false);await click('Tools','#tabs');await click('Settings','#main');await click('Discreet Home');await wait(()=>ev('document.querySelector("[data-setting=discreet]")?.getAttribute("aria-pressed")==="false"'));
await click('Load a sample journal');await sheet('Confirm');await waitText('Sample mode');await go(base);await waitText('Sample mode');await click('Guides','#tabs');await waitText('Sample mode');await click('Exit sample mode','.sample-notice');await sheet('Confirm');await waitText('Pack day 3');assert.equal(await ev('!!document.querySelector(".sample-notice")'),false);
await click('Guides','#tabs');await click('Ask Loom');await wait(()=>ev('document.querySelector("#main").dataset.page==="Ask" && !!document.querySelector(".loom-presence[data-daypart]")'));await wait(()=>ev('!!document.querySelector(".loom-guide-chat-composer,.loom-guide-chat-dock")'));assert.equal(await ev('document.querySelector("#sheet").open'),false);await ev('Array.from(document.querySelectorAll("#main summary")).find(x=>x.textContent.trim()==="More from Loom").parentElement.open=true');await click('Take a private moment','#main');await waitText('Take a moment');await click("Name what you're feeling",'#main');await wait(()=>ev('!!document.querySelector(".loom-chat-reflection-answer")'));await click('Write privately in Journal','#main');await waitText('Write with Loom');await endChat();await click('Back to Ask Loom','#main');await wait(()=>ev('document.querySelector("h1").textContent==="Ask Loom"'));await click('Back to Guides','#main');await waitText('Browse topics');
await click('Tools','#tabs');await click('Settings','#main');await click('View or edit Loom memory');await set('memory-name','Synthetic Name');await set('memory-note','Synthetic private reminder');await check('memory-topic','mood');await sheet('Save Loom memory');await waitText('Loom memory saved');
await go(base);await waitText('Pack day 3');await click('Tools','#tabs');await click('Settings','#main');await click('View or edit Loom memory');assert.equal(await ev('document.querySelector("[name=memory-note]").value'),'Synthetic private reminder');assert.equal(await ev('document.querySelector("[name=memory-topic][value=mood]").checked'),true);await sheet('Close');
await click('Clear Loom memory');await sheet('Confirm');await waitText('Loom memory cleared');await click('View or edit Loom memory');assert.equal(await ev('document.querySelector("[name=memory-note]").value'),'');await sheet('Close');
await click('Export my data (JSON)');await waitText('not encrypted');await ev('window.journalExport = null;const create=URL.createObjectURL.bind(URL);URL.createObjectURL=function(b){if(b.type==="application/json")b.text().then(t=>window.journalExport=t);return create(b)};HTMLAnchorElement.prototype.click=function(){}');await sheet('Save JSON backup');const backup=await wait(()=>ev('window.journalExport'));await sheet('Close');
const restoreFile=t=>ev('(()=>{const input=document.querySelector("[name=backup]");const transfer=new DataTransfer();transfer.items.add(new File(['+str(t)+'],"fixture.json",{type:"application/json"}));input.files=transfer.files;input.dispatchEvent(new Event("change"));return true})()');
await click('Import backup (JSON)');await restoreFile('{"version":99}');await waitText('Invalid Loom backup');assert.equal(await ev('[...document.querySelectorAll("#sheet button")].find(b=>b.textContent==="Replace local journal").disabled'),true);await sheet('Close');
await click('Delete all local data');await sheet('Confirm');await waitText('No period logged');await go(base);await wait(()=>ev('document.querySelector("#main").dataset.page==="Setup"'));await click('Skip setup','#main');await waitText('No period logged');
await click('Tools','#tabs');await click('Settings','#main');await click('Import backup (JSON)');await restoreFile(backup);await waitText('1 bleeding record');await sheet('Replace local journal');await waitText('Backup restored');await waitText('Pack day 3');await click('Journal','#tabs');await waitText('Skipped');await ev('document.querySelector(".journal-entry .cal-note summary").click()');await waitText('Persisted local test');
await click('Tools','#tabs');await click('Settings','#main');await set('theme','dark');await wait(()=>ev('document.documentElement.dataset.theme==="dark"'));
assert.equal(await ev('getComputedStyle(document.documentElement).colorScheme'),'dark');
assert.equal(await ev('getComputedStyle(document.querySelector("#app")).backgroundColor'),'rgb(33, 26, 38)');
await snap('Loom Settings Dark 320');await go(base);await wait(()=>ev('document.documentElement.dataset.theme==="dark"'));await snap('Loom Today Dark 320');
await click('Today','#tabs');await ev('document.querySelector(".bloom-stage").click()');await waitText('What would you like to log right now?');
assert.equal(await ev('document.querySelector("#main").dataset.page'),'Checkin');assert.equal(await ev('document.documentElement.dataset.theme'),'dark');await endChat();
await click('Guides','#tabs');await waitText('Reading paths');await snap('Loom Guides Dark 320');await click('Insights','#tabs');assert.equal(await ev('getComputedStyle(document.querySelector(".bento-tile")).color'),'rgb(247, 234, 243)');
await click('Tools','#tabs');await click('Settings','#main');assert.equal(await has('Android updates'),false);await set('theme','system');
await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});await wait(()=>ev('document.documentElement.dataset.theme==="dark"'));
await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});await wait(()=>ev('document.documentElement.dataset.theme==="light"'));
await ev('window.updateInvocations=[];window.LoomAndroid={setDarkTheme:d=>updateInvocations.push(["theme",d]),installedVersion:()=>"0.1.7",updatesSupported:()=>true,availableVersion:()=>"",setAutomaticUpdateChecks:b=>updateInvocations.push(["optIn",b]),checkForUpdates:manual=>{updateInvocations.push(["check",manual]);setTimeout(()=>window.loomUpdateResult("available","0.1.8"),10);return "started"},openAvailableUpdate:()=>{updateInvocations.push(["download"]);return "opened"}}');
await click('Today','#tabs');await click('Tools','#tabs');await click('Settings','#main');await waitText('Android updates');assert.equal(await ev('updateInvocations.filter(x=>x[0]==="check").length'),0);
await click('Check for updates');await waitText('Loom 0.1.8 is available.');assert.equal(await ev('updateInvocations.filter(x=>x[0]==="download").length'),0);
await click('Download APK from GitHub');assert.equal(await ev('updateInvocations.filter(x=>x[0]==="download").length'),1);
await click('Check automatically');await wait(()=>ev('updateInvocations.some(x=>x[0]==="check"&&x[1]===false)'));
await click('Check automatically');await wait(()=>ev('updateInvocations.filter(x=>x[0]==="optIn").at(-1)[1]===false'));
console.log('PASS: botanical SVG tabs, animated sheets, no hidden Home canvas draws; Insights calendar month navigation, keyboard/tap dates, daily records and guided logging; bar-free layout, tappable bento and mascot-only pill logging; guided entry from mascot/dock, one question at a time, sequential dates and private notes, mood edit preserves other fields; sticker docks, opens check-in, restores and respects reduced motion; 320/390/1050 layout; editable dates and mascot; browser offline reload and full restart; local erase; pill deduplication/prior-day correction; guide sources/search/bookmark persistence; reading paths; shareable summary; Settings tab; backup export/restore and validation; separate sample data; reduced motion; keyboard and accessible names; persistent light/dark/device theme; update settings with mock Android bridge, no download without a tap.');
}finally{ws?.close();bin.kill()}
