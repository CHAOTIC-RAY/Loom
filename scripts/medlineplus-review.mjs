import { pathToFileURL } from 'node:url';

const ENDPOINT = 'https://wsearch.nlm.nih.gov/ws/query';
const PROVIDER = 'MedlinePlus / U.S. National Library of Medicine';
const LIMIT = 3;
const MAX_BYTES = 384 * 1024;
// Topic terms and topic pages are fixed, not derived from a member or log.
const TOPICS = [
  ['cycles', 'Menstrual cycles', 'title:menstruation', ['menstruation']],
  ['mood', 'Premenstrual symptoms and mood', 'title:"premenstrual syndrome"', ['premenstrualsyndrome']],
  ['pcos', 'PCOS / PMOS', 'title:"polycystic ovary syndrome" OR title:"polyendocrine metabolic ovarian syndrome"', ['polycysticovarysyndrome', 'polyendocrinemetabolicovariansyndrome']],
  ['pill', 'Contraceptive pill', 'title:"birth control"', ['birthcontrol']],
  ['libido', 'Sexual health and desire', 'title:"sexual problems in women"', ['sexualproblemsinwomen', 'sexualhealth', 'sexualhealthissues']],
  ['symptoms', 'Bleeding and period symptoms', 'title:"period pain" OR title:"vaginal bleeding"', ['periodpain', 'vaginalbleeding', 'menstruation']],
];

function decodeXml(value) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return value.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_, entity) => {
    if (!entity.startsWith('#')) return named[entity];
    const code = entity.startsWith('#x') ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '';
  });
}

function attribute(markup, name) {
  for (const [, key, , value] of markup.matchAll(/(?:^|\s)([a-zA-Z]+)\s*=\s*(['"])(.*?)\2/gs)) {
    if (name === key) return decodeXml(value);
  }
  return null;
}

function sourceLink(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || !['medlineplus.gov', 'www.medlineplus.gov'].includes(u.hostname)
        || u.username || u.password || u.port || u.search || u.hash || !/^\/[a-z0-9-]+\.html$/.test(u.pathname)) return null;
    return 'https://medlineplus.gov' + u.pathname;
  } catch {
    return null;
  }
}

function titleText(markup) {
  const title = decodeXml(markup).replace(/<\/?span(?:\s+[^<>]*)?>/gi, '').replace(/\s+/g, ' ').trim();
  return title && title.length <= 160 && !/[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e]/u.test(title) ? title : null;
}

// A narrow metadata extractor for the documented NLM brief format, not a general XML parser.
// It cannot resolve external entities or read links from nested summaries.
export function parseTopicXml(xml) {
  if (typeof xml !== 'string' || Buffer.byteLength(xml) > MAX_BYTES
      || /<!DOCTYPE|<!ENTITY|<error\b/i.test(xml)
      || !/^\s*(?:<\?xml[^>]*\?>\s*)?<nlmSearchResult>[\s\S]*<\/nlmSearchResult>\s*$/.test(xml)) {
    throw new Error('Invalid MedlinePlus response.');
  }
  const count = /<count>\s*(\d+)\s*<\/count>/.exec(xml);
  const list = /<list(?:\s+[^<>]*)?>\s*([\s\S]*?)\s*<\/list>/.exec(xml);
  if (count?.[1] === '0' && (!list || !list[1])) return [];
  if (!count || !list || count[1] === '0') throw new Error('Unexpected MedlinePlus result shape.');
  const rawDocuments = [...list[1].matchAll(/<document\s+([^<>]*?)>([\s\S]*?)<\/document>/g)];
  if (!rawDocuments.length || rawDocuments.length > LIMIT) throw new Error('Unexpected MedlinePlus result count.');
  const candidates = [];
  for (const [, attrs, contents] of rawDocuments) {
    const url = sourceLink(attribute(attrs, 'url'));
    const rankText = attribute(attrs, 'rank');
    const rank = rankText !== null && /^\d{1,5}$/.test(rankText) ? Number(rankText) : null;
    const titleNode = [...contents.matchAll(/<content\s+([^<>]*?)>([\s\S]*?)<\/content>/g)]
      .find(([, contentAttrs]) => attribute(contentAttrs, 'name') === 'title');
    const title = titleNode && titleText(titleNode[2]);
    if (url && rank !== null && title && !candidates.some(item => item.url === url)) {
      candidates.push({ title, url, rank, publisher: PROVIDER, status: 'pending-review' });
    }
  }
  if (!candidates.length) throw new Error('MedlinePlus returned no safe candidate metadata.');
  return candidates.sort((a, b) => a.rank - b.rank || a.url.localeCompare(b.url));
}

async function boundedText(response) {
  if (Number(response.headers.get('content-length')) > MAX_BYTES || !response.body) {
    await response.body?.cancel();
    throw new Error('MedlinePlus response exceeded limit or was missing.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  let bytes = 0;
  let done = false;
  try {
    while (!done) {
      const chunk = await reader.read();
      done = chunk.done;
      if (done) break;
      bytes += chunk.value.byteLength;
      if (bytes > MAX_BYTES) throw new Error('MedlinePlus response exceeded limit.');
      text += decoder.decode(chunk.value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    if (!done) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function buildReviewQueue({ fetcher = fetch, now = new Date() } = {}) {
  const topics = [];
  const deadline = AbortSignal.timeout(28000);
  for (const [topic, label, term, paths] of TOPICS) {
    const url = new URL(ENDPOINT);
    url.search = new URLSearchParams({ db: 'healthTopics', term, rettype: 'brief', retmax: String(LIMIT), tool: 'loom_review' });
    const response = await fetcher(url, {
      signal: AbortSignal.any([deadline, AbortSignal.timeout(5000)]),
      headers: { Accept: 'application/xml, text/xml' },
      redirect: 'error',
      credentials: 'omit',
    }).catch(() => null);
    if (!response?.ok || !/^(?:application|text)\/xml\b/i.test(response.headers.get('content-type') ?? '')) {
      await response?.body?.cancel();
      throw new Error('MedlinePlus could not be reached for ' + topic + '; no review queue was written.');
    }
    const validUrls = new Set(paths.map(path => 'https://medlineplus.gov/' + path + '.html'));
    const candidates = parseTopicXml(await boundedText(response)).filter(item => validUrls.has(item.url));
    topics.push({ topic, label, candidates });
  }
  return { version: 1, source: PROVIDER, checkedOn: now.toISOString().slice(0, 10), workflow: 'manual-clinical-review', topics };
}

export function renderMarkdown(queue) {
  const safe = title => title.replace(/[\\[\]*_]/g, '\\$&').replaceAll(String.fromCharCode(96), '\\' + String.fromCharCode(96));
  return ['# MedlinePlus candidate review queue', '',
    'Source checked on ' + queue.checkedOn + '. These are candidate links and publisher metadata, not clinical approval or a publishable Loom catalog.',
    ...queue.topics.flatMap(topic => ['', '## ' + topic.label, '',
      ...(topic.candidates.length ? topic.candidates.map(item => '- [' + safe(item.title) + '](' + item.url + ') · pending review') : ['No matching MedlinePlus topic.']),
    ]), '',
  ].join('\n');
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log('Usage: node scripts/medlineplus-review.mjs [--format json|markdown]');
    return;
  }
  const format = !args.length ? 'markdown' : args[0] === '--format' && args.length === 2 ? args[1] : '';
  if (!['json', 'markdown'].includes(format)) throw new Error('Only --format json or --format markdown is supported.');
  const queue = await buildReviewQueue();
  process.stdout.write(format === 'json' ? JSON.stringify(queue, null, 2) + '\n' : renderMarkdown(queue));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    process.stderr.write('MedlinePlus review queue: ' + error.message + '\n');
    process.exitCode = 1;
  });
}
