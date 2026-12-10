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

export function bundledGuideEvidence(topic,now=Date.now()){
 if(topic!=='contraception-effects')return null;
 const cards=sideEffectCards.filter(card=>Date.parse(card.reviewOn)>now);
 return cards.filter(card=>card.core).length===2?{title:'Side effects of birth control',cards}:null;
}

function composeGuideCards(topic,evidence,cards,kind){
 const refs=new Map();
 const sections=cards.map(({heading,text,source})=>{
  if(!refs.has(source.url))refs.set(source.url,{...source,index:refs.size+1});
  return {heading,text,reference:refs.get(source.url).index};
 });
 return {kind,title:evidence.title,topic,sections,references:[...refs.values()]};
}

export function composeGuideDraft(topic,evidence,result){
 if(!evidence||typeof result!=='string'||result.length>72)return null;
 let selection;try{selection=JSON.parse(result)}catch{return null}
 if(!Array.isArray(selection)||selection.length<2||selection.length>3||selection[0]!=='intro'||selection[1]!=='basics'||
    (selection.length===3&&selection[2]!=='context'))return null;
 const cards=selection.map(id=>evidence.cards.find(card=>card.id===id));
 return cards.some(card=>!card)?null:composeGuideCards(topic,evidence,cards,'guide-draft');
}

export function composeSourceGuide(topic,evidence){
 if(!evidence)return null;
 // The fallback uses only the required sections, keeping the result short.
 const cards=['intro','basics'].map(id=>evidence.cards.find(card=>card.id===id&&card.core));
 return cards.some(card=>!card)?null:composeGuideCards(topic,evidence,cards,'source-guide');
}

export function bundledSourceGuide(topic,now=Date.now()){
 return composeSourceGuide(topic,bundledGuideEvidence(topic,now));
}
