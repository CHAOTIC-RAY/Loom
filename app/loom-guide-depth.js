import {researchGuideDepth} from './loom-guide-research.js';
import {bookGuideDepth} from './loom-guide-books.js';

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

const combinedLeaflet='https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/how-to-take-it/';
const miniLeaflet='https://www.nhs.uk/contraception/methods-of-contraception/progestogen-only-pill/missed-or-extra-pill/';
const painSource='https://www.nhs.uk/symptoms/period-pain/';
const fertilitySource='https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/';
const ref=(label,url)=>({label,url});
const chapter=(title,paragraph,...bullets)=>({title,paragraphs:[paragraph],bullets});
const read=(id,sections,sources=[])=>entries.set(id,{sections,sources});
const recordCycle=chapter('Two starts, one cycle length',
 'If one period begins on March 3 and the next begins on March 31, the start dates are 28 days apart. March 30 is day 28 of the first cycle; March 31 starts the next one. How many days you bled is a separate number.',
 'Check start dates before interpreting a short or long interval.','If an entire period was not recorded, do not interpret the gap as a measured cycle.');
const preparePill=chapter('What to have ready when asking a pharmacist',
 'Questions about missed doses can be time-sensitive. Have the box or leaflet to hand and ask a pharmacist or prescriber promptly if you are unsure, rather than waiting for Loom to show a pattern.',
 'Give the exact product name and which tablet you were due to take.','Share the scheduled time and when you last took a tablet, if known.','If you think you may need emergency contraception, say so when you ask for help.');
read('cycle-basics',[recordCycle,
 chapter('An example of incomplete data','A 56-day gap between two recorded starts may represent one long cycle or two shorter cycles with an unrecorded period. The dates alone do not tell you which.'),
 chapter('What Loom does not measure','A calendar uses dates you entered. It does not check hormone levels, observe ovulation or determine whether unprotected sex can result in pregnancy.')],[ref('NHS: Fertility in the menstrual cycle',fertilitySource)]);
entries.get('cycle-days').sections.push(recordCycle);
entries.get('heavy').sections.push(chapter('Keep the impact visible',
 'If you can, describe a particular day rather than averaging the whole period. Clinicians can use details about how bleeding affects your life even when you do not know how much blood you lost.',
 'Did you wake to change your product?','Did you need two products at once or plan around bathroom access?','Did you miss a planned activity? The diary helps the conversation; it is not a requirement for getting care.'));
read('products',[
 chapter('Compare the trade-offs','Think about where you can change a product, how easy it is to carry, whether you want to wash something reusable, and whether an internal product feels comfortable. You can use different options on different days.'),
 chapter('Read the instructions before you need them','Check the product guidance for changing, cleaning or disposal. Instructions vary by product. If a product is uncomfortable, you do not need to keep using it.',
 'Reusable products need cleaning and drying according to their instructions.','Carry a spare or an alternative if you are trying a new product away from home.'),
 chapter('Notice problems without blaming the product','A single leak can reflect fit, activity or timing. If you repeatedly need to change much more often than usual or bleeding disrupts your routine, describe that change to a healthcare professional.')
],[ref('NHS: When heavier flow is worth discussing',flowSource)]);
read('changes',[recordCycle,
 chapter('Log context, not a cause','Changes may coincide with a different contraceptive method, stress, or a new stage of life. A log records the timing; it cannot tell you which factor caused a change.',
 'Leave uncertain dates unconfirmed.','Note whether a change repeated, and add any symptoms you want to discuss.'),
 chapter('When to use something other than the calendar','If pregnancy is possible, follow the instructions for a pregnancy test or ask a healthcare professional. If your usual pattern changes or periods keep becoming irregular, discuss the recorded dates with a clinician.')
],[ref('NHS: Irregular periods','https://www.nhs.uk/symptoms/irregular-periods/')]);
const painRecord=chapter('A log a clinician can use','Write down when the pain started compared with bleeding, what part of the body hurt, and an activity that became hard. Your own words are useful even without a number.',
 'For example: Day 1, lower abdomen and back, too uncomfortable to stay in class.','Note if pain also happens away from your period or with sex, peeing or pooing.');
read('cramps',[painRecord,
 chapter('An isolated note versus a pattern','Compare the timing across entries, but avoid rating a month as normal simply because it happened before. Repeated pain that interferes with daily life deserves attention.'),
 chapter('Who to speak to','Ask for medical advice for pain that keeps interrupting daily life. Seek urgent medical advice if pain is severe or worse than usual and pain relief has not helped, as the NHS recommends.')
],[ref('NICE: When endometriosis should be considered','https://www.nice.org.uk/guidance/ng73/chapter/Recommendations')]);
read('comfort',[
 chapter('Pick one manageable thing','A warm bath or a wrapped heat pad, or gentle movement if it feels right, are different options. A low-effort choice is fine; stop if something feels worse.'),
 chapter('Notice what was useful','A line like “Warm shower helped me relax, but I still couldn’t sleep” is more useful to you later than an all-or-nothing rating. You do not need to track on days when that feels like another task.'),
 chapter('Comfort and care are separate','An option that helps you through a day does not explain the pain. If pain is severe, changes, or repeatedly affects your routine, use the linked NHS advice to decide when to seek care.')
],[ref('NHS: Period pain and when to get help',painSource)]);
const combinedChapters=[
 chapter('Active tablets, dummy tablets, and breaks','Some combined pill packs provide active tablets and no tablets for part of the schedule. Others include tablets with no hormones so there is a tablet each day. Instructions vary, including how to handle a late start.',
 'Use the booklet from your exact pack, not tablet colour alone.','Only enter a separate tablet-free break if your instructions call for one.'),
 preparePill,
 chapter('What the Loom pack view means','The pack view can display the schedule you entered and the dates you marked. It does not test whether you ovulated, decide if you are protected, or tell you whether to change a dose.')
];
read('combined',combinedChapters,[ref('NHS: Taking the combined pill',combinedLeaflet)]);
read('combined-pill-basics',combinedChapters,[ref('NHS: Taking the combined pill',combinedLeaflet)]);
read('mini',[
 chapter('Why the exact product matters','Progestogen-only pills have different instructions for late tablets depending on the formulation. The same delay can mean different things for different products. Look for the exact name and use its leaflet.'),
 preparePill,
 chapter('Make the app reflect what you know','Save the pack name and scheduled days if you want. A blank can mean you did not log a tablet. Do not use the absence of a log to decide whether to take a new tablet.')
],[ref('NHS: A missed progestogen-only pill',miniLeaflet)]);
read('pill-record',[
 chapter('Tell a missing record from a missed dose','Taken means you recorded taking it. Skipped means you recorded not taking it. Blank means unknown. The date is a memory aid rather than a confirmation of what happened.'),
 chapter('Correct an old date in place','When you find new information, open the original date and correct that record. Keep dates blank when you are genuinely unsure so a pharmacist can see which facts are uncertain.'),
 preparePill
],[ref('NHS: Combined pill instructions',combinedLeaflet),ref('NHS: Progestogen-only pill instructions',miniLeaflet)]);
read('bleeding',[
 chapter('Record the bleeding separately from the pill','If you use the pill, keep the date and impact of bleeding distinct from the tablet record. They can appear close together without proving that a particular dose caused the bleeding.'),
 chapter('Make the record useful','You could note how many days it lasted, spotting versus flow, whether it had happened before, and any pain or disruption. Bring your product name if you ask a clinician.'),
 chapter('Do not use bleeding to judge protection','Bleeding, no bleeding, and a complete-looking log do not tell Loom whether contraception is effective. When you have a missed-pill or product question, use the leaflet and get product-specific advice.')
],[ref('NHS: Taking the combined pill',combinedLeaflet),ref('NHS: A missed progestogen-only pill',miniLeaflet)]);
read('journal',[
 chapter('Start with what happened','An easy first line is one thing you noticed and one detail about your day. For example: “I felt drained after a late night. A quiet lunch helped.” You do not have to explain why.'),
 chapter('Write on your own or with Loom','Use the top card in Journal to write on your own, or tap the Loom character for guided questions. The guided flow saves a short summary on this device when you finish; you can open the dated entry to edit it.'),
 chapter('Compare without making a diagnosis','If you see a repeat, write it as an observation: “This happened before two periods.” A journal cannot tell whether a mood or symptom was due to hormones. Leave the words or dates you do not want to track blank.')
]);
read('questions',[
 chapter('Lead with the problem you want addressed','Start with the change and how it affects your life, then give a recent concrete example. A useful opener might be: “Over the last few months, pain has kept me home from work on the first day.”'),
 chapter('Bring a short timeline','Use the facts you know: dates, duration, symptoms, impact, medicines or contraceptives you currently use, and anything you tried. You do not need to share your entire Journal.'),
 chapter('Leave knowing what comes next','Ask what options are being considered, what the next step is, and when you should get back in touch if things worsen or do not improve. A partial diary is still worth bringing.')
],[ref('NHS: Period problems and keeping a diary',diarySource)]);
read('intimacy',[
 chapter('Bring up comfort outside the moment','Choose a quiet time to say what feels good, what you would rather avoid, or what makes it hard to be present. Listening and a pause can be the whole first conversation. Agreement to one thing is not agreement to something else.'),
 chapter('Make room for a no','Try “I’d like closeness tonight, but I don’t want sex,” or “Can we stop for now?” You do not owe a reason, and tracking intimacy is optional.'),
 chapter('Separate a conversation from a health concern','If sex repeatedly hurts, you have bleeding after sex, or you are worried about a sexual health issue, speak with a qualified healthcare professional. You can describe what you noticed without assigning it a cause.')
],[ref('NHS: Heavy bleeding and bleeding after sex',flowSource),ref('NHS: Sexual health','https://www.nhs.uk/live-well/sexual-health/')]);
read('fertility',[
 recordCycle,
 chapter('Prediction, observation, and confirmation are different','A prediction estimates what might happen in the future. A period entry records what you noticed. Neither, by itself, confirms ovulation or identifies days when unprotected sex cannot result in pregnancy.'),
 chapter('Match your question to the right source','If you want to avoid pregnancy, use guidance on contraception rather than the dates in Loom. If you are trying to conceive or have questions about irregular periods, discuss what you have noticed with a healthcare professional.')
],[ref('NHS: Fertility in the menstrual cycle',fertilitySource)]);
read('mood-and-cycle',[
 chapter('Compare dates and daily impact','Feelings, sleep and energy can change for many reasons. If you want to understand timing, write down when a change begins, when it eases, and whether it affects work, school or relationships.'),
 chapter('Include days when you feel like yourself','It is easy to remember the worst days. A brief note on an ordinary day is a useful comparison. NHS guidance suggests keeping a diary for at least two cycles when discussing suspected PMS.'),
 chapter('The calendar is not a diagnosis','Record the timing without assigning the cause to hormones. If symptoms affect your daily life, bring your notes to a clinician. You do not have to wait two cycles before seeking help.')
],[ref('NHS: Premenstrual syndrome and symptom diaries','https://www.nhs.uk/conditions/pre-menstrual-syndrome/')]);
read('pcos-pmos-basics',[
 chapter('Look beyond the period calendar','If you are preparing for a visit, it can help to mention changes you noticed beyond bleeding dates, such as skin or hair changes, and what you hope to get help with. Those observations alone do not establish a diagnosis.'),
 chapter('Ask about the assessment, not one result','Ask the clinician which other explanations they are considering and what any proposed tests are meant to show. A tracker or isolated symptom is not a substitute for an assessment.'),
 chapter('The next steps depend on your priorities','Tell your clinician whether your main concern is period regularity, skin or hair symptoms, fertility, or something else. Keep the plan you agree with them separate from what Loom shows in its log.')
],[ref('NHS: PCOS / PMOS','https://www.nhs.uk/conditions/polyendocrine-metabolic-ovarian-syndrome-pmos/')]);
read('changes-in-sex-drive',[
 chapter('Describe a change only if it matters to you','Desire can vary. Start with how you feel about the change rather than comparing yourself with a partner, a past version of yourself or an expected amount of sex.'),
 chapter('Consider context without blaming yourself','If you choose to keep a note, record what else was happening, such as a stressful week, a change in medication, or discomfort. These are conversation starters, not proof that one thing caused another.'),
 chapter('When to ask for help','If the change is bothering you, or you suspect a medicine might be involved, ask a healthcare professional. Do not stop a prescribed medicine on the basis of a tracker entry.')
],[ref('NHS: Loss of libido','https://www.nhs.uk/symptoms/loss-of-libido/')]);
read('recording-period-symptoms',[
 painRecord,
 chapter('Track only what is useful','You can record a body symptom, a feeling, and a short impact statement, or just one of these. You do not need to complete all fields to make a useful entry.'),
 chapter('Prepare one example and one question','Choose an entry that describes a change well. A clinician may learn more from “I had to leave work early twice” than from a long list with no dates or daily impact.')
],[ref('NHS: Period problems',diarySource)]);

export const guideDepth=id=>entries.get(id)||researchGuideDepth(id)||bookGuideDepth(id)||null;
