import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReviewQueue, parseTopicXml, renderMarkdown } from '../scripts/medlineplus-review.mjs';

const envelope = (docs = '', count = 1) => '<?xml version="1.0" encoding="UTF-8"?>\n<nlmSearchResult><term>ignored</term><count>' + count + '</count><list num="' + count + '" start="0" per="3">' + docs + '</list></nlmSearchResult>';
const doc = (url, title, rank = 0) => '<document rank="' + rank + '" url="' + url + '"><content name="title">' + title +
  '</content><content name="FullSummary"><p>Do not include licensed text.</p></content><content name="snippet">Or snippets.</content></document>';
const valid = envelope(doc('https://medlineplus.gov/menstruation.html', '<span class="qt0">Cycle</span> &amp; periods'));
const response = (text = valid, init = {}) => new Response(text, { headers: { 'content-type': 'text/xml;charset=UTF-8', ...init.headers }, status: init.status ?? 200 });

test('extracts only bounded official title, canonical URL and provenance', () => {
  const result = parseTopicXml(valid);
  assert.deepEqual(result, [{
    title: 'Cycle & periods', url: 'https://medlineplus.gov/menstruation.html', rank: 0,
    publisher: 'MedlinePlus / U.S. National Library of Medicine', status: 'pending-review',
  }]);
  assert.doesNotMatch(JSON.stringify(result), /licensed text|snippet/);
});

test('rejects alternate domains, unsafe titles, malformed or declared XML', () => {
  for (const xml of [
    envelope(doc('https://medlineplus.gov.example.com/menstruation.html', 'Invalid')),
    envelope(doc('https://medlineplus.gov/menstruation.html?q=private', 'Bad URL')),
    envelope(doc('https://medlineplus.gov/menstruation.html', '&lt;script&gt;')),
    '<!DOCTYPE nlmSearchResult [<!ENTITY payload SYSTEM "file:///synthetic">]>' + valid,
    valid.replace('</nlmSearchResult>', ''),
    envelope(doc('https://medlineplus.gov/menstruation.html', 'Malformed'), 0),
  ]) assert.throws(() => parseTopicXml(xml));
  assert.deepEqual(parseTopicXml(envelope('', 0)), []);
});

test('deduplicates official aliases and orders by rank', () => {
  const result = parseTopicXml(envelope(
    doc('https://www.medlineplus.gov/menstruation.html', 'Cycles', 2)
    + doc('https://medlineplus.gov/menstruation.html', 'Cycles', 2)
    + doc('https://medlineplus.gov/menstruationandhealth.html', 'Menstruation', 1),
    3,
  ));
  assert.deepEqual(result.map(item => item.rank), [1, 2]);
});

test('requests six fixed topics with no caller data, credentials, or follow-on requests', async () => {
  const urls = [];
  const queue = await buildReviewQueue({
    now: new Date('2026-12-09T08:00:00Z'), terms: ['PRIVATE_SYNTHETIC_TEXT'],
    fetcher: async (url, init) => {
      urls.push(url);
      assert.equal(url.origin, 'https://wsearch.nlm.nih.gov');
      assert.equal(url.pathname, '/ws/query');
      assert.equal(url.searchParams.get('db'), 'healthTopics');
      assert.equal(url.searchParams.get('retmax'), '3');
      assert.equal(url.searchParams.get('rettype'), 'brief');
      assert.equal(init.credentials, 'omit');
      assert.equal(init.redirect, 'error');
      assert.equal(init.signal instanceof AbortSignal, true);
      return response();
    },
  });
  assert.equal(urls.length, 6);
  assert.equal(new Set(urls.map(url => url.searchParams.get('term'))).size, 6);
  assert.doesNotMatch(urls.join(' '), /PRIVATE_SYNTHETIC_TEXT/);
  assert.equal(queue.checkedOn, '2026-12-09');
  assert.equal(queue.workflow, 'manual-clinical-review');
  assert.match(renderMarkdown(queue), /Cycle & periods.*pending review/);
  assert.doesNotMatch(renderMarkdown(queue), /licensed text|snippet/);
});

test('fails closed on remote errors, wrong format, and oversized streaming bodies', async () => {
  for (const reply of [
    () => response('remote message', { status: 503 }),
    () => response('redirected to HTML', { headers: { 'content-type': 'text/html' } }),
    () => response(valid, { headers: { 'content-length': '900000' } }),
    () => response('x'.repeat(400 * 1024)),
  ]) {
    let calls = 0;
    await assert.rejects(buildReviewQueue({ fetcher: async () => { calls++; return reply(); } }), /MedlinePlus/);
    assert.equal(calls, 1);
  }
});

test('reads encoded search highlighting used by the live MedlinePlus title response', () => {
 const xml='<nlmSearchResult><count>1</count><list><document rank="0" url="https://medlineplus.gov/birthcontrol.html"><content name="title">&lt;span class="qt0"&gt;&lt;span class="qt1"&gt;Birth Control&lt;/span&gt;&lt;/span&gt;</content></document></list></nlmSearchResult>';
 assert.equal(parseTopicXml(xml)[0].title,'Birth Control');
});
