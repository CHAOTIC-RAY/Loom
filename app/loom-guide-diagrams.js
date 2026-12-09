import {floralIcon} from './floral-icons.js';

// The key idea remains real text. Icons and connecting lines are decorative.
const box=(shape,title,steps,caption,hub)=>({shape,title,steps,caption,hub});
const specs={
 cycle:box('sequence','How a cycle-day label is made',[
  ['dates','Record the start','The first day of the period you logged is Day 1.'],
  ['cycle','Count calendar days','Loom counts forward from that recorded start.'],
  ['journal','Update a date','Editing the saved start updates the label.']
 ],'These labels describe past or current records, not a prediction for the next period.'),
 flow:box('cluster','What makes a useful flow note',[
  ['dates','Duration','When bleeding began and ended, if you know.'],
  ['flow','Products and leaks','Changes of products you remember or any leaks you noticed.'],
  ['energy','Impact on your routine','Whether bleeding interrupted sleep, school, work or an activity.']
 ],'Product use adds context. It does not measure exact blood loss.','Your flow note'),
 products:box('cluster','Compare product types',[
  ['flow','Pads and period underwear','These are worn outside the body.'],
  ['notes','Tampons','These absorb blood inside the vagina.'],
  ['cycle','Menstrual cups','These collect menstrual blood.']
 ],'Choose what suits your comfort and routine, and follow the instructions for the specific product.','Period product options'),
 changes:box('sequence','Compare what was recorded',[
  ['dates','Check the dates','Look at the starts or other dates you actually saved.'],
  ['journal','Describe the change','Use your own words rather than a score or label.'],
  ['personal','Take a question','Bring the record if you want to talk with a clinician.']
 ],'A blank date means unrecorded. A shift in the dates cannot explain its cause.'),
 comfort:box('sequence','Observe, note, discuss',[
  ['symptoms','Notice what happened','Write when it started and what it felt like.'],
  ['notes','Note what helped','Describe anything you tried and how it affected your day.'],
  ['personal','Discuss if needed','Use your notes to explain the pattern to a clinician.']
 ],'A comfort note records your experience. It is not a diagnosis or treatment instruction.'),
 cramps:box('cluster','A clear note about cramps',[
  ['dates','Timing','When the pain showed up and how long you noticed it.'],
  ['symptoms','What it felt like','Describe the pain in your own words, including where you felt it.'],
  ['energy','Daily impact','What you had to pause, change or miss.']
 ],'Use the note to describe the experience, not to decide what caused it.','A cramp note'),
 pill:box('sequence','Keep the product instructions with the record',[
  ['pill','Name the pack','Use the name on the pack you actually use.'],
  ['guides','Find its leaflet','Use that product’s official patient instructions for questions.'],
  ['journal','Log the day','Record what happened without trying to infer a dose from the log.']
 ],'Loom records what you enter. It does not recommend a dose or determine protection.'),
 doseLog:box('cluster','What a pill entry means',[
  ['pill','Taken','You marked the day’s pill as taken.'],
  ['notes','Skipped','You marked the day’s pill as skipped.'],
  ['dates','Blank','There is no entry. Loom does not know what happened.']
 ],'These are record labels, not instructions about what to take next.','One date in your pill record'),
 bleeding:box('sequence','Keep bleeding and pill records separate',[
  ['flow','Record what you noticed','If you want, save the date and a description.'],
  ['journal','Keep the label','Bleeding entered in pill mode stays recorded bleeding.'],
  ['guides','Bring a question','If a change concerns you, use the product information or speak with a health professional.']
 ],'Loom does not count a bleeding entry in pill mode as the start of a natural cycle.'),
 journal:box('sequence','A small loop for your journal',[
  ['mood','Notice something','A feeling, energy level or symptom is enough.'],
  ['journal','Save what you choose','Write a note or record a detail; anything can stay blank.'],
  ['notes','Return if you want','Open the dated entry to correct or clear it.']
 ],'The mascot reflects a mood you chose, not a mood Loom inferred.'),
 clinician:box('cluster','Three details you can bring',[
  ['symptoms','What changed','Describe the concern in your own words.'],
  ['dates','When it started','Add dates you remember, or bring the calendar.'],
  ['energy','How it affects your day','Mention the activities that became harder or were interrupted.']
 ],'Medicine names or packages can help. You choose which notes to share.','Preparing for a clinician visit'),
 intimacy:box('sequence','Start with what feels comfortable',[
  ['mood','Notice your comfort','Think about what feels comfortable and what does not.'],
  ['personal','Share what you choose','Start with a sentence you are comfortable saying.'],
  ['guides','Find support if needed','Take questions about pain or sexual health to a qualified professional.']
 ],'You never need to log intimate details to use Loom.'),
 fertility:box('cluster','Records and predictions are different',[
  ['dates','What a record can show','The period dates you entered.'],
  ['patterns','What a record cannot tell you','When you ovulate or your chance of pregnancy.'],
  ['guides','Where to learn more','Read the linked source or bring a specific question to a clinician.']
 ],'Loom does not identify days that are safe for unprotected sex.','Understanding your cycle record'),
 hormones:box('sequence','Keep observations and questions separate',[
  ['notes','Write what you noticed','Record a change or concern in your own words.'],
  ['guides','Read the linked reference','Use it to clarify terms and make a list of questions.'],
  ['personal','Discuss your individual situation','Bring the questions you want to ask a health professional.']
 ],'A journal entry cannot measure your hormones or diagnose a condition.'),
};
const topicKeys={
 'Cycle basics':'cycle','Period comfort':'comfort','Your pill':'pill','Your journal':'journal',
 'Sex & fertility':'intimacy','Hormones':'hormones',
};
const overrides={
 flow:'flow',heavy:'flow',products:'products',changes:'changes',cramps:'cramps',
 'pill-record':'doseLog',bleeding:'bleeding',questions:'clinician',fertility:'fertility',
};
const el=(tag,cls,label)=>{
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(label)node.textContent=label;
 return node;
};
let diagramNumber=0;
export function guideDiagram(guide){
 const topic=guide?.topic;
 if(!Object.hasOwn(topicKeys,topic))return null;
 const tone=topicKeys[topic];
 const key=Object.hasOwn(overrides,guide.id)?overrides[guide.id]:tone;
 const {shape,title,steps,caption,hub}=specs[key];
 const root=el('figure','loom-guide-diagram');
 root.dataset.shape=shape;root.dataset.tone=tone;
 const cap=el('figcaption','loom-guide-diagram-caption');
 const heading=el('strong','loom-guide-diagram-title',title);
 heading.id='loom-guide-diagram-'+(++diagramNumber);
 cap.append(el('span','loom-diagram-eyebrow','AT A GLANCE'),heading);
 root.setAttribute('aria-labelledby',heading.id);
 root.append(cap);
 if(hub){
  const center=el('div','loom-diagram-hub');
  center.append(floralIcon(steps[0][0]),el('span','',hub));
  root.append(center);
 }
 const list=el(shape==='sequence'?'ol':'ul','loom-diagram-steps');
 list.setAttribute('role','list');
 for(const [index,[icon,label,body]] of steps.entries()){
  const row=el('li','loom-diagram-step');
  const tag=el('div','loom-diagram-badge');
  tag.setAttribute('aria-hidden','true');
  tag.append(floralIcon(icon));
  if(shape==='sequence')tag.append(el('span','loom-diagram-number',String(index+1)));
  const detail=el('div','loom-diagram-step-text');
  detail.append(el('strong','loom-diagram-step-title',label),el('p','loom-diagram-step-copy',body));
  row.append(tag,detail);
  if(shape==='sequence'&&index<steps.length-1)row.append(floralIcon('next','loom-diagram-arrow'));
  list.append(row);
 }
 root.append(list,el('p','loom-diagram-footer',caption));
 return root;
}
