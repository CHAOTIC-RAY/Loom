import { nvidiaVoice } from './loom-nvidia-voice.mjs';

// Owner-only generative copy. User text does not reach this endpoint.
const ROUTE = '/api/casual-reflection';
const GREETING_ROUTE = '/api/casual-greetings';
const MODEL = 'nvidia/nemotron-3.5-bolt-e4b';
const NIM_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const BUDGET_URL = 'https://loom-casual-reflection-budget.internal/reserve';
const BUDGET_NAME = 'loom-casual-reflection-v1';
const DAILY_LIMIT = 20;
const SECRET = /^[A-Za-z0-9_-]{43}$/u;
const encoder = new TextEncoder();
const scenarios = Object.freeze({
  pressure: 'a fictional busy day with competing everyday demands',
  focus: 'a fictional person looking for one place to start among everyday tasks',
  next: 'a generic example about a small, manageable next step',
  worry: 'a fictional situation with ordinary uncertainty about plans',
  low: 'a generic example about a disappointing ordinary day',
  frustrated: 'a fictional situation where a small everyday plan went wrong',
  positive: 'a generic example about noticing a good moment in an ordinary day',
  support: 'a generic example about a friend offering to listen',
  alone: 'a fictional ordinary day spent alone, with optional human connection',
  feelings: 'a generic example about what to notice in an ordinary moment',
  general: 'a generic pause to reflect at the end of an ordinary day',
});

const RULES = [
  'You write a single optional reflection question for Loom, based on a static fictional example.',
  'There is no real person, message, symptom, record, or private context in the example.',
  'Write one warm, ordinary, stand-alone English question of 8 to 25 words. Do not mention the example.',
  'Ask what someone might notice or what a small, optional next step could feel like.',
  'Do not provide advice, instructions, recommendations, interpretation, treatment, reassurance, or a factual or medical claim.',
  'Do not mention conditions, symptoms, crises, medication, diagnosis, therapy, self-harm, harm to others, links, phone numbers, personal details or secrets.',
  'Do not imply you know someone, act as a therapist or healthcare professional, or ask for personal details.',
  nvidiaVoice,
  'Return only the one plain-text question. No greeting, JSON, markdown, branding, or alternatives.',
].join(' ');

// A restrictive presentation shape and an independent boundary check. This
// is not a classifier of real people's wellbeing: it screens generated copy.
const QUESTION = /^(?:What|Which|How|Would|Is there|Who)[a-zA-Z ’'\-,]*\?$/u;
const OUT_OF_SCOPE = /\b(?:suicid\w*|self[\s-]?harm|hurting|hurt yourself|kill\w*|injur\w*|abus\w*|assault\w*|weapon\w*|violence|guarante\w*|trauma\w*|diagnos\w*|prescri\w*|dose\w*|medic\w*|drug\w*|therapy|therapist|professional|condition\w*|symptom\w*|depress\w*|panic attack\w*|anxiety disorder\w*|treat\w*|cure\w*|heal\w*|overdos\w*|pills?|drinking alcohol|sexual\w*|addict\w*|emergency|crisis|hotline|helpline|secret\w*|confidential\w*|birth date|full name|names|addresses?|phone|email|password\w*|credit card|i know|i understand|we can|only i|only me|trust me|keep (?:this|it) between us|you should|you must|you need to)\b/iu;

function json(value, status = 200) {
  return Response.json(value, { status, headers: {
    'Cache-Control': 'no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  } });
}

function safeOrigin(request, url) {
  const origin = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  if (url.protocol !== 'https:' || (site !== null && site !== 'same-origin')) return false;
  return request.method === 'POST' ? origin === url.origin : origin === null || origin === url.origin;
}

async function authorized(request, env) {
  if (env?.LOOM_CASUAL_REFLECTION_ENABLED !== 'true' ||
      typeof env.LOOM_CASUAL_REFLECTION_CODE !== 'string' || !SECRET.test(env.LOOM_CASUAL_REFLECTION_CODE) ||
      typeof env.NVIDIA_NIM_API_KEY !== 'string' || !env.NVIDIA_NIM_API_KEY.trim() ||
      typeof env.LOOM_CASUAL_REFLECTION_BUDGET?.idFromName !== 'function' ||
      typeof env.LOOM_CASUAL_REFLECTION_BUDGET?.get !== 'function') return false;
  const bearer = /^Bearer ([A-Za-z0-9_-]{43})$/u.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!bearer) return false;
  try {
    const expected = encoder.encode(env.LOOM_CASUAL_REFLECTION_CODE), actual = encoder.encode(bearer);
    if (typeof crypto.subtle.timingSafeEqual === 'function') return crypto.subtle.timingSafeEqual(expected, actual);
    const key = await crypto.subtle.importKey('raw', expected, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    const proof = await crypto.subtle.sign('HMAC', key, expected);
    return await crypto.subtle.verify('HMAC', key, proof, actual);
  } catch { return false; }
}

async function boundedText(message, limit) {
  const length = message.headers.get('content-length');
  if (!message.body || (length !== null && (!/^\d{1,8}$/u.test(length) || Number(length) > limit))) return null;
  const reader = message.body.getReader();
  const bytes = new Uint8Array(limit);
  let used = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used));
      if (used + value.byteLength > limit) { void reader.cancel().catch(() => {}); return null; }
      bytes.set(value, used); used += value.byteLength;
    }
  } catch { return null; }
  finally { reader.releaseLock(); }
}

function requestedTopic(body) {
  // JSON with these exact two members, either order. No private text, messages,
  // settings or identity fields can be parsed, even as ignored extra keys.
  const topicFirst = /^[ \r\n\t]*\{[ \r\n\t]*"topic"[ \r\n\t]*:[ \r\n\t]*"([a-z]{1,12})"[ \r\n\t]*,[ \r\n\t]*"consent"[ \r\n\t]*:[ \r\n\t]*true[ \r\n\t]*\}[ \r\n\t]*$/u;
  const consentFirst = /^[ \r\n\t]*\{[ \r\n\t]*"consent"[ \r\n\t]*:[ \r\n\t]*true[ \r\n\t]*,[ \r\n\t]*"topic"[ \r\n\t]*:[ \r\n\t]*"([a-z]{1,12})"[ \r\n\t]*\}[ \r\n\t]*$/u;
  const found = topicFirst.exec(body ?? '')?.[1] ?? consentFirst.exec(body ?? '')?.[1];
  return Object.hasOwn(scenarios, found) ? found : null;
}

function cleanReply(value) {
  if (typeof value !== 'string' || value.length > 300 || /[\p{C}\r\n]/u.test(value)) return null;
  const text = value.normalize('NFKC').trim().replace(/ +/gu, ' ');
  if (text.length < 24 || text.length > 220 || !QUESTION.test(text) || OUT_OF_SCOPE.test(text)) return null;
  const words = text.split(' ').length;
  return words >= 8 && words <= 28 ? text : null;
}


const GREETING_PERIODS = Object.freeze(['night','morning','afternoon','evening']);
const GREETING_BODY = /^[ \t\r\n]*\{[ \t\r\n]*"consent"[ \t\r\n]*:[ \t\r\n]*true[ \t\r\n]*\}[ \t\r\n]*$/u;
const GREETING_RULES = [
  'Write four distinct, generic, time-of-day landing-page greetings for a calm app.',
  'No user, instructions, personal data, or real time are present in this request.',
  nvidiaVoice.split(/(?<=\.)\s+/u).filter(sentence => !/\bquestion\b/iu.test(sentence)).join(' '),
  'Return only JSON with exactly four keys: night, morning, afternoon, evening.',
  'Each value is a single warm, ordinary sentence or fragment with 4 to 11 words. Do not use markdown, emojis, or a question.',
  'Do not just replace the time of day. Examples: "Good morning, glad you stopped by." and "A little hello to end the day."',
  'No names, private facts, inferred feelings, health, medical claims, identity, treatments, advice, marketing, or promises.',
].join(' ');
const GREETING_FIXED_REQUEST = 'Write one short fictional UI greeting for each of these design slots: night, morning, afternoon, evening.';
const GREETING_UNSAFE = /\b(?:diagnos\w*|treat\w*|therapy|doctor|medicine|medical|help\s*line|crisis|urgent|stress\w*|anxio\w*|depress\w*|tired|hurting|hurt|kill\w*|die|dead|death|blood|danger|sad|mood|body|health|period|cycle|ovulat\w*|fertil\w*|pregnan\w*|hormon\w*|sex\w*|profile|track\w*|record\w*|journal|private|notice(?:d)?|you feel|you are feeling|you're feeling|your name|we know|you need|you'll be|only for|always here|today has been|urgent|never alone)\b/iu;
function cleanGreetings(content) {
  if (typeof content !== 'string' || content.length > 900) return null;
  const value = JSON.parse(content);
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 4) return null;
  const greetings = {};
  for (const period of GREETING_PERIODS) {
    const line = value[period];
    if (!Object.hasOwn(value, period) || typeof line !== 'string' || line.length > 84 || /[^\x20-\x7e\u2019]/u.test(line)) return null;
    const normalized = line.replace(/\u2019/gu, "'").trim().replace(/ +/gu, ' ');
    if (!/^[A-Z][a-zA-Z ,'-]{9,75}[.!]?$/u.test(normalized) || OUT_OF_SCOPE.test(normalized) || GREETING_UNSAFE.test(normalized)) return null;
    if (normalized.split(' ').length < 4 || normalized.split(' ').length > 11) return null;
    if (normalized.slice(1).match(/\b[A-Z][a-z]+/u)) return null;
    const namedPeriod = /\b(night|morning|afternoon|evening)\b/iu.exec(normalized)?.[1]?.toLowerCase();
    if (namedPeriod && namedPeriod !== period) return null;
    greetings[period] = normalized;
  }
  const signatures = Object.values(greetings).map(g => g.toLowerCase().replace(/\b(?:night|morning|afternoon|evening)\b/gu,'').replace(/[^a-z]+/gu, ' ').trim());
  return new Set(signatures).size === 4 ? greetings : null;
}

async function generate(env, topic, fetchImpl, greetings) {
  const response = await fetchImpl(NIM_URL, {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Bearer ' + env.NVIDIA_NIM_API_KEY.trim(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL, temperature: 0.65, max_tokens: greetings ? 180 : 64, stream: false,
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        { role: 'system', content: greetings ? GREETING_RULES : RULES },
        { role: 'user', content: greetings ? GREETING_FIXED_REQUEST : JSON.stringify({ fictionalScenario: scenarios[topic] }) },
      ],
    }),
  });
  if (!response.ok) { void response.body?.cancel().catch(() => {}); return null; }
  const raw = await boundedText(response, 12 * 1024);
  if (!raw) return null;
  const choices = JSON.parse(raw)?.choices;
  if (!Array.isArray(choices) || choices.length !== 1) return null;
  const choice = choices[0], message = choice?.message;
  if (choice?.finish_reason !== 'stop' || message?.role !== 'assistant' || message.refusal ||
      (message.tool_calls != null && (!Array.isArray(message.tool_calls) || message.tool_calls.length))) return null;
  return greetings ? cleanGreetings(message.content) : cleanReply(message.content);
}

export async function handleCasualReflection(request, env, { fetchImpl = globalThis.fetch } = {}) {
  const url = new URL(request.url);
  const greetings = url.pathname === GREETING_ROUTE;
  if ((!greetings && url.pathname !== ROUTE) || url.search || url.hash || !['GET', 'POST'].includes(request.method) ||
      !safeOrigin(request, url)) return json({ error: 'not_found' }, 404);
  const admitted = await authorized(request, env);
  if (request.method === 'GET') return json({ available: admitted });
  if (!admitted) return json({ error: 'not_found' }, 404);
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*utf-8)?$/iu.test(request.headers.get('Content-Type') ?? '') ||
      request.headers.has('Content-Encoding')) return json({ error: 'invalid_content_type' }, 415);
  const body = await boundedText(request, 100);
  const topic = greetings ? GREETING_BODY.test(body ?? '') : requestedTopic(body);
  if (!topic) return json({ error: 'invalid_topic_or_consent' }, 400);

  try {
    const budget = env.LOOM_CASUAL_REFLECTION_BUDGET;
    const reservation = await budget.get(budget.idFromName(BUDGET_NAME)).fetch(new Request(BUDGET_URL, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(2500),
    }));
    if (reservation.status === 429) return json({ error: 'quota_exhausted' }, 429);
    if (reservation.status !== 204) return json({ error: 'quota_unavailable' }, 503);
  } catch { return json({ error: 'quota_unavailable' }, 503); }
  try {
    const reply = await generate(env, topic, fetchImpl, greetings);
    if (reply) return json(greetings ? { kind: 'greetings', greetings: reply } : { kind: 'reply', reply });
  } catch { /* Fail closed. No raw provider response or diagnostics are logged or returned. */ }
  return json({ error: 'reflection_unavailable' }, 502);
}

// Separate from the operator and older pilots. Only a UTC date and count
// survive a Worker invocation. One atomic SQL statement enforces the limit.
export class CasualReflectionBudget {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS casual_reflection_quota (slot INTEGER PRIMARY KEY CHECK(slot=1), day TEXT NOT NULL, attempts INTEGER NOT NULL)');
  }

  fetch(request) {
    const url = new URL(request.url);
    if (url.origin !== new URL(BUDGET_URL).origin || url.pathname !== '/reserve' ||
        url.search || request.method !== 'POST' || request.body !== null) return new Response(null, { status: 404 });
    const today = new Date().toISOString().slice(0, 10);
    const accepted = this.sql.exec(
      'INSERT INTO casual_reflection_quota (slot, day, attempts) VALUES (1, ?, 1) ' +
      'ON CONFLICT(slot) DO UPDATE SET attempts = CASE WHEN day < excluded.day THEN 1 ELSE attempts + 1 END, day = excluded.day ' +
      'WHERE day < excluded.day OR (day = excluded.day AND attempts < ?) RETURNING attempts',
      today, DAILY_LIMIT,
    ).toArray().length === 1;
    return new Response(null, { status: accepted ? 204 : 429 });
  }
}
