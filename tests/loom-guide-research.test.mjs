import { test } from 'node:test';
import assert from 'node:assert/strict';
import { researchGuides, researchGuideDepth } from '../app/loom-guide-research.js';

const hosts = new Set([
  'www.monash.edu', 'academic.oup.com', 'pubmed.ncbi.nlm.nih.gov', 'www.nice.org.uk',
  'www.eshre.eu', 'pmc.ncbi.nlm.nih.gov', 'psychiatryonline.org', 'www.bmj.com',
  'www.nature.com', 'medlineplus.gov',
]);

test('Research shelf articles have stable IDs, reader shape, explicit status and substantial content', () => {
  assert.equal(researchGuides.length, 5);
  assert.equal(new Set(researchGuides.map(g => g.id)).size, 5);
  for (const guide of researchGuides) {
    assert.match(guide.id, /^research-[a-z-]+$/u);
    assert.equal(guide.kind, 'research');
    assert.equal(guide.topic, 'Research');
    assert.equal(guide.sourceChecked, '2026-12-09');
    assert.match(guide.status, /not clinically reviewed by Loom/u);
    assert.ok(guide.keywords.length >= 6);
    assert.equal(guide.headings.length, guide.body.length);
    const { sections } = researchGuideDepth(guide.id);
    assert.ok(sections.length >= 3);
    const text = [...guide.body, ...sections.flatMap(s => [...s.paragraphs, ...(s.bullets || [])])].join(' ');
    assert.ok(text.split(/\s+/u).length > 260, guide.id + ' is too short');
    assert.doesNotMatch(text, /<[^>]+>|\b\d+\.?\d*\s*mg\b/u);
  }
  assert.equal(researchGuideDepth('not-found'), undefined);
});

test('Sources are distinct, authoritative HTTPS URLs with real citation labels', () => {
  for (const { id, source, publisher } of researchGuides) {
    const { sources } = researchGuideDepth(id);
    assert.ok(sources.length >= 2);
    assert.equal(sources[0].url, source);
    assert.equal(sources[0].label, publisher);
    assert.equal(new Set(sources.map(s => s.url)).size, sources.length);
    for (const citation of sources) {
      const url = new URL(citation.url);
      assert.equal(url.protocol, 'https:');
      assert.equal(url.search, '');
      assert.equal(url.hash, '');
      assert.ok(hosts.has(url.hostname));
      assert.ok(citation.label.length > 22);
    }
  }
});

test('guide set includes limitations specific to the cited study design', () => {
  const joined = id => researchGuideDepth(id).sections.flatMap(s => s.paragraphs).join(' ');
  assert.match(joined('research-pcos-pmos'), /consensus.+not whether/u);
  assert.match(joined('research-endometriosis'), /receiving hospital care.+one point in time/u);
  assert.match(joined('research-cycle-mood'), /not to identify PMDD in a general population/u);
  assert.match(joined('research-cycle-variation'), /selected North Carolina cohort.+They do not predict/u);
  assert.match(joined('research-heavy-bleeding'), /tested a specific instrument/u);
});
