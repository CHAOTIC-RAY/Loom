import {sourceReferences,sourceReferenceHosts} from './loom-source-references.js';
import { guides as bundledGuides } from './guides.js';
import * as catalog from './knowledge-library.js';

const CACHE_KEY = 'loom-guide-public-cache-v1';
const CACHE_TTL = 24 * 60 * 60 * 1000;
const MAX_PUBLIC = 250;
const MAX_CACHE_BYTES = 1_800_000;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const HOSTS = new Set(['www.nhs.uk','nhs.uk','www.acog.org','acog.org','www.who.int','who.int','medlineplus.gov','www.nichd.nih.gov','www.cdc.gov','www.ema.europa.eu']);
const TOPICS = Object.freeze({
  'Cycle basics':['Periods','Cycle tracking'],
  'Period comfort':['Period symptoms'],
  'Your pill':['Contraception','Pill tracking'],
  'Your journal':['Journal'],
  'Hormones':['Hormones'],
  'Sex & fertility':['Sexual health'],
});

// Editorial metadata only. Adding a tag or synonym does not add a health claim
// or change a publisher, guide body, or clinical review status.
const MARKS = Object.freeze({
  'cycle-days':[['Cycle tracking','Period dates'],['day one','day 1','count days','count my cycle','cycle day','start of a period','day 1 of a period']],
  'cycle-basics':[['Menstrual cycle','Cycle tracking'],['cycle length','day one','day 1','menstruation']],
  flow:[['Bleeding','Period flow'],['spotting','flow level','light bleeding','bleeding pattern']],
  products:[['Period products','Pads and tampons'],['menstrual cup','period underwear','sanitary pad','tampons','pads']],
  changes:[['Irregular periods','Cycle tracking'],['late period','missed period','period changes','period irregularity','irregular bleeding']],
  cramps:[['Cramps','Period pain'],['menstrual cramps','pelvic cramps','period pain','painful periods']],
  comfort:[['Cramps','Comfort'],['heat pad','gentle movement','period comfort','cramp relief']],
  heavy:[['Heavy periods','Bleeding'],['heavy periods','heavy bleeding','heavy menstrual bleeding','heavy flow']],
  'recording-period-symptoms':[['Period symptoms','Symptom diary'],['record symptoms','symptom tracking','track symptoms','symptom diary']],
  combined:[['Combined pill','Contraception'],['combined oral contraceptive','combined birth control pill','combined pill','coc']],
  'combined-pill-basics':[['Combined pill','Contraception'],['what is a combined pill','hormonal contraception','combined pill basics','combined oral contraception']],
  mini:[['Mini pill','Contraception'],['minipill','mini pill','progestogen only','progestin only','progestogen only pill','pop']],
  'pill-record':[['Pill tracking','Pill record'],['pill log','track pills','record a pill','pill schedule']],
  bleeding:[['Contraception','Bleeding'],['bleeding on the pill','spotting on the pill','breakthrough bleeding','withdrawal bleeding']],
  journal:[['Journal','Reflection'],['journal notes','diary','write a journal','check in','private note']],
  questions:[['Journal','Healthcare visits'],['questions for a clinician','doctor visit','prepare for appointment','healthcare professional']],
  'mood-and-cycle':[['Mood','PMS'],['pms','premenstrual syndrome','mood swings','period mood','mood before period','premenstrual mood']],
  'pcos-pmos-basics':[['PCOS / PMOS','Hormones'],['pcos','pmos','polycystic ovary syndrome','polycystic ovarian syndrome','polyendocrine metabolic ovarian syndrome']],
  intimacy:[['Intimacy','Sexual health'],['relationship','sexual comfort','sexual wellbeing','consent','intimacy']],
  'changes-in-sex-drive':[['Sex drive','Libido'],['libido','sexual desire','low sex drive','sexual interest','changes in sex drive']],
  fertility:[['Fertility','Cycle tracking'],['ovulation','fertility awareness','trying to conceive','fertility','pregnancy and cycles']],
});

export const SEARCH_EXAMPLES = Object.freeze(['Period pain','PMS','Mini pill','PCOS','Libido','Intimacy']);
const STOP = new Set(('a about an and any are as at be can could did do does for from how i in is it of on or should that the to was what when where which who why will with would you your guide guides reading read find show topic information help tell someone people some').split(' '));
const PRIVATE_COMMAND = /^(?:please\s+)?(?:log|record|add|save)\s+(?:my\s+|that\s+i\b|today\b|yesterday\b|(?:mood|pill|journal|period|energy|note|symptoms?)\s+(?:today|yesterday|\d{4}-))/iu;
export const isPrivateGuideQuery = q => typeof q === 'string' && (
  /\b(?:my|mine|myself|did i|am i|when did i|i had|i have|i feel|i'm|i am)\b/iu.test(q.replace(/\u2019/gu,"'")) ||
  /\b\d{4}-\d\d-\d\d\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}/iu.test(q) || PRIVATE_COMMAND.test(q.trim())
);

function tidy(v) {
  return typeof v === 'string' ? v.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/['\u2018\u2019]/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim() : '';
}
const pieces = v => tidy(v).split(' ').filter(x=>x && !STOP.has(x));
const words = v => new Set(pieces(v));
const fold = token => {
  if (token.length > 4 && token.endsWith('ies')) return token.slice(0,-3)+'y';
  if (token.length > 5 && token.endsWith('ing') && !['bleeding','spotting'].includes(token)) return token.slice(0,-3);
  if (token.length > 3 && token.endsWith('s') && !/(?:ss|us|os|ms|is)$/u.test(token)) return token.slice(0,-1);
  return token;
};
const folded = v => new Set(pieces(v).map(fold));
const hasPhrase = (text,phrase) => (' '+text+' ').includes(' '+phrase+' ');
const idOf = value => typeof value === 'string' && value.length <= 64 && ID.test(value) ? value : '';
const dayString = time => Number.isFinite(time) && time>0 ? new Date(time).toISOString().slice(0,10) : '';

function safePublic(g) {
  if (g?.knowledge !== true || !idOf(g.id) || !Object.hasOwn(TOPICS,g.topic) ||
      typeof g.title !== 'string' || !g.title.trim() || g.title.length>160 ||
      typeof g.short !== 'string' || g.short.length>600 || !Array.isArray(g.body) || !g.body.length || g.body.length>20 ||
      g.body.some(p=>typeof p!=='string'||p.length>3500)) return null;
  let link; try { link=new URL(g.source); } catch { return null; }
  if (link.protocol!=='https:' || !HOSTS.has(link.hostname) || link.username || link.password || link.port || link.search || link.hash) return null;
  return {
    id:g.id, topic:g.topic, title:g.title, short:g.short, body:g.body.slice(), source:link.href,
    publisher:typeof g.publisher==='string' && g.publisher.trim() ? g.publisher.slice(0,180) : 'Official source',
    sourceChecked:typeof g.sourceChecked === 'string' && /^\d{4}-\d\d-\d\d$/u.test(g.sourceChecked) ? g.sourceChecked : '',
    status:g.status==='Reviewed educational summary.' ? 'Reviewed educational summary.' : 'Educational summary; not clinically reviewed.',
    knowledge:true,
  };
}

const emptyCache = () => ({savedAt:0, guides:[], withdrawn:[]});
function browserStorage() { try { return globalThis.localStorage; } catch { return undefined; } }
function readCache(storage, now) {
  try {
    const raw=storage?.getItem(CACHE_KEY);
    if (!raw || raw.length>MAX_CACHE_BYTES) return emptyCache();
    const parsed=JSON.parse(raw);
    if (parsed?.version!==1 || !Array.isArray(parsed.guides) || parsed.guides.length>MAX_PUBLIC ||
        !Array.isArray(parsed.withdrawn) || parsed.withdrawn.length>1000 || !Number.isFinite(parsed.savedAt) ||
        parsed.savedAt<=0 || parsed.savedAt>now) return emptyCache();
    return {savedAt:parsed.savedAt,guides:parsed.guides.map(safePublic).filter(Boolean),
      withdrawn:[...new Set(parsed.withdrawn.filter(idOf))]};
  } catch { return emptyCache(); }
}
function writeCache(storage, next) {
  try {
    const raw=JSON.stringify({version:1,...next});
    // Keep public withdrawal IDs even if an unusually large body set exceeds local quotas.
    storage?.setItem(CACHE_KEY,raw.length<=MAX_CACHE_BYTES ? raw : JSON.stringify({...next,version:1,guides:[]}));
  } catch {
    try { storage?.setItem(CACHE_KEY,JSON.stringify({...next,version:1,guides:[]})); } catch { /* Library works without browser storage. */ }
  }
}
const refreshSnapshot = () => catalog.catalogRefresh();
function publicSnapshot({
  active=catalog.catalogGuides(), refresh=refreshSnapshot(), storage=browserStorage(), now=Date.now(),
}={}) {
  const old=readCache(storage,now);
  const rows=Array.isArray(active)?active.slice(0,MAX_PUBLIC).map(safePublic).filter(Boolean):[];
  const current=new Map(rows.map(g=>[g.id,g]));
  if (refresh.authoritative === true && Array.isArray(refresh.remoteIds) && Number.isFinite(refresh.checkedAt) &&
      refresh.checkedAt>0 && refresh.checkedAt<=now) {
    const ids=new Set(refresh.remoteIds.filter(idOf));
    const live=[...current.values()].filter(g=>ids.has(g.id));
    // The authoritative response is a complete snapshot, including an empty
    // listing. Never resurrect a previously present remote guide from storage.
    const withdrawn=new Set([...old.withdrawn,...old.guides.map(g=>g.id),...rows.map(g=>g.id),...(Array.isArray(refresh.replacedIds)?refresh.replacedIds.filter(idOf):[])]);
    for(const id of ids)withdrawn.delete(id);
    const next={savedAt:refresh.checkedAt,guides:live,withdrawn:[...withdrawn].slice(-1000)};
    if (old.savedAt !== next.savedAt || old.guides.length !== next.guides.length) writeCache(storage,next);
    return {active:live,cached:[]};
  }
  const blocked=new Set(old.withdrawn);
  const live=[...current.values()].filter(g=>!blocked.has(g.id));
  const extras=now-old.savedAt<=CACHE_TTL ? old.guides.filter(g=>!blocked.has(g.id)&&!current.has(g.id)):[];
  return {active:live,cached:extras.map(g=>({
    ...g,savedAt:old.savedAt,sourceChecked:g.sourceChecked,
    status:(g.status==='Reviewed educational summary.'?'Reviewed at last sync.':'Not clinically reviewed.')+' Saved offline on '+dayString(old.savedAt)+'.',
  }))};
}

export function syncGuideSearchCache(options) { publicSnapshot(options); }
export function cachedGuide(id, options) {
  return idOf(id) ? publicSnapshot(options).cached.find(g=>g.id===id) : undefined;
}

function indexedGuide(g, saved=false) {
  const [customTags,aliases] = Object.hasOwn(MARKS,g.id) ? MARKS[g.id] : [[],[]];
  const topicTags=Object.hasOwn(TOPICS,g.topic)?TOPICS[g.topic]:[];
  const tags=[...new Set([...customTags,...topicTags])].slice(0,3);
  const title=tidy(g.title), alt=[...aliases,...tags,...(g.keywords||[]),g.bookAuthor,tidy(g.id)].map(tidy).filter(Boolean);
  const reviewed=g.status==='Reviewed educational summary.' || (saved && g.status.startsWith('Reviewed at last sync.'));
  const sourceLabel=typeof g.publisher==='string' && g.publisher ? g.publisher : 'Read the official reference';
  return {
    result:{id:g.id,type:'guide',title:g.title,summary:g.short,topic:g.topic,tags,sourceLabel,
      reviewLabel:reviewed ? (saved ? 'Reviewed at last sync' : 'Reviewed educational summary') : 'Not clinically reviewed',
      ...(g.kind?{kind:g.kind}:{}),
      savedOffline:saved,savedDate:saved?dayString(g.savedAt):''},
    title,alt,authorMatches:q=>Boolean(g.bookAuthor && hasPhrase(tidy(g.bookAuthor),q)),primary:folded(title+' '+alt.join(' ')),topic:folded(g.topic),
    summary:folded(g.short),body:folded((g.body??[]).join(' ')),exact:words(title+' '+alt.join(' ')),
  };
}

const REFERENCE_HOSTS=new Set(sourceReferenceHosts);
function indexedReference(ref) {
  if (!idOf(ref?.id)||typeof ref.title!=='string'||typeof ref.topic!=='string'||
      typeof ref.publisher!=='string'||!Array.isArray(ref.tags)||!Array.isArray(ref.aliases)) return null;
  let url; try { url=new URL(ref.source); } catch { return null; }
  if (url.protocol!=='https:'||!REFERENCE_HOSTS.has(url.hostname)||url.username||url.password||url.port||url.search||url.hash) return null;
  const title=tidy(ref.title);
  const tags=[...new Set(ref.tags.filter(tag=>typeof tag==='string'&&tag!=='Book reference'))].slice(0,3);
  const alt=[...ref.aliases,...tags,tidy(ref.id)].map(tidy).filter(Boolean);
  return {
    result:{id:ref.id,type:'reference',title:ref.title,summary:ref.short,topic:ref.topic,tags,sourceLabel:ref.publisher,
      reviewLabel:'Book reference; link only',source:url.href,savedOffline:false,savedDate:''},
    title,alt,primary:folded(title+' '+alt.join(' ')),topic:folded(ref.topic),summary:new Set(),body:new Set(),
    exact:words(title+' '+alt.join(' ')),
  };
}
export function buildGuideIndex({
  bundled=bundledGuides, active=[], cached=[], references=sourceReferences,
}={}) {
  const index=new Map();
  for (const [source,saved] of [[bundled,false],[active,false],[cached,true]]) {
    for (const g of source.slice(0,MAX_PUBLIC)) {
      if (!idOf(g?.id) || index.has(g.id) || typeof g.title!=='string' || typeof g.topic!=='string') continue;
      index.set(g.id,indexedGuide(g,saved));
    }
  }
  for (const ref of references.slice(0,MAX_PUBLIC)) {
    if (index.has(ref?.id)) continue;
    const entry=indexedReference(ref);
    if (entry) index.set(ref.id,entry);
  }
  return index;
}

export function searchGuideIndex(query, index, limit=8) {
  if (typeof query !== 'string' || query.length>160 || isPrivateGuideQuery(query) || !query.trim()) return [];
  const raw=query.trim().toLowerCase();
  const explicit=/^(?:id\s*:\s*|#)/u.exec(raw);
  const direct=explicit?raw.slice(explicit[0].length):raw;
  if ((explicit || direct.includes('-')) && idOf(direct) && index.has(direct)) return [index.get(direct).result];
  if (explicit) return [];
  const normalized=tidy(query);
  const tokens=[...new Set(pieces(normalized).map(fold))];
  if (!tokens.length||tokens.length>12) return [];
  const ranked=[];
  const asksForDepth=/\b(?:research|studies|study|evidence|papers?|books?|author|summary|summaries)\b/u.test(normalized);
  for (const doc of index.values()) {
    let score=doc.result.id===direct ? 80 : doc.title===normalized ? 64 : hasPhrase(doc.title,normalized) ? 28 : 0;
    if (doc.alt.includes(normalized)) score+=29;
    else if (doc.alt.some(alt=>hasPhrase(alt,normalized))) score+=12;
    let covered=0, metadataHits=0;
    for (const token of tokens) {
      if (doc.primary.has(token)) { score+=9; covered++; metadataHits++; }
      else if (doc.summary.has(token)) { score+=5; covered++; metadataHits++; }
      else if (doc.topic.has(token)) { score+=3; covered++; metadataHits++; }
      else if (doc.body.has(token)) { score+=1; covered++; }
      else if (token.length>=4 && [...doc.exact].some(word=>word.startsWith(token))) { score+=2; covered++; metadataHits++; }
    }
    if (metadataHits<1 || covered<Math.max(1,Math.ceil(tokens.length*0.6))) continue;
    if (covered===tokens.length) score+=4;
    // Topic-only searches start with the practical guide; a title, author or
    // format request can surface the longer editorial pieces first.
    if (doc.result.kind && !asksForDepth && doc.title!==normalized && !doc.authorMatches(normalized)) score-=30;
    ranked.push({score,result:doc.result});
  }
  const compare=(a,b)=>a<b?-1:a>b?1:0;
  return ranked.sort((a,b)=>b.score-a.score ||
    Number(a.result.savedOffline)-Number(b.result.savedOffline) ||
    compare(a.result.title,b.result.title)||compare(a.result.id,b.result.id))
    .slice(0,Math.max(1,Math.min(15,Number.isSafeInteger(limit)?limit:8))).map(x=>x.result);
}

export function searchLoomGuides(query, options) {
  return searchGuideIndex(query,buildGuideIndex(publicSnapshot(options)));
}
