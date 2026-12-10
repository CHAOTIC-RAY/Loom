import {validGuide} from '../knowledge/validate.mjs';
import {bundledGuideEvidence} from '../app/loom-guide-evidence.js';
export {composeGuideDraft,composeSourceGuide} from '../app/loom-guide-evidence.js';

// Each card points at an exact, previously validated editorial revision. We use
// full editorial summaries/paragraphs, never text invented by the model.
const policies=Object.freeze({
 cycles:['Understanding cycle timing','cycle-basics','recording-period-symptoms'],
 mood:['Mood and the menstrual cycle','mood-and-cycle','recording-period-symptoms'],
 pill:['Getting to know the combined pill','combined-pill-basics','cycle-basics'],
 pcos:['Understanding PCOS and PMOS','pcos-pmos-basics','cycle-basics'],
 libido:['Understanding changes in sex drive','changes-in-sex-drive','mood-and-cycle'],
 symptoms:['Keeping track of period symptoms','recording-period-symptoms','cycle-basics']
});
const records=Object.freeze({
 'cycle-basics':['cycles','https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/','What starts a cycle','How cycle timing is counted'],
 'mood-and-cycle':['mood','https://www.nhs.uk/conditions/pre-menstrual-syndrome/','What can change before a period','Why patterns can differ'],
 'combined-pill-basics':['pill','https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/what-is-it/','What the combined pill is','How it differs from other pills'],
 'pcos-pmos-basics':['pcos','https://www.nhs.uk/conditions/polyendocrine-metabolic-ovarian-syndrome-pmos/','What the name refers to','What cycle changes do and don’t tell you'],
 'changes-in-sex-drive':['libido','https://www.nhs.uk/symptoms/loss-of-libido/','Why sex drive can change','Factors that can play a part'],
 'recording-period-symptoms':['symptoms','https://www.nhs.uk/conditions/periods/period-problems/','What a diary can capture','What a symptom log can and cannot show']
});
const FORBIDDEN=/[<>\p{C}]|https?:\/\//iu;
const VERIFY_DAYS=365;
const safeText=(v,max)=>typeof v==='string'&&v.length>0&&v.length<=max&&!FORBIDDEN.test(v);

export const guideDraftPrompt=[
 'Assemble a short general-education reading for Loom using only the supplied public editorial cards. No real person or question was supplied.',
 'Return a JSON array of two or three unique card IDs, nothing else. Select both cards marked core and start with id "intro". Show supporting context last only if directly useful.',
 'Never create prose, medical claims, advice, links, treatments, diagnoses, instructions or extra keys. If nothing fits, return an empty array.'
].join(' ');

export function guideDraftEvidence(topic,catalogue,now=Date.now()){
 const bundled=bundledGuideEvidence(topic,now);
 if(bundled)return bundled;
 if(!Object.hasOwn(policies,topic)||catalogue?.version!==1||!Array.isArray(catalogue.items))return null;
 const [title,core,extra]=policies[topic],items=catalogue.items;
 const source=id=>{
  const candidates=items.filter(item=>item?.id===id);
  const row=candidates.length===1?candidates[0]:null;
  const [family,url]=records[id];
  return validGuide(row)&&row.revision===1&&row.topic===family&&row.sourceUrl===url&&
   Date.parse(row.verifiedOn)<=now&&now-Date.parse(row.verifiedOn)<(VERIFY_DAYS+1)*86400000&&
   safeText(row.summary,300)&&safeText(row.body,500)&&safeText(row.sourceTitle,180)?row:null;
 };
 const primary=source(core);if(!primary)return null;
 const secondary=source(extra);
 const cite=row=>({title:row.sourceTitle,url:row.sourceUrl});
 const cards=[
  {id:'intro',core:true,heading:records[core][2],text:primary.summary,source:cite(primary)},
  {id:'basics',core:true,heading:records[core][3],text:primary.body,source:cite(primary)},
  ...(secondary?[{id:'context',core:false,heading:records[extra][2],text:secondary.summary,source:cite(secondary)}]:[])
 ];
 return {title,cards};
}
