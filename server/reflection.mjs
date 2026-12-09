// Private, budgeted reflection selector. Never accept a life story or generate wellness advice.
const NIM_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const MODEL = 'nvidia/nemotron-3.5-bolt-e4b';
const PILOT_BUDGET_NAME = 'loom-ask-pilot-global';
const PILOT_BUDGET_URL = 'https://loom-ask-pilot-budget.internal/reserve';
const TOKEN = /^[A-Za-z0-9_-]{43}$/u;
const STYLES = new Set(['gentle', 'direct']);
const PROMPTS = Object.freeze({
  feelings: Object.freeze({
    'name-a-feeling': 'If a word comes to mind, what feeling would you give yourself room for right now?',
    'notice-one-thing': 'What is one feeling you notice right now, without needing to change it?',
  }),
  'next-step': Object.freeze({
    'make-it-smaller': 'What is one next step that could be small enough for today?',
    'choose-one-thing': 'What is one thing that is within your control right now?',
  }),
  support: Object.freeze({
    'choose-comfort': 'What kind of company or comfort would feel welcome right now?',
    'ask-one-person': 'Who is one person you might feel comfortable reaching out to?',
  }),
});
const INSTRUCTIONS = 'Select one candidate ID for the requested style. Return only the exact bare ID. Do not write advice, a prompt, a diagnosis, or any other words.';

function json(body, status) {
  return Response.json(body, { status, headers: {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
  } });
}

async function textUpTo(message, limit) {
  const length = message.headers.get('content-length');
  if (!message.body || (length !== null && (!/^\d{1,8}$/.test(length) || Number(length) > limit))) return null;
  const reader = message.body.getReader();
  const bytes = new Uint8Array(limit);
  let used = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used));
      if (used + value.byteLength > limit) { void reader.cancel().catch(() => {}); return null; }
      bytes.set(value, used);
      used += value.byteLength;
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function selectedInput(text) {
  const body = /^\s*\{([^{}]*)\}\s*$/u.exec(text ?? '')?.[1];
  if (!body) return null;
  const parsed = Object.create(null);
  for (const property of body.split(',')) {
    const pair = /^[ \t\r\n]*"(focus|style|consent)"[ \t\r\n]*:[ \t\r\n]*(true|"[a-z-]{1,12}")[ \t\r\n]*$/u.exec(property);
    if (!pair || Object.hasOwn(parsed, pair[1])) return null;
    parsed[pair[1]] = JSON.parse(pair[2]);
  }
  if (parsed.consent !== true || typeof parsed.focus !== 'string' || !Object.hasOwn(PROMPTS, parsed.focus)
      || ('style' in parsed && !STYLES.has(parsed.style))) return null;
  return { focus: parsed.focus, style: parsed.style || 'gentle' };
}

async function authorized(request, env) {
  if (env?.LOOM_REFLECT_PILOT_ENABLED !== 'true' || !TOKEN.test(env?.LOOM_REFLECT_PILOT_TOKEN ?? '')
      || typeof env?.NVIDIA_NIM_API_KEY !== 'string' || !env.NVIDIA_NIM_API_KEY.trim()
      || typeof env?.LOOM_ASK_PILOT_BUDGET?.idFromName !== 'function'
      || typeof env?.LOOM_ASK_PILOT_BUDGET?.get !== 'function' || request.headers.has('Origin')
      || request.headers.has('Sec-Fetch-Site') || request.headers.has('Cookie')) return false;
  const presented = /^Bearer ([A-Za-z0-9_-]{43})$/u.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!presented) return false;
  const encoder = new TextEncoder();
  try {
    const expectedBytes = encoder.encode(env.LOOM_REFLECT_PILOT_TOKEN);
    const actualBytes = encoder.encode(presented);
    if (typeof crypto.subtle.timingSafeEqual === 'function') return crypto.subtle.timingSafeEqual(expectedBytes, actualBytes);
    const key = await crypto.subtle.importKey('raw', expectedBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    const proof = await crypto.subtle.sign('HMAC', key, expectedBytes);
    return await crypto.subtle.verify('HMAC', key, proof, actualBytes);
  } catch {
    return false;
  }
}

async function selectPrompt(env, fetchImpl, focus, style) {
  const prompts = PROMPTS[focus];
  const candidates = Object.entries(prompts).map(([id, label]) => ({ id, label }));
  const response = await fetchImpl(NIM_URL, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Bearer ' + env.NVIDIA_NIM_API_KEY.trim(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL, temperature: 0, max_tokens: 24, stream: false,
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        { role: 'system', content: INSTRUCTIONS },
        { role: 'user', content: JSON.stringify({ focus, style, candidates }) },
      ],
    }),
  });
  if (!response.ok) { void response.body?.cancel().catch(() => {}); return null; }
  const raw = await textUpTo(response, 12 * 1024);
  if (!raw) return null;
  const choices = JSON.parse(raw)?.choices;
  if (!Array.isArray(choices) || choices.length !== 1) return null;
  const first = choices[0], message = first?.message;
  if (first?.finish_reason !== 'stop' || message?.role !== 'assistant' || message.refusal
      || (message.tool_calls !== undefined && message.tool_calls !== null
      && (!Array.isArray(message.tool_calls) || message.tool_calls.length > 0)) || typeof message.content !== 'string' || message.content.length > 40) return null;
  const id = message.content.trim();
  return Object.hasOwn(prompts, id) ? id : null;
}

export async function handleLoomReflection(request, env, { fetchImpl = globalThis.fetch } = {}) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/reflect' || url.search || !['GET', 'POST'].includes(request.method)) {
    return json({ error: 'not_found' }, 404);
  }
  const admitted = await authorized(request, env);
  if (request.method === 'GET') return json({ available: admitted }, 200);
  if (!admitted) return json({ error: 'not_found' }, 404);
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*utf-8)?$/iu.test(request.headers.get('Content-Type') ?? '')
      || request.headers.has('Content-Encoding')) return json({ error: 'invalid_content_type' }, 415);
  const input = selectedInput(await textUpTo(request, 160));
  if (!input) return json({ error: 'invalid_selection_or_consent' }, 400);

  try {
    const budget = env.LOOM_ASK_PILOT_BUDGET;
    const stub = budget.get(budget.idFromName(PILOT_BUDGET_NAME));
    const reservation = await stub.fetch(new Request(PILOT_BUDGET_URL, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(3000),
    }));
    if (reservation.status === 429) return json({ error: 'pilot_budget_exhausted' }, 429);
    if (reservation.status !== 204) return json({ error: 'unavailable' }, 503);
  } catch {
    return json({ error: 'unavailable' }, 503);
  }

  try {
    const promptId = await selectPrompt(env, fetchImpl, input.focus, input.style);
    if (promptId) return json({ status: 'prompt', promptId }, 200);
  } catch {
    // No upstream messages, personal fields, provider response, or key in client errors.
  }
  return json({ error: 'selector_unavailable' }, 502);
}
