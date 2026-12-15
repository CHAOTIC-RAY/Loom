import {listedMood,moodGroups,moodGroupLabel,moodLabel,normalizeMood,quickMoods} from './loom-moods.js';

export function createMoodPicker({node,initial,onChange=()=>{}}){
 const picker=node('div',null,'loom-mood-picker');
 let selected=normalizeMood(initial);
 const quick=node('div',null,'loom-mood-quick');
 quick.setAttribute('role','group');quick.setAttribute('aria-label','Quick moods');
 const selection=node('p',null,'loom-mood-selection');
 selection.setAttribute('role','status');
 const more=node('details',null,'loom-mood-more');
 const summary=node('summary','More emotions');
 const select=node('select');
 select.setAttribute('aria-label','Browse emotions');
 const custom=Object.assign(node('input'),{type:'text',maxLength:48,placeholder:'In your own words',autocomplete:'off'});
 const browse=node('label','Browse by feeling');
 const own=node('label','Or name your own emotion');
 select.append(Object.assign(node('option','Choose an emotion'),{value:''}));
 for(const [family,...values] of moodGroups){
  const group=Object.assign(node('optgroup'),{label:moodGroupLabel(family)});
  for(const mood of values)group.append(Object.assign(node('option',moodLabel(mood)),{value:mood}));
  select.append(group);
 }
 browse.append(select);own.append(custom);
 more.append(summary,browse,own);
 const controls=quickMoods.map(mood=>{
  const item=Object.assign(node('button',moodLabel(mood),'quiet'),{type:'button'});
  item.onclick=()=>{select.value='';custom.value='';choose(mood)};
  quick.append(item);return [mood,item];
 });
 function reflect(){
  for(const [mood,item] of controls)item.setAttribute('aria-pressed',String(mood===selected));
  selection.textContent=selected?'Selected: '+moodLabel(selected):custom.value.trim()?'Name an emotion here. Energy has its own check-in.':initial&&!normalizeMood(initial)?'Previously logged: '+initial:'Choose an emotion to log.';
 }
 function choose(value){selected=normalizeMood(value);reflect();onChange(selected)}
 select.onchange=()=>{custom.value='';choose(select.value)};
 custom.oninput=()=>{select.value='';choose(custom.value)};
 if(selected&&!quickMoods.includes(selected)){
  more.open=true;
  if(listedMood(selected))select.value=selected;else custom.value=selected;
 }
 picker.append(quick,more,selection);reflect();
 return {element:picker,get value(){return selected}};
}
