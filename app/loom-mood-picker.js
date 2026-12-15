import {listedMood,moodGroups,moodGroupLabel,moodFamily,moodLabel,normalizeMood} from './loom-moods.js';

const cues=[
 'A lift, a spark, or something to celebrate.',
 'Comfortable, at ease, or settled.',
 'Closeness, warmth, or missing someone.',
 'Something hurts, feels heavy, or is missing.',
 'Something feels uncertain, tense, or too much.',
 'Something bothered you or felt unfair.',
 'An uncomfortable feeling about yourself or something you did.',
 'A few feelings at once, or nothing clear yet.',
];

export function createMoodPicker({node,initial,onChange=()=>{}}){
 const picker=node('div',null,'loom-mood-picker');
 let selected=normalizeMood(initial),family=moodFamily(selected);
 const categoryView=node('div',null,'loom-mood-guide');
 const intro=node('p','Start with what feels closest. You don’t have to get it exactly right.','talk-hint');
 const grid=node('div',null,'loom-mood-family-grid');
 grid.setAttribute('role','group');grid.setAttribute('aria-label','Emotion families');
 const specific=node('div',null,'loom-mood-specific');
 const selection=node('p',null,'loom-mood-selection');
 selection.setAttribute('role','status');
 const more=node('details',null,'loom-mood-more');
 const summary=node('summary','Use my own words');
 const custom=Object.assign(node('input'),{type:'text',maxLength:48,placeholder:'e.g. homesick but hopeful',autocomplete:'off'});
 const own=node('label','Name the emotion');
 own.append(custom);more.append(summary,own);
 const makeButton=(title,handler,className='quiet')=>Object.assign(node('button',title,className),{type:'button',onclick:handler});
 let heading;
 const labels=moodGroups.map(([group,...values],i)=>{
  const control=makeButton('',()=>{family=group;draw(true)},'quiet loom-mood-family');
  control.append(node('strong',moodGroupLabel(group)),node('span',cues[i]));grid.append(control);
  return {group,values,control};
 });
 categoryView.append(intro,grid);
 function draw(moveFocus=false){
  const active=labels.find(row=>row.group===family);
  categoryView.hidden=Boolean(active);
  specific.hidden=!active;
  if(!active){specific.replaceChildren();if(moveFocus)grid.querySelector('button')?.focus({preventScroll:true});return}
  heading=Object.assign(node('h3',moodGroupLabel(active.group)),{tabIndex:-1});
  const back=makeButton('← Emotion groups',()=>{const last=active.control;family='';draw();last.focus({preventScroll:true})});
  const choices=node('div',null,'loom-mood-quick');
  choices.setAttribute('role','group');choices.setAttribute('aria-label','More specific emotions');
  for(const mood of active.values){
   const item=makeButton(moodLabel(mood),()=>{custom.value='';choose(mood)});
   item.dataset.mood=mood;choices.append(item);
  }
  specific.replaceChildren(back,heading,node('p','Which one is closest to how you feel?','talk-hint'),choices);
  reflect();
  if(moveFocus)heading.focus({preventScroll:true});
 }
 function reflect(){
  for(const item of specific.querySelectorAll('[data-mood]'))item.setAttribute('aria-pressed',String(item.dataset.mood===selected));
  selection.textContent=selected?'Selected: '+moodLabel(selected):custom.value.trim()?'Name an emotion here. Energy has its own check-in.':
   initial&&!normalizeMood(initial)?'Previously logged: '+initial:'';
 }
 function choose(value){selected=normalizeMood(value);reflect();onChange(selected)}
 custom.oninput=()=>choose(custom.value);
 if(selected&&!listedMood(selected)){more.open=true;custom.value=selected}
 picker.append(categoryView,specific,more,selection);draw();reflect();
 return {element:picker,get value(){return selected}};
}
