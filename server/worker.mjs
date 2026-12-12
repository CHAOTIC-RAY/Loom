import {partnerClipsRoute,handlePartnerClips} from './partner-clips.mjs';
import {partnerPhotosRoute,handlePartnerPhotos} from './partner-photos.mjs';
import { INVITE_MAP_ROUTE, handleInviteMap } from './invite-map.mjs';
import { handleFoodProducts } from './food-products.mjs';
import { handleConfiguredAi } from './loom-ai-access.mjs';
import { handleOpenRouterLoom } from './openrouter-loom.mjs';
import { handlePartnerShare, PartnerShare } from './partner-share.mjs';
export { PartnerShare };
import { handleCasualReflection } from './casual-reflection.mjs';
export { CasualReflectionBudget } from './casual-reflection.mjs';
import { handleLoomReflection } from './reflection.mjs';
import { handleAskLoomPilot } from './pilot-ask.mjs';
export { AskLoomPilotBudget } from './pilot-ask.mjs';
import { handleAskLoom } from './ask-loom.mjs';

import { validGuide } from '../knowledge/validate.mjs';

const FIELDS = ['id', 'topic', 'title', 'summary', 'body', 'sourceUrl', 'sourceTitle', 'verifiedOn', 'status', 'revision'];
const LIMIT = 48;
const SELECT = `SELECT id, topic, title, summary, body, source_url AS sourceUrl,
  source_title AS sourceTitle, verified_on AS verifiedOn, status, revision
  FROM knowledge_guides
  WHERE status IN ('educational-unreviewed', 'reviewed')
  ORDER BY display_order, id LIMIT ${LIMIT}`;
const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

function json(payload, status, headers = {}) {
  return new Response(JSON.stringify(payload), { status, headers: { ...HEADERS, ...headers } });
}

function getTursoEndpoint(databaseUrl) {
  if (typeof databaseUrl !== 'string') return null;
  try {
    const url = new URL(databaseUrl.trim().replace(/^(?:libsql|turso):/i, 'https:'));
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.turso.io')
        || url.port || url.username || url.password || url.pathname !== '/'
        || url.search || url.hash) return null;
    return new URL('/v2/pipeline', url);
  } catch {
    return null;
  }
}

function parseResponse(payload) {
  const message = payload?.results?.[0];
  if (message?.type !== 'ok' || message.response?.type !== 'execute') return null;
  const { cols, rows } = message.response.result ?? {};
  if (!Array.isArray(cols) || !Array.isArray(rows) || rows.length > LIMIT
      || cols.length !== FIELDS.length || FIELDS.some((field, index) => cols[index]?.name !== field)) return null;
  const ids = new Set();
  const items = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== FIELDS.length) continue;
    const guide = {};
    for (let i = 0; i < FIELDS.length; i += 1) {
      const key = FIELDS[i];
      const cell = row[i];
      guide[key] = key === 'revision' && cell?.type === 'integer' ? Number(cell.value)
        : cell?.type === 'text' ? cell.value : undefined;
    }
    if (validGuide(guide) && !ids.has(guide.id)) {
      ids.add(guide.id);
      items.push(guide);
    }
  }
  return items.length ? { version: 1, items } : null;
}

export async function loadKnowledge(env, fetcher = fetch) {
  const endpoint = getTursoEndpoint(env?.TURSO_DATABASE_URL);
  const token = typeof env?.TURSO_AUTH_TOKEN === 'string' ? env.TURSO_AUTH_TOKEN.trim() : null;
  if (!endpoint || !token || /\s/.test(token)) { console.warn('Loom catalog unavailable: invalid or missing configuration'); return null; }
  try {
    const response = await fetcher(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ requests: [
        { type: 'execute', stmt: { sql: SELECT } },
        { type: 'close' },
      ] }),
      signal: AbortSignal.timeout(8000),
      redirect: 'manual',
    });
    if (response.status >= 300 && response.status < 400) {
      // Never forward the database token to a redirect destination.
      console.warn('Loom catalog unavailable: upstream redirect '+response.status);
      return null;
    }
    if (!response.ok) { console.warn('Loom catalog unavailable: upstream HTTP '+response.status); return null; }
    const result=parseResponse(await response.json());
    if (!result) console.warn('Loom catalog unavailable: no valid guides in upstream response');
    return result;
  } catch {
    console.warn('Loom catalog unavailable: upstream request or response failed');
    return null;
  }
}

export async function handleKnowledge(request, env, fetcher = fetch) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405, { Allow: 'GET' });
  if (new URL(request.url).search) return json({ error: 'query_not_allowed' }, 400);
  const knowledge = await loadKnowledge(env, fetcher);
  if (!knowledge) return json({ error: 'knowledge_unavailable' }, 503);
  return json(knowledge, 200, { 'Cache-Control': 'public, max-age=1800' });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === INVITE_MAP_ROUTE) return handleInviteMap(request, env);
    if (pathname === '/api/food-products') return handleFoodProducts(request, env);
    if (pathname === '/api/knowledge') return handleKnowledge(request, env);
    if (pathname === '/api/ask/pilot') return handleAskLoomPilot(request, env);
    if (['/api/casual-reflection', '/api/casual-greetings'].includes(pathname)) return handleCasualReflection(request, env);
    if (['/api/loom-followups','/api/loom-ai-access','/api/loom-personal-followup'].includes(pathname)){
      return handleConfiguredAi(request,env,{shared:forward=>handleOpenRouterLoom(forward,env,{loadKnowledge:()=>loadKnowledge(env)})});
    }
    if (pathname === '/api/openrouter-loom') return handleOpenRouterLoom(request, env, { loadKnowledge: () => loadKnowledge(env) });
    if (pathname === '/api/loom-companion') return json({ available: false }, request.method === 'GET' ? 200 : 503);
    if (pathname === partnerClipsRoute) return handlePartnerClips(request, env);
    if (pathname === partnerPhotosRoute) return handlePartnerPhotos(request, env);
    if (pathname === '/api/partner-share') return handlePartnerShare(request, env);
    if (pathname === '/api/reflect') return handleLoomReflection(request, env);
    if (pathname === '/api/ask') return handleAskLoom(request, env, { loadKnowledge: () => loadKnowledge(env) });
    if (pathname === '/api' || pathname.startsWith('/api/')) return json({ error: 'not_found' }, 404);
    return env.ASSETS.fetch(request);
  },
};
