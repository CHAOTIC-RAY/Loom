import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { CasualReflectionBudget, handleCasualReflection } from './casual-reflection.mjs';
import worker from './worker.mjs';

const origin = 'https://loom.example';
const endpoint = origin + '/api/casual-reflection';
const code = 'a'.repeat(43); // Synthetic and never a deployed credential.
const providerKey = 'dedicated-mock-server-key';
const ownerHeaders = { Authorization: 'Bearer ' + code };
const plainPrompt = 'What small thing might make the next part of today easier?';
const output = text => Response.json({
  choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: text } }],
});

function req({ method = 'POST', body = '{"topic":"focus","consent":true}', headers = {}, url = endpoint } = {}) {
  return new Request(url, {
    method,
    ...(method === 'POST' ? {
      body, duplex: 'half', headers: { Origin: origin, 'Content-Type': 'application/json', ...ownerHeaders, ...headers },
    } : { headers }),
  });
}

function fixture({
  configuration = {}, budgetStatus = 204, choose = () => output(plainPrompt),
} = {}) {
  const calls = [];
  const env = {
    LOOM_CASUAL_REFLECTION_ENABLED: 'true',
    LOOM_CASUAL_REFLECTION_CODE: code,
    NVIDIA_NIM_API_KEY: providerKey,
    LOOM_CASUAL_REFLECTION_BUDGET: {
      idFromName(name) { assert.equal(name, 'loom-casual-reflection-v1'); return 'separate-quota'; },
      get(id) {
        assert.equal(id, 'separate-quota');
        return { async fetch(internal) {
          calls.push('quota');
          assert.equal(internal.url, 'https://loom-casual-reflection-budget.internal/reserve');
          assert.equal(internal.method, 'POST');
          assert.equal(internal.redirect, 'manual');
          assert.equal(internal.body, null);
          assert.equal(internal.headers.has('Authorization'), false);
          return new Response(null, { status: budgetStatus });
        } };
      },
    },
    ...configuration,
  };
  const handle = request => handleCasualReflection(request, env, { async fetchImpl(url, init) {
    calls.push('provider');
    assert.equal(url, 'https://integrate.api.nvidia.com/v1/chat/completions');
    assert.equal(init.redirect, 'manual');
    assert.equal(init.headers.Authorization, 'Bearer ' + providerKey);
    assert.equal(Object.keys(init.headers).length, 2);
    assert.ok(!init.body.includes(code));
    const payload = JSON.parse(init.body);
    assert.equal(payload.model, 'nvidia/nemotron-3.5-bolt-e4b');
    assert.ok(payload.temperature > 0);
    assert.equal(payload.max_tokens, 64);
    assert.equal(payload.stream, false);
    assert.equal(payload.chat_template_kwargs.enable_thinking, false);
    assert.deepEqual(payload.messages.map(message => message.role), ['system', 'user']);
    const synthetic = JSON.parse(payload.messages[1].content);
    assert.deepEqual(Object.keys(synthetic), ['fictionalScenario']);
    assert.match(synthetic.fictionalScenario, /\b(?:fictional|generic)\b/);
    return choose(synthetic);
  } });
  return { calls, handle };
}

test('default Worker route is off; anonymous and disabled checks disclose no authenticated mode or quota', async () => {
  const liveShape = await worker.fetch(new Request(endpoint), {});
  assert.equal(liveShape.status, 200);
  assert.deepEqual(await liveShape.json(), { available: false });
  const { handle, calls } = fixture();
  assert.deepEqual(await (await handle(req({ method: 'GET' }))).json(), { available: false });
  assert.deepEqual(await (await handle(req({ method: 'GET', headers: ownerHeaders }))).json(), { available: true });
  for (const configuration of [
    { LOOM_CASUAL_REFLECTION_ENABLED: 'false' }, { LOOM_CASUAL_REFLECTION_CODE: '' },
    { NVIDIA_NIM_API_KEY: undefined }, { LOOM_CASUAL_REFLECTION_BUDGET: undefined },
  ]) {
    const disabled = fixture({ configuration });
    assert.deepEqual(await (await disabled.handle(req({ method: 'GET', headers: ownerHeaders }))).json(), { available: false });
    assert.equal((await disabled.handle(req())).status, 404);
    assert.deepEqual(disabled.calls, []);
  }
  assert.deepEqual(calls, []);
});

test('same-origin HTTPS and owner code are mandatory; no methods, query parameters or origin bypass expose mode', async () => {
  const { handle, calls } = fixture();
  for (const invalid of [
    req({ headers: { Authorization: 'Bearer ' + 'b'.repeat(43) } }),
    req({ headers: { Authorization: '' } }),
    req({ headers: { Origin: 'https://other.invalid' } }),
    req({ headers: { Origin: 'null' } }),
    req({ headers: { 'Sec-Fetch-Site': 'same-site' } }),
    req({ headers: { 'Sec-Fetch-Site': 'cross-site' } }),
    req({ url: endpoint + '?topic=focus' }),
    req({ url: endpoint.replace('https:', 'http:'), headers: { Origin: origin.replace('https:', 'http:') } }),
    req({ method: 'OPTIONS', headers: ownerHeaders }),
    new Request(endpoint, { method: 'POST', headers: { ...ownerHeaders, 'Content-Type': 'application/json' }, body: '{}' }),
  ]) assert.equal((await handle(invalid)).status, 404);
  assert.deepEqual(calls, []);
});

test('only the exact coarse category and affirmative consent are accepted; bad and oversized input never consumes quota', async () => {
  const { handle, calls } = fixture();
  for (const body of [
    '{"topic":"self-harm","consent":true}',
    '{"topic":"diagnosis","consent":true}',
    '{"topic":"Focus","consent":true}',
    '{"topic":"focus","consent":false}',
    '{"topic":"focus"}',
    '{"topic":"focus","consent":true,"message":"Synthetic private text"}',
    '{"topic":"focus","consent":true,"history":[]}',
    '{"topic":"focus","consent":true,"profile":"placeholder"}',
    '{"topic":"focus","consent":true,"topic":"general"}',
    '{"topic":"focus","consent":true,"consent":true}',
    '{"consent":true,"topic":"focus"}' + ' '.repeat(100),
    new Uint8Array([0xff]),
  ]) assert.equal((await handle(req({ body }))).status, 400);
  assert.equal((await handle(req({ headers: { 'Content-Type': 'text/plain' } }))).status, 415);
  assert.equal((await handle(req({ headers: { 'Content-Encoding': 'gzip' } }))).status, 415);
  assert.deepEqual(calls, []);
});

test('each approved category sends one static generic scenario; owner code and incoming headers are not forwarded', async () => {
  const histories = new Set();
  const { handle, calls } = fixture({ choose(synthetic) {
    histories.add(synthetic.fictionalScenario);
    return output(plainPrompt);
  } });
  for (const topic of ['pressure', 'focus', 'next', 'worry', 'low', 'frustrated', 'positive', 'support', 'alone', 'feelings', 'general']) {
    const response = await handle(req({ body: JSON.stringify({ consent: true, topic }),
      headers: { Cookie: 'mock-user-saved-state', 'Sec-Fetch-Site': 'same-origin' },
    }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
    assert.deepEqual(await response.json(), { kind: 'reply', reply: plainPrompt });
  }
  assert.equal(histories.size, 11);
  assert.deepEqual(calls, Array.from({ length: 11 }, () => ['quota', 'provider']).flat());
});

test('quota fails closed; redirects, malformed provider returns and unsafe copy are not echoed', async () => {
  for (const [budgetStatus, status] of [[429, 429], [500, 503]]) {
    const { handle, calls } = fixture({ budgetStatus });
    assert.equal((await handle(req())).status, status);
    assert.deepEqual(calls, ['quota']);
  }
  for (const choose of [
    () => { throw new Error('private provider details'); },
    () => new Response('provider redirect', { status: 302, headers: { Location: 'https://elsewhere.invalid' } }),
    () => new Response('malformed payload'),
    () => output('<script>something unsafe</script>'),
    () => output("What medication might safely manage what you are feeling now?"),
    () => output("What phone number could get you the help you need?"),
    () => output("What can you do to hurt yourself when you are alone?"),
    () => output('I am your therapist and I know what to do.'),
    () => output("What might help?\nWould you also like to try something else?"),
    () => output("What small thing might make the next part of today easier? https://other.invalid"),
    () => Response.json({ choices: [{ finish_reason: 'length', message: { role: 'assistant', content: plainPrompt } }] }),
  ]) {
    const { handle, calls } = fixture({ choose });
    const response = await handle(req());
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'reflection_unavailable' });
    assert.deepEqual(calls, ['quota', 'provider']);
  }
});

test('separate SQLite quota atomically grants exactly twenty daily attempts, surviving object restart', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const state = { storage: { sql: { exec(query, ...bindings) {
      return { toArray() { return db.prepare(query).all(...bindings); } };
    } } } };
    // The create statement must execute immediately, as it does in Workers
    // storage. The test wrapper uses Node SQLite's all() eagerly.
    state.storage.sql.exec = (query, ...bindings) => {
      const rows = db.prepare(query).all(...bindings);
      return { toArray: () => rows };
    };
    const object = new CasualReflectionBudget(state);
    const hit = target => target.fetch(new Request('https://loom-casual-reflection-budget.internal/reserve', { method: 'POST' }));
    const batch = await Promise.all(Array.from({ length: 25 }, async () => hit(object)));
    assert.equal(batch.filter(result => result.status === 204).length, 20);
    assert.equal(batch.filter(result => result.status === 429).length, 5);
    const restarted = new CasualReflectionBudget(state);
    assert.equal(hit(restarted).status, 429);
    db.prepare('UPDATE casual_reflection_quota SET day=?, attempts=20 WHERE slot=1').run('2000-01-01');
    assert.equal(hit(restarted).status, 204);
    assert.equal(db.prepare('SELECT attempts FROM casual_reflection_quota').get().attempts, 1);
    assert.equal(restarted.fetch(new Request('https://loom-casual-reflection-budget.internal/reserve')).status, 404);
  } finally { db.close(); }
});

test('short synthetic cache survives restart, expires, separates topics and rejects unrelated content',async()=>{
  const db=new DatabaseSync(':memory:');
  try{
    const state={storage:{sql:{exec(query,...bindings){
      const rows=db.prepare(query).all(...bindings);return {toArray:()=>rows};
    }}}};
    const request=(topic,method='GET',body)=>new Request('https://loom-casual-reflection-budget.internal/question/'+topic,{
      method,...(body?{headers:{'Content-Type':'text/plain'},body}:{}),
    });
    const question='What small part of an everyday routine makes it easier to pause?';
    const first=new CasualReflectionBudget(state);
    assert.equal(first.fetch(request('positive')).status,404);
    assert.equal((await first.fetch(request('positive','PUT',question))).status,204);
    assert.equal(first.fetch(request('general','PUT',question)).status,404);
    assert.equal((await first.fetch(request('feelings','PUT','What of the characters in the fictional scene may know your secret?'))).status,400);
    const restarted=new CasualReflectionBudget(state);
    assert.equal(await restarted.fetch(request('positive')).text(),question);
    assert.equal(restarted.fetch(request('feelings')).status,404);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM synthetic_followup_cache').get().count,1);
    db.prepare('UPDATE synthetic_followup_cache SET expires=?').run(Date.now()-100);
    assert.equal(restarted.fetch(request('positive')).status,404);
  }finally{db.close();}
});
