// A comfortable timed breath cue, not a breathing test. No storage or network.
const segment=4000;
export const breathingCue=elapsed=>Math.floor(Math.max(0,elapsed)/segment)%2===0?'Breathe in gently':'Breathe out gently';
export function mountPetalMeditation({node,add,button,primary,reduced=()=>false}){
 const root=node('div',null,'loom-meditation');
 const mark=node('div',null,'loom-meditation-bloom');mark.setAttribute('aria-hidden','true');
 const flower=node('div',null,'loom-meditation-petals');
 for(let i=0;i<6;i++){const petal=node('i');petal.style.setProperty('--petal-angle',i*60+'deg');flower.append(petal);}
 mark.append(flower);
 const cue=node('p','Ready when you are.','loom-meditation-cue');
 cue.setAttribute('role','status');
 const clock=node('p','3:00','loom-meditation-time');
 clock.setAttribute('aria-label','Time remaining');
 const choice=node('select');choice.id='loom-meditation-duration';choice.name='meditation-duration';
 for(const n of [1,3,5]){
  const opt=node('option',n===1?'1 minute':n+' minutes');
  opt.value=String(n);choice.append(opt);
 }
 choice.value='3';
 const label=Object.assign(node('label','Duration'),{htmlFor:choice.id});
 let started=0,elapsed=0,run=false,timer=0,done=false;
 const length=()=>Number(choice.value)*60000;
 const toggle=primary('Start',()=>{
  if(run){pause();return}
  if(done){elapsed=0;done=false;delete root.dataset.started}
  started=performance.now()-elapsed;run=true;
  root.dataset.started='true';
  timer=setInterval(tick,125);sync();tick();
 });
 const end=button('End session',()=>{
  pause();elapsed=0;done=false;delete root.dataset.started;sync();
 });
 function put(element,text){if(element.textContent!==text)element.textContent=text;}
 function sync(){
  const seconds=Math.ceil(Math.max(0,length()-elapsed)/1000);
  root.dataset.running=String(run);
  root.dataset.still=String(reduced());
  put(clock,Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'));
  put(cue,done?'Take a moment before you move on.':run?breathingCue(elapsed):elapsed>0?'Paused. Breathe naturally.':'Ready when you are.');
  put(toggle,run?'Pause':done?'Start again':elapsed?'Resume':'Start');
  choice.disabled=run||Boolean(elapsed&&!done);
  end.hidden=!run&&!elapsed;
 }
 function tick(){
  elapsed=Math.min(length(),performance.now()-started);
  if(elapsed>=length()){
   done=true;run=false;clearInterval(timer);timer=0;delete root.dataset.started;
  }
  sync();
 }
 function pause(){
  if(run)elapsed=Math.min(length(),performance.now()-started);
  run=false;clearInterval(timer);timer=0;sync();
 }
 const visibility=()=>{if(document.hidden&&run)pause()};
 document.addEventListener('visibilitychange',visibility);
 choice.addEventListener('change',()=>{elapsed=0;done=false;sync()});
 const settings=add(node('div',null,'loom-meditation-settings'),label,choice);
 add(root,node('p','Sit comfortably. Let the petals set a gentle pace, or breathe at your own pace. No breath holds.','muted'),
  mark,cue,clock,settings,add(node('div',null,'loom-meditation-controls'),toggle,end),
  node('p','If the pace feels uncomfortable or you feel dizzy, pause and breathe normally.','muted loom-meditation-help'));
 sync();
 return {root,stop(){clearInterval(timer);timer=0;run=false;document.removeEventListener('visibilitychange',visibility)}};
}

