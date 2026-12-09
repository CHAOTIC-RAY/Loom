// Public reference library only. The request never varies by journal, goals or medical context.
const category={cycles:'Cycle basics',mood:'Your journal',pill:'Your pill',pcos:'Hormones',libido:'Sex & fertility',symptoms:'Period comfort'};
const approvedHosts=new Set(['www.nhs.uk','nhs.uk','www.acog.org','acog.org','www.who.int','who.int','medlineplus.gov','www.nichd.nih.gov','www.cdc.gov','www.ema.europa.eu']);
let readings=[],loading;
export function mapCatalog(data){
 if(data?.version!==1||!Array.isArray(data.items)||data.items.length>250)return [];
 return data.items.flatMap(r=>{
  const plain=(value,max)=>typeof value==='string'&&value.trim()&&value.length<=max&&!/[<>\u0000-\u001f\u007f]/u.test(value);
  if(!r||!Object.hasOwn(category,r.topic)||typeof r.id!=='string'||r.id.length>64||
   !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id)||!plain(r.title,160)||!plain(r.summary,600)||
   !plain(r.sourceTitle,180)||!['educational-unreviewed','reviewed'].includes(r.status)||
   !Number.isSafeInteger(r.revision)||r.revision<1||
   typeof r.verifiedOn!=='string'||!/^\d{4}-\d\d-\d\d$/.test(r.verifiedOn)||
   !Number.isFinite(Date.parse(r.verifiedOn))||new Date(r.verifiedOn).toISOString().slice(0,10)!==r.verifiedOn)return [];
  let link;try{link=new URL(r.sourceUrl)}catch{return []}
  if(link.protocol!=='https:'||!approvedHosts.has(link.hostname)||link.username||link.password||link.port||link.search||link.hash)return [];
  const paragraphs=Array.isArray(r.body)?r.body:typeof r.body==='string'?[r.body]:[];
  if(!paragraphs.length||paragraphs.length>20||paragraphs.some(p=>!plain(p,3500)))return [];
  return [{id:r.id,topic:category[r.topic],title:r.title,short:r.summary,body:paragraphs,source:link.href,
   publisher:typeof r.sourceTitle==='string'?r.sourceTitle:'Official source',sourceChecked:/^\d{4}-\d\d-\d\d$/.test(r.verifiedOn)?r.verifiedOn:'',
   status:r.status==='reviewed'?'Reviewed educational summary.':'Educational summary · not clinically reviewed.',knowledge:true}];
 });
}
async function catalogResponse(url,options={}){
 try{
  const r=await fetch(url,{credentials:'omit',...options});
  if(!r.ok)return null;
  const data=await r.json();
  if(data?.version!==1||!Array.isArray(data.items)||data.items.length>250)return null;
  const mapped=mapCatalog(data);
  if(mapped.length!==data.items.length||new Set(mapped.map(row=>row.id)).size!==mapped.length)return null;
  return mapped;
 }catch{return null}
}
let latestRefresh={authoritative:false,remoteIds:[],replacedIds:[],checkedAt:0};
export const catalogRefresh=()=>({...latestRefresh,remoteIds:[...latestRefresh.remoteIds],replacedIds:[...latestRefresh.replacedIds]});
export function loadReadings({remote=false}={}){
 if(!loading)loading=(async()=>{
  const local=await catalogResponse('./knowledge-catalog.json')??[];
  readings=local;
  if(remote){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2500);
   try{
    const extension=await catalogResponse('./api/knowledge',{cache:'no-store',signal:controller.signal});
    if(extension!==null){
     // This endpoint represents a complete public supplemental snapshot, even when empty.
     latestRefresh={authoritative:true,remoteIds:extension.map(row=>row.id),replacedIds:local.map(row=>row.id),checkedAt:Date.now()};
     readings=extension;
    }
   }finally{clearTimeout(timer)}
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
