// Shared public IDs and a closed, local topic selector. No user text is a request field.
export const draftTopics=Object.freeze(['cycles','mood','pill','pcos','libido','symptoms','contraception-effects']);
export const nearbyDraftTopics=Object.freeze({
 cycles:['Cycle basics','Track period symptoms'],mood:['PMS','Track period symptoms'],
 pill:['Combined pill','Mini pill'],pcos:['PCOS','Cycle basics'],libido:['Libido','Intimacy'],
 symptoms:['Track period symptoms','Period pain'],'contraception-effects':['Combined pill','Mini pill']
});
const DRAFT_ID=/^(?:id\s*:|#)/iu;
const PERSONAL_OR_ACTION=/\b(?:i|me|my|mine|myself|we|our|today|yesterday|last night|partner's|child's|pregnant|pregnancy test|dose|dosage|diagnos\w*|treat\w*|cure\w*|which (?:pill|medicine)|prescrib\w*|medication|miss(?:ed|ing) (?:a |the )?(?:pill|dose)|can (?:someone|you) take|when to take|how to take|emergenc\w*|severe|faint\w*|chest pain|suicid\w*|self[ -]harm|abuse|assault|blood clot|contraceptive protection|prevent pregnancy)\b/iu;
const TOPICS=Object.freeze({
 cycles:/\b(?:(?:monthly|menstrual|ovarian) (?:cycle|rhythm)|cycle (?:length|timing)|count(?:ing)? (?:cycle|period) days|ovulation timing)\b/iu,
 mood:/\b(?:pms|premenstrual|(?:before|around) (?:a |the )?(?:period|menstruation)\b.{0,45}\b(?:mood|sleep|appetite)|(?:mood|sleep|appetite)\b.{0,45}\b(?:before|around) (?:a |the )?(?:period|menstruation))\b/iu,
 pill:/\b(?:combined (?:oral )?(?:contraceptive|pill)|estrogen and progestin|oestrogen and progestogen)\b/iu,
 pcos:/\b(?:pcos|pmos|polycystic ovar(?:y|ian) syndrome|polyendocrine metabolic ovarian syndrome)\b/iu,
 libido:/\b(?:libido|sex drive|sexual desire)\b/iu,
 symptoms:/\b(?:symptom (?:diary|record)|track(?:ing)? period symptoms|period symptom (?:patterns?|tracking)|track(?:ing)? bleeding)\b/iu
});
export function guideDraftTopic(query){
 if(typeof query!=='string'||query.length>160)return '';
 const value=query.normalize('NFKC').replace(/[’‘]/gu,"'").trim();
 if(value.length<3||DRAFT_ID.test(value)||PERSONAL_OR_ACTION.test(value)||/[\p{C}@]|https?:|(?:\d[ ().-]*){5,}/iu.test(value))return '';
 const effects=/\b(?:side[ -]effects?|adverse effects?)\b/iu.test(value);
 const contraception=/\b(?:contraception|contraceptives?|birth[ -]control|(?:combined|mini) pill|copper (?:coil|iud))\b/iu.test(value);
 if(effects&&contraception)return 'contraception-effects';
 const matches=Object.keys(TOPICS).filter(id=>TOPICS[id].test(value));
 return matches.length===1?matches[0]:'';
}
