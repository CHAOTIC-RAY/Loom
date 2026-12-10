import {validGuide} from '../knowledge/validate.mjs';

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

// Source pages checked 2026-12-10; respect the publisher's posted review date.
// These original summaries intentionally describe multiple methods and uncertainty.
const sideEffectCards=[
 {id:'intro',core:true,heading:'Hormonal methods',text:'Side effects can differ by method. Hormonal contraception can change bleeding patterns. Headaches, nausea and mood changes are reported, but the NHS says there is not enough evidence to tell whether hormonal contraception causes these reported effects.',
  source:{title:'NHS: Side effects and risks of hormonal contraception',url:'https://www.nhs.uk/contraception/choosing-contraception/side-effects-and-risks-of-hormonal-contraception/'},reviewOn:'2027-01-31'},
 {id:'basics',core:true,heading:'Non-hormonal methods',text:'The copper IUD can make periods heavier or more painful. Diaphragms and caps use spermicide, which can irritate the vagina. These examples are specific to those methods, not risks shared by every form of contraception.',
  source:{title:'NHS: Side effects and risks of non-hormonal contraception',url:'https://www.nhs.uk/contraception/choosing-contraception/side-effects-and-risks-of-non-hormonal-contraception/'},reviewOn:'2027-01-31'},
 {id:'context',core:false,heading:'A closer look at the copper IUD',text:'The copper IUD can also cause spotting between periods. Heavier or more painful periods may settle after a few months.',
  source:{title:'NHS: Side effects of an IUD (copper coil)',url:'https://www.nhs.uk/contraception/methods-of-contraception/iud-coil/side-effects/'},reviewOn:'2027-02-15'}
];

export function guideDraftEvidence(topic,catalogue,now=Date.now()){
 if(topic==='contraception-effects'){
  const cards=sideEffectCards.filter(card=>Date.parse(card.reviewOn)>now);
  return cards.filter(card=>card.core).length===2?{title:'Side effects of birth control',cards}:null;
 }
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
export function composeGuideDraft(topic,evidence,result){
 if(!evidence||typeof result!=='string'||result.length>72)return null;
 let selection;try{selection=JSON.parse(result)}catch{return null}
 if(!Array.isArray(selection)||selection.length<2||selection.length>3||selection[0]!=='intro'||selection[1]!=='basics'||
    (selection.length===3&&selection[2]!=='context'))return null;
 const cards=selection.map(id=>evidence.cards.find(card=>card.id===id));
 if(cards.some(card=>!card))return null;
 const refs=new Map();
 const sections=cards.map(({heading,text,source})=>{
  if(!refs.has(source.url))refs.set(source.url,{...source,index:refs.size+1});
  return {heading,text,reference:refs.get(source.url).index};
 });
 return {kind:'guide-draft',title:evidence.title,topic,sections,references:[...refs.values()]};
}
