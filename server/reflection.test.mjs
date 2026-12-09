import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
import { handleLoomReflection } from './reflection.mjs';

const key = 'test-only-fake-provider-key';
const token = 'S'.repeat(43);
const otherToken = 'T'.repeat(43);
const valid = { focus: 'feelings', style: 'direct', consent: true };
const endpoint = 'https://loom.test/api/reflect';
const post = (value = valid, { bearer = token, headers = {}, url = endpoint } = {}) => new Request(url, {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + bearer, 'Content-Type': 'application/json', ...headers },
  body: typeof value === 'string' ? value : JSON.stringify(value),
});
const output = (content = 'notice-one-thing', message = {}) => Response.json({
  choices: [{ finish_reason: 'stop', message: { role: 'assistant', content, ...message } }],
});

function setup(reserveStatus = 204, response = () => output()) {
  const state = { out: 0, reserve: 0, seen: undefined };
  const env = {
    LOOM_REFLECT_PILOT_ENABLED: 'true', LOOM_REFLECT_PILOT_TOKEN: token, NVIDIA_NIM_API_KEY: key,
    LOOM_ASK_PILOT_BUDGET: {
      idFromName(name) { assert.equal(name, 'loom-ask-pilot-global'); return name; },
      get() {
        return { fetch: async request => {
          state.reserve++;
          assert.equal(request.url, 'https://loom-ask-pilot-budget.internal/reserve');
          assert.equal(request.method, 'POST');
          assert.equal(request.body, null);
          assert.equal(request.headers.has('Authorization'), false);
          return new Response(null, { status: reserveStatus });
        } };
      },
    },
  };
  const fetchImpl = async (url, options) => { state.out++; state.seen = { url, options }; return response(); };
  return { state, env, run: (req, environment = env) => handleLoomReflection(req, environment, { fetchImpl }) };
}

test('routed public capability remains unavailable by default', async () => {
  const read = await worker.fetch(new Request(endpoint), {});
  assert.equal(read.status, 200);
  assert.deepEqual(await read.json(), { available: false });
  assert.equal(read.headers.get('Cache-Control'), 'no-store');
  assert.equal((await worker.fetch(post(), {})).status, 404);
});

test('requires separate operator token and all bindings; blocks browser and query inputs', async () => {
  const { state, env, run } = setup();
  for (const [request, configs] of [
    [post(), { LOOM_REFLECT_PILOT_ENABLED: 'false' }],
    [post({ ...valid }), { LOOM_REFLECT_PILOT_TOKEN: undefined, LOOM_ASK_PILOT_TOKEN: token }],
    [post(), { NVIDIA_NIM_API_KEY: undefined }],
    [post(), { LOOM_ASK_PILOT_BUDGET: undefined }],
    [post(valid, { bearer: otherToken }), {}],
    [post(valid, { headers: { Origin: 'https://loom.test' } }), {}],
    [post(valid, { headers: { 'Sec-Fetch-Site': 'same-origin' } }), {}],
    [post(valid, { headers: { Cookie: 'private=test' } }), {}],
    [post(valid, { url: endpoint + '?topic=synthetic-test' }), {}],
  ]) assert.equal((await run(request, { ...env, ...configs })).status, 404);
  const read = await run(new Request(endpoint, { headers: { Authorization: 'Bearer ' + token } }));
  assert.deepEqual(await read.json(), { available: true });
  assert.equal(state.reserve, 0);
  assert.equal(state.out, 0);
});

test('requires exact true consent and rejects unknown fields, duplicate keys, unbounded data and free text', async () => {
  const { state, run } = setup();
  for (const value of [
    { focus: 'feelings' }, { ...valid, consent: false }, { ...valid, consent: 'true' },
    { ...valid, focus: 'diagnosis' }, { ...valid, style: 'anything-else' },
    { ...valid, journal: 'private text' }, { ...valid, focus: 'testing'.repeat(180) },
    '{"focus":"support","focus":"feelings","consent":true}',
    '{"focus":"feelings","consent":true,"consent":false}',
  ]) assert.equal((await run(post(value))).status, 400);
  assert.equal((await run(post(valid, { headers: { 'Content-Type': 'text/plain' } }))).status, 415);
  assert.equal(state.reserve, 0);
  assert.equal(state.out, 0);
});

test('makes just one bounded request with fixed choices and returns only an allowed prompt ID', async () => {
  const { state, run } = setup();
  const response = await run(post(valid, { headers: { 'X-Synthetic-Private': 'private marker' } }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'prompt', promptId: 'notice-one-thing' });
  assert.equal(state.reserve, 1);
  assert.equal(state.out, 1);
  assert.equal(state.seen.url, 'https://integrate.api.nvidia.com/v1/chat/completions');
  const details = state.seen.options;
  assert.equal(details.redirect, 'error');
  assert.equal(details.headers.Authorization, 'Bearer ' + key);
  assert.equal(Object.keys(details.headers).length, 2);
  const payload = JSON.parse(details.body);
  assert.equal(payload.model, 'nvidia/nemotron-3.5-bolt-e4b');
  assert.equal(payload.max_tokens, 24);
  assert.equal(payload.chat_template_kwargs.enable_thinking, false);
  const safe = JSON.parse(payload.messages[1].content);
  assert.deepEqual(Object.keys(safe), ['focus', 'style', 'candidates']);
  assert.equal(safe.focus, 'feelings');
  assert.equal(safe.style, 'direct');
  assert.deepEqual(safe.candidates.map(({ id }) => id), ['name-a-feeling', 'notice-one-thing']);
  assert.doesNotMatch(details.body, /private marker|test-only-fake-provider-key|SSSSSS/);
});

test('defaults to a coarse style and only accepts IDs allowed for the selected focus', async () => {
  const { state, run } = setup(204, () => output('make-it-smaller'));
  const response = await run(post({ focus: 'next-step', consent: true }));
  assert.equal(response.status, 200);
  assert.equal(JSON.parse(JSON.parse(state.seen.options.body).messages[1].content).style, 'gentle');
  for (const mock of [
    () => output('choose-comfort'), () => output('notice-one-thing plus provider words'),
    () => output('notice-one-thing', { refusal: 'redacted provider refusal' }),
    () => output('notice-one-thing', { tool_calls: [{ test: 'unexpected' }] }),
    () => new Response('x'.repeat(13 * 1024)),
    () => new Response('private upstream details', { status: 503 }),
  ]) {
    const sample = setup(204, mock);
    const rejected = await sample.run(post());
    assert.equal(rejected.status, 502);
    assert.deepEqual(await rejected.json(), { error: 'selector_unavailable' });
  }
});

test('hard budget refusals and budget service failures never reach NVIDIA', async () => {
  for (const [budgetStatus, status] of [[429, 429], [302, 503], [500, 503]]) {
    const { state, run } = setup(budgetStatus);
    assert.equal((await run(post())).status, status);
    assert.equal(state.reserve, 1);
    assert.equal(state.out, 0);
  }
  const { state, env, run } = setup();
  env.LOOM_ASK_PILOT_BUDGET.get = () => { throw new Error('test error'); };
  assert.equal((await run(post())).status, 503);
  assert.equal(state.out, 0);
});
