// Public reference library only. The request never varies by journal, goals or medical context.
const category={cycles:'Cycle basics',mood:'Your journal',pill:'Your pill',pcos:'Hormones',libido:'Sex & fertility',symptoms:'Period comfort'};
const approvedHosts=new Set(['www.nhs.uk','nhs.uk','www.acog.org','acog.org','www.who.int','who.int','medlineplus.gov','www.nichd.nih.gov','www.cdc.gov','www.ema.europa.eu']);
let readings=[],loading;
export function mapCatalog(data){
 if(data?.version!==1||!Array.isArray(data.items)||data.items.length>250)return [];
 return data.items.flatMap(r=>{
  if(!r||!Object.hasOwn(category,r.topic)||typeof r.id!=='string'||!/^[a-z0-9-]{1,64}$/.test(r.id)||typeof r.title!=='string'||r.title.length>160||typeof r.summary!=='string'||r.summary.length>600||!['educational-unreviewed','reviewed'].includes(r.status))return [];
  let link;try{link=new URL(r.sourceUrl)}catch{return []}
  if(link.protocol!=='https:'||!approvedHosts.has(link.hostname))return [];
  const paragraphs=Array.isArray(r.body)?r.body:typeof r.body==='string'?[r.body]:[];
  if(!paragraphs.length||paragraphs.some(p=>typeof p!=='string'||p.length>3500))return [];
  return [{id:r.id,topic:category[r.topic],title:r.title,short:r.summary,body:paragraphs,source:link.href,
   publisher:typeof r.sourceTitle==='string'?r.sourceTitle:'Official source',sourceChecked:/^\d{4}-\d\d-\d\d$/.test(r.verifiedOn)?r.verifiedOn:'',
   status:r.status==='reviewed'?'Reviewed educational summary.':'Educational summary · not clinically reviewed.',knowledge:true}];
 });
}
async function load(url,options){
 try{const r=await fetch(url,{credentials:'omit',...options});if(!r.ok)return [];return mapCatalog(await r.json())}catch{return []}
}
export function loadReadings({remote=false}={}){
 if(!loading)loading=(async()=>{
  const local=await load('./knowledge-catalog.json');
  readings=local;
  if(remote){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2500);
   try{const extension=await load('./api/knowledge',{cache:'no-store',signal:controller.signal});if(extension.length)readings=[...new Map([...local,...extension].map(x=>[x.id,x])).values()];}
   finally{clearTimeout(timer)}
  }
  return readings;
 })();
 return loading;
}
export const catalogGuides=()=>readings;
export const knowledgeGuide=id=>readings.find(g=>g.id===id);
const focusIds={cycle:['cycle-days','cycle-basics'],pills:['pill-record','combined-pill-basics'],mood:['mood-and-cycle','journal'],desire:['changes-in-sex-drive','intimacy'],hormones:['pcos-pmos-basics','changes']};
export function suggestedGuideIds(prefs){
 if(!prefs)return [];
 const primary=prefs.context?.includes('pcos')?['pcos-pmos-basics']:[];
 return [...new Set([...primary,...(prefs.focus||prefs.goals||[]).flatMap(k=>focusIds[k]||[]),...(prefs.guideIds||[])])];
}
