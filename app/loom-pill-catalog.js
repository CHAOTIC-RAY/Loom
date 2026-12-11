// Curated public product labels. Product strengths identify a pack, not a dose or schedule.
const dm=id=>'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid='+id;
const uk=id=>'https://www.medicines.org.uk/emc/product/'+id+'/smpc';
const rows=[
 ['yaz-us','Yaz','US','Combined contraceptive','Drospirenone 3 mg + ethinyl estradiol 20 mcg',['Headache','Nausea','Bleeding changes'],dm('065f33e4-b587-4e66-b896-ca9ab7b7c876')],
 ['yasmin-us','Yasmin','US','Combined contraceptive','Drospirenone 3 mg + ethinyl estradiol 30 mcg',['Headache','Breast tenderness','Nausea'],dm('d7ea6a60-5a56-4f81-b206-9b27b7e58875')],
 ['microgynon-30-uk','Microgynon 30','UK','Combined contraceptive','Levonorgestrel 150 mcg + ethinylestradiol 30 mcg',['Nausea','Headache','Breast tenderness'],uk(1130)],
 ['microgynon-30-ed-uk','Microgynon 30 ED','UK','Combined contraceptive','Levonorgestrel 150 mcg + ethinylestradiol 30 mcg',['Nausea','Headache','Breast tenderness'],uk(1131)],
 ['cerazette-uk','Cerazette','UK','Progestogen-only contraceptive','Desogestrel 75 mcg',['Irregular bleeding','Acne','Nausea'],uk(1698)],
 ['slynd-us','Slynd','US','Progestogen-only contraceptive','Drospirenone 4 mg',['Acne','Headache','Bleeding changes'],dm('db32bc55-f295-4d87-9dbb-0a2f45573dcf')],
 ['camila-us','Camila','US','Progestogen-only contraceptive','Norethindrone 350 mcg',['Irregular bleeding','Headache','Nausea'],dm('59985565-af09-21ba-0336-3f6db7711bd1')],
 ['opill-us','Opill','US','Progestogen-only contraceptive','Norgestrel 75 mcg',['Bleeding changes','Headache','Nausea'],dm('303264da-c919-e0ce-e063-6394a90a4cc7')],
 ['prometrium-100-us','Prometrium','US','Oral progesterone, not a contraceptive','Micronized progesterone 100 mg',['Dizziness','Headache','Breast tenderness'],dm('1cf237ff-c4f8-4faa-a7aa-77599c856889')],
 ['prometrium-200-us','Prometrium','US','Oral progesterone, not a contraceptive','Micronized progesterone 200 mg',['Dizziness','Headache','Breast tenderness'],dm('1cf237ff-c4f8-4faa-a7aa-77599c856889')]
];
export const pillCatalog=Object.freeze(rows.map(([id,name,market,type,ingredients,effects,source])=>
 Object.freeze({id,name,market,type,ingredients,effects:Object.freeze(effects),source})));
const byId=new Map(pillCatalog.map(p=>[p.id,p]));
export const pillLabel=id=>byId.get(id)||null;
export const normalizePillLabel=id=>pillLabel(id)?.id??null;
const key=text=>String(text??'').slice(0,90).normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
export function findPillLabels(query) {
 const q=key(query);
 if(q.length<2)return [];
 return pillCatalog.filter(record=>key(record.name).startsWith(q)||key(record.ingredients).startsWith(q)).slice(0,6);
}
export const pillEstimatePaused=profile=>Boolean(pillLabel(profile?.pillProduct));
// An optional local model may rank existing public ID candidates. Unrecognised IDs,
// generated drug facts, partial matches, and unavailable models have no effect.
export async function suggestPillLabel(query,model=globalThis.LanguageModel){
 const q=key(query);
 if(!/^[a-z]{3,32}$/.test(q)||!model||findPillLabels(q).length||await model.availability().catch(()=>null)!=='available')return null;
 const candidateList=pillCatalog.map(p=>[p.id,p.name,p.ingredients]);
 const session=await model.create({initialPrompts:[{role:'system',content:'Match a product spelling to a candidate only if the name and stated strength are compatible. If uncertain, return NONE. Return only the exact catalogue ID or NONE. Do not output product facts or health advice.'}]}).catch(()=>null);
 if(!session)return null;
 try{
  const result=await session.prompt(JSON.stringify({query:q,candidates:candidateList}));
  const match=pillLabel(typeof result==='string'?result.trim():null),name=key(match?.name);
  if(!match||!/^[a-z]+$/.test(name)||Math.abs(name.length-q.length)>2)return null;
  let costs=Array.from({length:name.length+1},(_,column)=>column);
  for(let i=1;i<=q.length;i++){
   const next=[i];
   for(let j=1;j<=name.length;j++)next[j]=Math.min(next[j-1]+1,costs[j]+1,costs[j-1]+(q[i-1]===name[j-1]?0:1));
   costs=next;
  }
  return costs[name.length]<=2?match:null;
 }catch{return null}
 finally{session.destroy?.()}
}
