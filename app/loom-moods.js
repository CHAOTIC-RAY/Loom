// Emotions belong to Mood. Physical energy remains a separate check-in.
export const moodGroups=Object.freeze([
 ['Joy','Happy','Joyful','Amused','Excited','Delighted','Cheerful','Playful','Proud','Grateful','Relieved','Hopeful','Inspired','Curious','Surprised','Amazed'],
 ['Calm','Steady','Calm','Content','Peaceful','Relaxed','Safe','Centered','Grounded','Comforted','Reassured','Confident','Trusting','At ease'],
 ['Connection','Tender','Loved','Loving','Affectionate','Connected','Accepted','Appreciated','Empathetic','Compassionate','Moved','Nostalgic','Sentimental'],
 ['Sadness and loss','Sad','Down','Lonely','Disappointed','Hurt','Heartbroken','Grieving','Discouraged','Hopeless','Dejected','Rejected','Let down'],
 ['Fear and worry','Anxious','Worried','Afraid','Nervous','Uneasy','Overwhelmed','Stressed','Insecure','Vulnerable','Alarmed','Dread','Apprehensive','Panicked'],
 ['Anger and aversion','Angry','Frustrated','Annoyed','Irritable','Resentful','Bitter','Disgusted','Contemptuous','Jealous','Envious','Indignant','Betrayed'],
 ['Self-conscious','Embarrassed','Ashamed','Guilty','Regretful','Self-conscious','Awkward','Mortified','Humbled'],
 ['Mixed or hard to name','Confused','Unsure','Conflicted','Bittersweet','Ambivalent','Disconnected','Numb','Bored','Indifferent','Restless','Distracted'],
].map(group=>Object.freeze(group)));
export const quickMoods=Object.freeze(['Happy','Steady','Tender','Sad','Anxious','Angry']);
export const moods=Object.freeze(moodGroups.flatMap(([, ...values])=>values));
// Display labels can be friendlier without rewriting existing private records.
const labels={
 Steady:'Even-keeled',Tender:'Soft-hearted',Dejected:'Deflated',Dread:'Full of dread',
 Apprehensive:'Bracing for it',Contemptuous:'Scornful',Indignant:'Upset by unfairness',
 Mortified:'Deeply embarrassed',Ambivalent:'Of two minds',Indifferent:'Unbothered',
 Disconnected:'Detached',Distracted:'Mind elsewhere'
};
const groupLabels={Joy:'Joy & excitement',Calm:'Calm & steady',Connection:'Closeness & care',
 'Sadness and loss':'Hurt & sadness','Fear and worry':'Fear & worry','Anger and aversion':'Anger & irritation',
 'Self-conscious':'Awkwardness, guilt & shame','Mixed or hard to name':'Mixed or hard to name'};
export const moodLabel=value=>Object.hasOwn(labels,value)?labels[value]:value;
export const moodGroupLabel=value=>groupLabels[value]||value;
const catalog=new Map(moods.flatMap(value=>[[value.toLowerCase(),value],[moodLabel(value).toLowerCase(),value]]));
const families=new Map(moodGroups.flatMap(([family,...values])=>values.map(value=>[value,family])));
export const energyWords=/^(?:(?:very |really )?(?:tired|drained|exhausted|worn out|sleepy|fatigued|fatigue|sluggish|energized|energetic)|(?:low|medium|high) energy|low on energy)$/iu;
export const listedMood=value=>catalog.get(typeof value==='string'?value.toLowerCase():'')||null;
export function normalizeMood(value){
 if(typeof value!=='string')return null;
 const clean=value.normalize('NFC').trim().replace(/\s+/gu,' ');
 if(clean.length>48||!/[\p{L}]/u.test(clean)||/[\p{Cc}\p{Cf}]/u.test(clean)||energyWords.test(clean))return null;
 return listedMood(clean)||clean;
}
export function moodFamily(value){
 return families.get(listedMood(value))||'';
}
export function emberMoodExpression(value){
 if(value==='Sleepy'||value==='Low energy')return value; // Preserve displays for older entries.
 const family=moodFamily(value);
 return {Joy:'Joyful',Calm:'Calm',Connection:'Tender','Sadness and loss':'Worried','Fear and worry':'Worried','Anger and aversion':'Worried', 'Self-conscious':'Tender'}[family]||'Tender';
}
