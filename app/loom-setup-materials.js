import {guide} from './guides.js';
import {catalogGuides} from './knowledge-library.js';
import {buildGuideIndex,searchGuideIndex} from './loom-guide-search.js';

// These are educational topics, not choices about the person's health.
export const setupMaterialTopics=Object.freeze([
 ['Period flow','period flow'],
 ['Period pain','period pain'],
 ['Irregular periods','irregular periods'],
 ['Mood & PMS','PMS'],
 ['Pill routines','pill record'],
 ['Sexual wellbeing','intimacy'],
 ['Hormones & PCOS','PCOS'],
 ['Fertility','fertility'],
 ['Endometriosis','endometriosis'],
 ['Contraception & bleeding','effects of contraception on periods']
]);
const cues=Object.freeze([
 [/\b(?:pcos|pmos|polycystic)\b/u,'PCOS'],
 [/\b(?:ncah|congenital adrenal hyperplasia)\b/u,'NCAH'],
 [/\b(?:menopause|perimenopause|hot flushes|hot flashes)\b/u,'menopause'],
 [/\bendometriosis\b/u,'endometriosis'],
 [/\b(?:heavy bleeding|heavy periods?|heavy flow)\b/u,'heavy periods'],
 [/\b(?:light bleeding|flow|spotting|leaks?)\b/u,'period flow'],
 [/\b(?:cramps?|period pain|painful periods?)\b/u,'period pain'],
 [/\b(?:irregular|missed periods?|late periods?)\b/u,'irregular periods'],
 [/\b(?:pms|pmdd|premenstrual|mood swings?)\b/u,'PMS'],
 [/\b(?:mini pill|minipill|progestogen.only)\b/u,'mini pill'],
 [/\b(?:combined pill|hormonal birth control|hormonal contraception)\b/u,'combined pill'],
 [/\b(?:pill|pills|contraception)\b/u,'pill record'],
 [/\b(?:libido|sex drive|sexual desire)\b/u,'libido'],
 [/\b(?:intimacy|sexual wellbeing|sexual comfort)\b/u,'intimacy'],
 [/\b(?:fertility|ovulation|conceive)\b/u,'fertility'],
 [/\b(?:hormones?)\b/u,'Hormones'],
 [/\b(?:journal|symptom diary)\b/u,'symptom diary'],
 [/\b(?:periods?|cycles?|menstrual)\b/u,'cycle tracking']
]);
const official=[
 [/\bendometriosis\b/u,'nhs-endometriosis','Endometriosis','https://www.nhs.uk/conditions/endometriosis/'],
 [/\b(?:irregular|missed periods?|late periods?)\b/u,'nhs-irregular-periods','Irregular periods','https://www.nhs.uk/symptoms/irregular-periods/'],
 [/\b(?:effects? of contraception|bleeding on the pill|spotting on the pill)\b/u,'nhs-contraception-periods','Effects of contraception on periods','https://www.nhs.uk/contraception/choosing-contraception/effects-on-periods/'],
 [/\b(?:pcos|pmos|polycystic)\b/u,'nhs-pmos','Polyendocrine metabolic ovarian syndrome (PMOS)','https://www.nhs.uk/conditions/polyendocrine-metabolic-ovarian-syndrome-pmos/'],
 [/\bpms\b|\bpremenstrual\b/u,'nhs-pms','Premenstrual syndrome (PMS)','https://www.nhs.uk/conditions/pre-menstrual-syndrome/'],
];
const generalCues=new Set(['cycle tracking','Hormones','pill record','period flow']);
const fold=value=>value.normalize('NFKC').toLowerCase().replace(/[\u2019\u2018]/gu,"'").replace(/\s+/gu,' ').trim();

export function findSetupMaterials(query,{catalog=catalogGuides()}={}){
 if(typeof query!=='string'||query.trim().length===0||query.length>160)return [];
 const raw=fold(query),index=buildGuideIndex({active:catalog});
 // Try the wording as a generic guide search. For phrased personal questions,
 // match only explicit topic words locally; names, narrative, and dates are never sent or retained.
 const hits=searchGuideIndex(raw,index,4);
 const found=cues.filter(([pattern])=>pattern.test(raw));
 const explicit=[...new Set(found.map(([,topic])=>topic).filter(Boolean))];
 const narrowed=explicit.some(topic=>!generalCues.has(topic))?explicit.filter(topic=>!generalCues.has(topic)):explicit;

 const alternatives=narrowed.slice(0,3).flatMap(topic=>searchGuideIndex(topic,index,2));
 const lookup=new Map(catalog.map(g=>[g.id,g]));
 const byId=new Map([...hits,...alternatives].map(hit=>[hit.id,hit]));
 const matches=[...byId.values()].flatMap(hit=>{
  const item=guide(hit.id)||lookup.get(hit.id);
  const url=hit.type==='reference'?hit.source:item?.source;
  if(!url)return [];
  return [{id:hit.id,title:hit.title,summary:hit.summary,type:hit.type,sourceLabel:hit.sourceLabel,reviewLabel:hit.reviewLabel,url}];
 });
 const verified=official.filter(([test])=>test.test(raw)).map(([,id,title,url])=>({id,title,url,type:'reference',sourceLabel:'NHS',reviewLabel:'Official source link'}));
 const seen=new Set();
 return [...matches.slice(0,1),...verified,...matches.slice(1)].filter(r=>{if(seen.has(r.url))return false;seen.add(r.url);return true;}).slice(0,4);
}

export function renderSetupMaterials({node,add,button,sourceLink}){
 const heading=Object.assign(node('h3','Find materials','loom-setup-materials-title'),{id:'loom-setup-materials-title'});
 const section=add(node('section',null,'loom-setup-materials'),heading,
  node('p','Explore a topic without changing your setup answers. Search stays on this device.','muted'));
 section.setAttribute('aria-labelledby',heading.id);
 const query=Object.assign(node('input'),{
  id:'loom-setup-material-query',type:'search',maxLength:160,placeholder:'e.g. How can I track cramps?',
  autocomplete:'off',spellcheck:false
 });
 query.setAttribute('autocorrect','off');query.setAttribute('enterkeyhint','search');
 const field=Object.assign(node('label','Write what you want to learn about'),{htmlFor:query.id});
 const output=node('div',null,'loom-setup-material-results');output.id='loom-setup-material-results';
 const status=node('p',null,'loom-setup-material-status muted');status.setAttribute('role','status');
 const picks=node('div',null,'loom-setup-material-topics');picks.setAttribute('role','group');picks.setAttribute('aria-label','Educational topics to explore. Scroll to see more.');
 const submit=Object.assign(node('button','Find materials','quiet'),{type:'submit'});
 const form=add(node('form',null,'loom-setup-material-search'),field,add(node('div',null,'loom-setup-material-controls'),query,submit));
 function go(value){
  output.replaceChildren();
  if(!value.trim()){status.textContent='Enter a topic, or pick one above.';return;}
  const results=findSetupMaterials(value);
  if(!results.length){status.textContent="No matching material in Loom's library. Try a different topic or a shorter phrase.";return;}
  status.textContent=results.length+(results.length===1?' educational match.':' educational matches.')+' These are general resources, not a diagnosis.';
  for(const hit of results){
   const link=sourceLink('Open source',hit.url);
   link.setAttribute('aria-label','Open source for '+hit.title);
   const row=add(node('article',null,'loom-setup-material'),node('h4',hit.title),
    hit.type==='guide'&&hit.summary&&node('p',hit.summary),
    node('p',hit.sourceLabel+' · '+hit.reviewLabel,'muted'),link);
   row.dataset.setupMaterial=hit.id;
   output.append(row);
  }
 }
 for(const [label,term] of setupMaterialTopics){
  picks.append(button(label,()=>{query.value=term;go(term)},'quiet loom-setup-material-topic'));
 }
 query.addEventListener('input',()=>{status.textContent='';output.replaceChildren()});
 form.addEventListener('submit',event=>{event.preventDefault();go(query.value);});
 return add(section,picks,node('p','Swipe or scroll for more topics.','muted loom-setup-material-scroll-tip'),form,status,output);
}
