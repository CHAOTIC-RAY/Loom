// Operator-only, synthetic app-navigation proof. Not the public health/Ask Loom route.
const NIM_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const BUDGET_URL = 'https://loom-ask-pilot-budget.internal/reserve';
const BUDGET_NAME = 'loom-ask-pilot-global';
const TOKEN = /^[A-Za-z0-9_-]{43}$/u;
const MODEL = /^[a-z0-9][a-z0-9._-]{0,62}[/][a-z0-9][a-z0-9._-]{0,95}$/i;
const encoder = new TextEncoder();
const CASES = Object.freeze({
  calendar: Object.freeze({
    question: 'Where do I open the calendar in Loom?',
    navigation: 'Find the calendar or check a date from Insights.',
    answer: 'Open Insights and select Open calendar.',
  }),
  backup: Object.freeze({
    question: 'How do I export a Loom backup?',
    navigation: 'Export a local journal backup via Loom Settings.',
    answer: 'Open Settings, choose Journal & backups, and select Export my data (JSON).',
  }),
  theme: Object.freeze({
    question: 'How do I turn on dark mode in Loom?',
    navigation: 'Change the app appearance from Settings.',
    answer: 'Open Settings, choose Appearance, then Theme, and select Dark.',
  }),
});
const INSTRUCTIONS = 'You match a synthetic Loom app-navigation question to one supplied case ID. Return only the bare matching ID, without quotes, JSON, formatting, reasoning, or any extra words.';

function json(value, status) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' },
  });
}

const notFound = () => json({ error: 'not_found' }, 404);
const error = (message, status = 502) => json({ pilot: 'synthetic-app-help', error: message }, status);

async function sameToken(expected, received) {
  const actualBytes = encoder.encode(received), expectedBytes = encoder.encode(expected);
  if (typeof crypto.subtle.timingSafeEqual === 'function') {
    return crypto.subtle.timingSafeEqual(expectedBytes, actualBytes);
  }
  // Standard Web Crypto path for local test harnesses without the Workers extension.
  const key = await crypto.subtle.importKey('raw', expectedBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  const expectedProof = await crypto.subtle.sign('HMAC', key, expectedBytes);
  return crypto.subtle.verify('HMAC', key, expectedProof, actualBytes);
}

async function boundedText(message, limit) {
  const declared = message.headers.get('Content-Length');
  if (declared !== null && (!/^\d{1,8}$/u.test(declared) || Number(declared) > limit)) return null;
  if (!message.body) return null;
  const bytes = new Uint8Array(limit);
  const reader = message.body.getReader();
  let used = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used));
      if (used + value.byteLength > limit) {
        void reader.cancel().catch(() => {});
        return null;
      }
      bytes.set(value, used);
      used += value.byteLength;
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function reserve(env) {
  const budget = env.LOOM_ASK_PILOT_BUDGET;
  const stub = budget.get(budget.idFromName(BUDGET_NAME));
  const response = await stub.fetch(new Request(BUDGET_URL, { method: 'POST', redirect: 'manual' }));
  return response.status;
}

async function syntheticMatch(caseId, env, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(NIM_URL, {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + env.NVIDIA_NIM_API_KEY.trim(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.LOOM_ASK_MODEL, temperature: 0, max_tokens: 64, stream: false,
        ...(env.LOOM_ASK_MODEL === 'nvidia/nemotron-3.5-bolt-e4b' ? {
          chat_template_kwargs: { enable_thinking: false },
        } : {}),
        messages: [
          { role: 'system', content: INSTRUCTIONS },
          { role: 'user', content: JSON.stringify({
            question: CASES[caseId].question,
            choices: Object.entries(CASES).map(([id, { navigation }]) => ({ id, navigation })),
          }) },
        ],
      }),
    });
  } catch {
    return error('upstream-unavailable');
  }
  if (response.status >= 300 && response.status < 400) return error('upstream-redirect-refused');
  if (response.status === 401 || response.status === 403) return error('upstream-auth-rejected');
  if (response.status === 404) return error('upstream-model-not-found');
  if (response.status === 429) return error('upstream-rate-limited');
  if (!response.ok) return error('upstream-http-error');
  let choices;
  try {
    const raw = await boundedText(response, 12 * 1024);
    if (raw === null) return error('invalid-model-response');
    choices = JSON.parse(raw)?.choices;
  } catch {
    return error('invalid-model-response');
  }
  if (!Array.isArray(choices) || choices.length !== 1) return error('invalid-model-response');
  const choice = choices[0], msg = choice?.message;
  if (choice?.finish_reason !== 'stop' || msg?.role !== 'assistant' || msg.refusal ||
      msg.tool_calls?.length || typeof msg.content !== 'string' || msg.content.length > 32) {
    return error('invalid-model-response');
  }
  const selected = msg.content.trim();
  if (!Object.hasOwn(CASES, selected)) return error('invalid-model-response');
  if (selected !== caseId) return error('unexpected-selection');
  return json({ pilot: 'synthetic-app-help', caseId, answer: CASES[caseId].answer }, 200);
}

export async function handleAskLoomPilot(request, env, { fetchImpl = globalThis.fetch } = {}) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/ask/pilot' || url.search || url.hash ||
      request.method !== 'POST' || request.headers.has('Origin') ||
      request.headers.has('Sec-Fetch-Site')) return notFound();
  const operator=typeof env?.LOOM_ASK_PILOT_TOKEN==='string'?env.LOOM_ASK_PILOT_TOKEN.trim():'';
  if (typeof env?.LOOM_ASK_PILOT_ENABLED!=='string'||env.LOOM_ASK_PILOT_ENABLED.trim() !== 'true' ||
      !TOKEN.test(operator) ||
      typeof env.NVIDIA_NIM_API_KEY !== 'string' || !env.NVIDIA_NIM_API_KEY.trim() ||
      typeof env.LOOM_ASK_MODEL !== 'string' || !MODEL.test(env.LOOM_ASK_MODEL) ||
      typeof env.LOOM_ASK_PILOT_BUDGET?.idFromName !== 'function' ||
      typeof env.LOOM_ASK_PILOT_BUDGET?.get !== 'function') return notFound();
  const presented = /^Bearer ([A-Za-z0-9_-]{43})$/u.exec(request.headers.get('Authorization') ?? '')?.[1];
  try {
    if (!presented || !await sameToken(operator, presented)) return notFound();
  } catch {
    return notFound();
  }
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*utf-8)?$/iu.test(request.headers.get('Content-Type') ?? '') ||
      request.headers.has('Content-Encoding')) return error('invalid-content-type', 415);
  const raw = await boundedText(request, 128);
  // Tiny exact allowlist, rejects duplicate fields, arbitrary text, queries and IDs.
  const preset = /^[ \r\n\t]*\{[ \r\n\t]*"caseId"[ \r\n\t]*:[ \r\n\t]*"(calendar|backup|theme)"[ \r\n\t]*\}[ \r\n\t]*$/u.exec(raw ?? '')?.[1];
  if (!preset) return error('invalid-case', 400);
  try {
    const status = await reserve(env);
    if (status === 429) return error('daily-pilot-budget-exhausted', 429);
    if (status !== 204) { console.warn('Loom pilot quota rejected request',status); return error('budget-unavailable', 503); }
  } catch (errorFromBudget) {
    const reason=String(errorFromBudget?.message??'').match(/redirect|sqlite|not a function|method|cannot|not found|not permitted|unexpected|unavailable|storage|illegal invocation/iu)?.[0]??'other';
    console.warn('Loom pilot quota failed', errorFromBudget?.name, reason);
    return error('budget-unavailable', 503);
  }
  return syntheticMatch(preset, env, fetchImpl);
}

// SQLite-backed Durable Object with one shared name. A single atomic statement
// permits one request per UTC day globally, including concurrent calls, failures and restarts.
export class AskLoomPilotBudget {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS pilot_quota (singleton INTEGER PRIMARY KEY CHECK(singleton = 1), utc_day TEXT NOT NULL)');
  }

  fetch(request) {
    const url = new URL(request.url);
    if (request.method !== 'POST' || url.pathname !== '/reserve' || url.search) {
      return new Response(null, { status: 404 });
    }
    const day = new Date().toISOString().slice(0, 10);
    const accepted = this.sql.exec(
      'INSERT INTO pilot_quota (singleton, utc_day) VALUES (1, ?) ' +
      'ON CONFLICT(singleton) DO UPDATE SET utc_day = excluded.utc_day ' +
      'WHERE pilot_quota.utc_day < excluded.utc_day RETURNING utc_day', day,
    ).toArray().length === 1;
    return new Response(null, { status: accepted ? 204 : 429 });
  }
}
