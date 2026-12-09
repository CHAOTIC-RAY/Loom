import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import worker, { handleKnowledge } from './worker.mjs';
import { TOPICS, validGuide } from '../knowledge/validate.mjs';

const catalog = JSON.parse(readFileSync(new URL('../knowledge/catalog.json', import.meta.url), 'utf8'));
const env = { TURSO_DATABASE_URL: 'libsql://loom-mock.turso.io', TURSO_AUTH_TOKEN: 'synthetic-test-token' };
const fields = ['id', 'topic', 'title', 'summary', 'body', 'sourceUrl', 'sourceTitle', 'verifiedOn', 'status', 'revision'];
const req = (path = '/api/knowledge', init) => new Request('https://loom.test' + path, init);
const upstream = (items, cols = fields) => Response.json({
  baton: null,
  results: [{
    type: 'ok', response: { type: 'execute', result: {
      cols: cols.map(name => ({ name })),
      rows: items.map(item => fields.map(field => ({
        type: field === 'revision' ? 'integer' : 'text',
        value: String(item[field]),
      }))),
    } },
  }, { type: 'ok', response: { type: 'close' } }],
});

test('seed has a source-attributed, explicitly unreviewed guide for each topic', () => {
  assert.equal(catalog.version, 1);
  assert.deepEqual(new Set(catalog.items.map(item => item.topic)), new Set(TOPICS));
  assert.equal(catalog.items.every(item => validGuide(item) && item.status === 'educational-unreviewed'), true);
});

test('sends fixed read-only query without forwarding profile inputs, headers, or cookies', async () => {
  let calls = 0;
  const response = await handleKnowledge(req('/api/knowledge', { headers: {
    Cookie: 'private=synthetic-value', Authorization: 'synthetic-incoming', 'X-Private-Header': 'synthetic-private',
  } }), env, async (endpoint, init) => {
    calls++;
    assert.equal(String(endpoint), 'https://loom-mock.turso.io/v2/pipeline');
    assert.equal(init.method, 'POST');
    assert.deepEqual(init.headers, { 'Content-Type': 'application/json', Authorization: 'Bearer synthetic-test-token' });
    assert.equal(init.redirect, 'manual');
    const { requests } = JSON.parse(init.body);
    assert.equal(requests.length, 2);
    assert.match(requests[0].stmt.sql, /^SELECT\b[\s\S]+FROM knowledge_guides[\s\S]+LIMIT 48$/u);
    assert.equal(Object.hasOwn(requests[0].stmt, 'args'), false);
    assert.deepEqual(requests[1], { type: 'close' });
    assert.doesNotMatch(init.body, /synthetic-/u);
    return upstream(catalog.items);
  });
  assert.equal(calls, 1);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=1800');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
  assert.deepEqual(await response.json(), catalog);
});

test('invalid method, query string, and wrong database host never contact the database', async () => {
  let calls = 0;
  const neverFetch = async () => { calls++; throw new Error('not allowed'); };
  const badMethod = await handleKnowledge(req('/api/knowledge', { method: 'POST', body: 'test' }), env, neverFetch);
  assert.equal(badMethod.status, 405);
  assert.equal(badMethod.headers.get('Allow'), 'GET');
  assert.equal((await handleKnowledge(req('/api/knowledge?topic=private'), env, neverFetch)).status, 400);
  for (const URL of ['http://loom-mock.turso.io', 'https://turso.io.example.org', 'https://loom-mock.turso.io/@example.org', 'https://user@loom-mock.turso.io']) {
    assert.equal((await handleKnowledge(req(), { ...env, TURSO_DATABASE_URL: URL }, neverFetch)).status, 503);
  }
  assert.equal((await handleKnowledge(req(), {}, neverFetch)).status, 503);
  assert.equal(calls, 0);
});

test('fails closed on bad response and emits an opaque, uncached error', async () => {
  for (const mock of [
    async () => { throw new Error('private upstream error'); },
    async () => new Response('private upstream error', { status: 403 }),
    async () => upstream([]),
    async () => upstream(catalog.items, [...fields].reverse()),
  ]) {
    const response = await handleKnowledge(req(), env, mock);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await response.json(), { error: 'knowledge_unavailable' });
  }
});

test('drops withdrawn, duplicate, or invalid entries rather than serving them', async () => {
  const good = catalog.items[0];
  const { status, items } = await (await handleKnowledge(req(), env, async () => upstream([
    good, good, { ...good, id: 'bad-host', sourceUrl: 'https://www.nhs.uk.example.org/' },
    { ...good, id: 'bad-date', verifiedOn: '2026-02-31' },
    { ...good, id: 'bad-markup', body: '<p>Text</p>' },
    { ...good, id: 'withdrawn', status: 'withdrawn' },
  ]))).json();
  assert.equal(status, undefined);
  assert.deepEqual(items, [good]);
});

test('assets are passed through; unknown API paths cannot become static assets', async () => {
  let assetPath;
  const assets = { ASSETS: { fetch: request => {
    assetPath = new URL(request.url).pathname;
    return new Response('asset');
  } } };
  assert.equal((await worker.fetch(req('/api/other'), assets)).status, 404);
  assert.equal((await worker.fetch(req('/api'), assets)).status, 404);
  assert.equal((await worker.fetch(req('/api/knowledge'), assets)).status, 503);
  assert.equal(assetPath, undefined);
  assert.equal(await (await worker.fetch(req('/static'), assets)).text(), 'asset');
  assert.equal(assetPath, '/static');
});

test('schema and generated seed are importable, idempotent and preserve reviewed content', () => {
  const seed = execFileSync(process.execPath, [fileURLToPath(new URL('../knowledge/seed-sql.mjs', import.meta.url))], { encoding: 'utf8' });
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(seed);
    assert.equal(db.prepare('SELECT count(*) AS count FROM knowledge_guides').get().count, catalog.items.length);
    db.exec("UPDATE knowledge_guides SET title = 'Clinician revision', status = 'reviewed' WHERE id = 'cycle-basics'");
    db.exec(seed);
    const row = db.prepare("SELECT title, status FROM knowledge_guides WHERE id = 'cycle-basics'").get();
    assert.equal(row.title, 'Clinician revision');
    assert.equal(row.status, 'reviewed');
    assert.equal(db.prepare('SELECT count(*) AS count FROM knowledge_guides').get().count, catalog.items.length);
  } finally {
    db.close();
  }
});

test('never forwards tokens to a redirect destination', async () => {
  let calls=0;
  const response=await handleKnowledge(req(),env,async (_url,init)=>{
    calls++;
    assert.equal(init.redirect,'manual');
    return new Response('',{ status:307, headers:{Location:'https://example.net/other'} });
  });
  assert.equal(response.status,503);
  assert.equal(calls,1);
});
