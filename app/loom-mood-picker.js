import {listedMood,moodGroups,moodGroupLabel,moodLabel,normalizeMood,quickMoods} from './loom-moods.js';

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
 let selected=normalizeMood(initial);
 const intro=node('p','Pick a mood that feels close. It doesn’t have to be exact.','talk-hint');
 const selection=node('p',null,'loom-mood-selection');
 selection.setAttribute('role','status');
 const more=node('details',null,'loom-mood-more');
 const summary=node('summary','Browse all moods');
 const search=Object.assign(node('input'),{type:'search',placeholder:'Try “hurt” or “worried”',autocomplete:'off'});
 const browser=node('div',null,'loom-mood-guide');
 const find=node('label','Find a mood');find.append(search);
 const extra=node('details',null,'loom-mood-more');
 const custom=Object.assign(node('input'),{type:'text',maxLength:48,placeholder:'e.g. homesick but hopeful',autocomplete:'off'});
 const own=node('label','Name your mood');own.append(custom);
 extra.append(node('summary','Use my own words'),own);
 const makeButton=(mood)=>Object.assign(node('button',moodLabel(mood),'quiet'),{
  type:'button',onclick:()=>{custom.value='';choose(mood)}
 });
 function choices(values,label){
  const group=node('div',null,'loom-mood-quick');
  group.setAttribute('role','group');group.setAttribute('aria-label',label);
  for(const mood of values){const item=makeButton(mood);item.dataset.mood=mood;group.append(item);}
  return group;
 }
 const quick=choices(quickMoods,'Quick moods');
 function draw(){
  const query=search.value.normalize('NFKC').toLowerCase().trim();
  browser.replaceChildren();
  moodGroups.forEach(([family,...values],i)=>{
   const title=moodGroupLabel(family);
   const groupMatches=title.toLowerCase().includes(query)||cues[i].toLowerCase().includes(query);
   const matches=groupMatches?values:values.filter(mood=>mood.toLowerCase().includes(query)||moodLabel(mood).toLowerCase().includes(query));
   if(!matches.length)return;
   const section=node('section',null,'loom-mood-catalog-group');
   section.append(node('h3',title),node('p',cues[i],'talk-hint'),choices(matches,title));
   browser.append(section);
  });
  if(!browser.childElementCount)browser.append(node('p','No matching mood. Try another word or choose “Use my own words.”','talk-hint'));
  reflect();
 }
 function reflect(){
  for(const item of picker.querySelectorAll('[data-mood]'))item.setAttribute('aria-pressed',String(item.dataset.mood===selected));
  selection.textContent=selected?'Selected: '+moodLabel(selected):custom.value.trim()?'Name a mood here. Energy has its own check-in.':
   initial&&!normalizeMood(initial)?'Previously logged: '+initial:'';
 }
 function choose(value){selected=normalizeMood(value);reflect();onChange(selected)}
 search.oninput=draw;
 custom.oninput=()=>choose(custom.value);
 if(selected&&!listedMood(selected)){extra.open=true;custom.value=selected}
 more.append(summary,find,browser);
 picker.append(intro,quick,more,extra,selection);draw();
 return {element:picker,get value(){return selected}};
}
