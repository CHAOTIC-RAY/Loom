const PATH = '/api/loom-companion';
const APK_ORIGIN = 'https://loom.local';
const NIM_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const NIM_DEFAULT_MODEL = 'nvidia/nemotron-3.5-bolt-e4b';
const OR_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OR_DEFAULT_MODEL = 'meta/muse-ember-1.1:free';
const BUDGET_URL = 'https://loom-casual-reflection-budget.internal/reserve';
const BUDGET_NAME = 'loom-companion-v1';
const DAILY_LIMIT = 40;

const SYSTEM_PROMPT = [
  'You are Loom, a calm, warm, botanical cycle and wellness companion.',
  'Reply in 1 to 2 concise sentences (under 45 words) in everyday, non-judgmental language.',
  'Be empathetic and gently curious. You may invite a small reflection or logging step.',
  'Never diagnose, prescribe, give medical advice, claim clinical authority, or ask for personally identifying information.',
  'If the user expresses crisis or self-harm, warmly advise contacting local emergency services or a trusted person immediately.',
].join(' ');

const CRISIS = /\b(?:suicid\w*|self[ -]?harm|kill\s+myself|hurt\s+myself|end\s+my\s+life|want\s+to\s+die)\b/iu;

function json(value, status = 200) {
  return Response.json(value, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function sameOrigin(request, parsed) {
  if (parsed.protocol !== 'https:' && parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') return false;
  const source = request.headers.get('Origin');
  const native = request.headers.get('X-Loom-Native');
  const site = request.headers.get('Sec-Fetch-Site');
  if (native !== null || source === APK_ORIGIN) return native === '1' && source === APK_ORIGIN && site === null;
  if (site !== null && site !== 'same-origin') return false;
  return source === null || source === parsed.origin;
}

const hasKey = (v) => typeof v === 'string' && v.trim().length >= 16 && v.trim().length <= 512 && !/\s/u.test(v.trim());

async function reserveBudget(env) {
  if (typeof env?.LOOM_CASUAL_REFLECTION_BUDGET?.idFromName !== 'function') return true;
  try {
    const id = env.LOOM_CASUAL_REFLECTION_BUDGET.idFromName(BUDGET_NAME);
    const stub = env.LOOM_CASUAL_REFLECTION_BUDGET.get(id);
    const res = await stub.fetch(BUDGET_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit: DAILY_LIMIT }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function callProvider(url, apiKey, model, messages, fetcher, extraHeaders = {}) {
  const response = await fetcher(url, {
    method: 'POST',
    redirect: 'manual',
    signal: AbortSignal.timeout(14000),
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.65,
      max_tokens: 140,
    }),
  });
  if (!response.ok) return { ok: false, status: response.status };
  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string') return { ok: false, status: 502 };
  const cleaned = text.replace(/\s+/gu, ' ').trim().slice(0, 360);
  return cleaned ? { ok: true, reply: cleaned } : { ok: false, status: 502 };
}

export async function handleLoomCompanion(request, env, fetcher = fetch) {
  const parsed = new URL(request.url);
  if (parsed.pathname !== PATH || parsed.search) return json({ error: 'not_found' }, 404);
  if (!sameOrigin(request, parsed)) return json({ error: 'forbidden' }, 403);

  const nvidiaOk = hasKey(env?.NVIDIA_API_KEY);
  const openrouterOk = env?.LOOM_OPENROUTER_ENABLED !== 'false' && hasKey(env?.OPENROUTER_API_KEY);
  const available = nvidiaOk || openrouterOk;

  if (request.method === 'GET') {
    return json({ available, providers: { nvidia: nvidiaOk, openrouter: openrouterOk } });
  }
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!available) return json({ error: 'companion_unavailable' }, 503);

  let body;
  try {
    const raw = await request.text();
    if (!raw || raw.length > 2048) return json({ error: 'invalid_request' }, 400);
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  if (body?.consent !== true || typeof body?.message !== 'string') {
    return json({ error: 'invalid_request' }, 400);
  }
  const message = body.message.trim().slice(0, 500);
  if (!message) return json({ error: 'empty_message' }, 400);

  if (CRISIS.test(message)) {
    return json({
      kind: 'reply',
      provider: 'safety',
      reply: 'If you may be in immediate danger, please contact your local emergency service or reach out to someone you trust right now. You do not have to carry this alone.',
    });
  }

  if (!(await reserveBudget(env))) {
    return json({ error: 'rate_limited' }, 429);
  }

  const contextParts = [];
  if (typeof body.mode === 'string' && /^(?:checkin|reflection|guide)$/u.test(body.mode)) {
    contextParts.push(`mode=${body.mode}`);
  }
  if (typeof body.cyclePhase === 'string' && /^(?:period|follicular|ovulation|luteal)$/u.test(body.cyclePhase)) {
    contextParts.push(`cycle_phase=${body.cyclePhase}`);
  }
  if (typeof body.mood === 'string' && body.mood.length <= 24) {
    contextParts.push(`logged_mood=${body.mood}`);
  }

  const userContent = contextParts.length
    ? `[Context: ${contextParts.join(', ')}]\n${message}`
    : message;

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userContent },
  ];

  if (nvidiaOk) {
    const model = typeof env?.LOOM_ASK_MODEL === 'string' && env.LOOM_ASK_MODEL.trim()
      ? env.LOOM_ASK_MODEL.trim()
      : NIM_DEFAULT_MODEL;
    try {
      const res = await callProvider(NIM_URL, env.NVIDIA_API_KEY, model, messages, fetcher);
      if (res.ok) return json({ kind: 'reply', provider: 'nvidia', reply: res.reply });
    } catch {}
  }

  if (openrouterOk) {
    const model = typeof env?.LOOM_OPENROUTER_MODEL === 'string' && env.LOOM_OPENROUTER_MODEL.trim()
      ? env.LOOM_OPENROUTER_MODEL.trim()
      : OR_DEFAULT_MODEL;
    try {
      const res = await callProvider(OR_URL, env.OPENROUTER_API_KEY, model, messages, fetcher, {
        'HTTP-Referer': parsed.origin,
        'X-Title': 'Loom',
      });
      if (res.ok) return json({ kind: 'reply', provider: 'openrouter', reply: res.reply });
    } catch {}
  }

  return json({ error: 'upstream_unavailable' }, 502);
}
