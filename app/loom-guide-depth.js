// Source-checked educational notes for the guide reader. Not clinical advice.
const flowSource='https://www.nhs.uk/conditions/heavy-periods/';
const diarySource='https://www.nhs.uk/conditions/periods/period-problems/';
const periodsSource='https://www.nhs.uk/conditions/periods/';
const flowSources=[{label:'NHS: Heavy periods',url:flowSource},{label:'NHS: Period problems and keeping a symptom diary',url:diarySource}];
const entries=new Map([
 ['flow',{
  sections:[
   {title:'Make one useful entry',bullets:[
    'Record when bleeding began. Add the end date once you know it.',
    'Use your own words for the flow. Note days when you changed products more often than usual, used backup protection, or noticed a leak.',
    'Write down what you had to change about your day, like waking overnight or missing an activity.'
   ]},
   {title:'What a note can look like',paragraphs:[
    'Example only: "On the second day I changed my usual pad more often, leaked through my clothes, and left work early. The next day felt closer to my usual flow."',
    'That note describes what happened. It does not measure blood loss or explain its cause. If you forget a detail, leave it blank.'
   ]},
   {title:'Taking your notes to an appointment',paragraphs:[
    'Use your dates to describe what changed and when. The NHS recommends talking to a healthcare professional if heavy bleeding continues or interferes with your routine, or if you bleed between periods or after sex. You do not need a complete diary before asking for help.'
   ]}
  ],sources:flowSources
 }],
 ['heavy',{
  sections:[
   {title:'Describe what changed',bullets:[
    'Say when you first noticed a change in your usual bleeding.',
    'Include how often you changed or emptied your usual product, whether you needed backup protection, and whether you leaked.',
    'Mention what it interrupted, such as sleep, school, work, or leaving the house.'
   ]},
   {title:'A way to start the conversation',paragraphs:[
    'Example only: "My recent periods have been heavier for me. I wake up to change products, and I have to plan around the bleeding."'
   ]}
  ],sources:flowSources
 }],
 ['cycle-days',{
  sections:[
   {title:'Try it with example dates',bullets:[
    'If the period starts on a Tuesday, Tuesday is day 1.',
    'Wednesday is day 2 and Thursday is day 3, even if you did not open Loom on Wednesday.',
    'The next recorded period start begins a new count. A day label is a record, not a prediction of your next period or ovulation.'
   ]},
   {title:'When an entry is missing',paragraphs:[
    'An empty date only means nothing was recorded. If you learn the date later, edit the original record rather than guessing just to complete the calendar.'
   ]}
  ],sources:[{label:'NHS: Periods',url:periodsSource}]
 }]
]);
export const guideDepth=id=>entries.get(id)||null;
