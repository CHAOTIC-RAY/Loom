import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendGuidedJournalNote, buildJournalDraft, createGuidedJournal, createJournalSession,
  getJournalPrompt, shouldPauseJournal,
} from '../app/guided-journal.js';

test('follow-up reflects the latest cue, or keeps a previous cue when there is no new one', () => {
  assert.notEqual(getJournalPrompt(['I laughed today.']), getJournalPrompt(['I felt exhausted.']));
  assert.match(getJournalPrompt(['I saw my sister.', 'At noon.']), /how it felt/u);
  assert.match(getJournalPrompt(['My friend visited.', 'I felt worried about work.']), /got through/u);
  assert.equal(getJournalPrompt(['first', 'second', 'third']), null);
});

test('draft is extractive, preserves negation, caps and de-duplicates excerpts', () => {
  assert.equal(buildJournalDraft(['I did not sleep well.', '', 'I did not sleep well.', 'ignore']), 'Guided journal\n\n• I did not sleep well.');
  const long = 'I wrote down a simple fact about my day. ' + 'The rest can be left in the private drafts. '.repeat(12);
  const draft = buildJournalDraft([long]);
  assert.ok(draft.length < 250);
  assert.match(draft, /^Guided journal\n\n• I wrote down a simple fact about my day\./u);
  assert.equal(buildJournalDraft(['   ']), '');
});

test('append is idempotent, preserves original exactly, and refuses overflow', () => {
  const old = '  Existing private note.  ';
  const extra = buildJournalDraft(['A second note.']);
  const joined = appendGuidedJournalNote(old, extra);
  assert.equal(joined, old + '\n\n' + extra);
  assert.equal(appendGuidedJournalNote(joined, extra), joined);
  assert.equal(appendGuidedJournalNote(old, extra, old.length + 1), null);
  assert.equal(appendGuidedJournalNote('', extra), extra);
});

test('draft appears only after the third answer or a valid finish early', () => {
  const session = createJournalSession();
  assert.equal(session.answer('ignored').phase, 'intro');
  assert.equal(session.start().phase, 'answering');
  assert.equal(session.answer('', true).phase, 'answering');
  assert.equal(session.answer('Had a long day.').draft, '');
  assert.equal(session.answer('Other details').draft, '');
  assert.match(session.answer('One good moment.').draft, /One good moment/u);
  const early = createJournalSession();
  early.start();
  assert.equal(early.answer('Worth remembering.').phase, 'answering');
  assert.match(early.answer('', true).draft, /Worth remembering/u);
  assert.equal(early.clear('cancelled').draft, '');
});

test('urgent language pauses the session, clears earlier answers, and never produces a summary', () => {
  assert.equal(shouldPauseJournal('I am not safe right now.'), true);
  assert.equal(shouldPauseJournal('I felt unsafe on a video game map.'), false);
  const session = createJournalSession();
  session.start();
  session.answer('Personal synthetic note.');
  assert.deepEqual(session.answer('I plan to die.'), { phase: 'paused', answered: 0, question: null, draft: '' });
  assert.equal(session.answer('finish', true).draft, '');
  assert.equal(buildJournalDraft(['common synthetic note', 'I want to die']), '');
});

class FakeElement extends EventTarget {
  constructor(tagName) {
    super();
    this.tagName = tagName;
    this.children = [];
    this.attributes = {};
    this.textContent = '';
    this.value = '';
    this.dataset = {};
  }
  append(...children) { for (const child of children) { child.parent = this; this.children.push(child); } }
  replaceChildren(...children) { for (const child of this.children) child.parent = null; this.children = []; this.append(...children); }
  setAttribute(key, value) { this.attributes[key] = value; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); }
  focus() {}
  click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
}

function mount(callbacks) {
  globalThis.document = { createElement: tagName => new FakeElement(tagName) };
  const root = new FakeElement('main');
  const ui = createGuidedJournal(callbacks).mount(root);
  const node = predicate => {
    const descendants = parent => parent.children.flatMap(child => [child, ...descendants(child)]);
    return descendants(root).find(predicate);
  };
  const click = name => {
    const button = node(element => element.tagName === 'button' && element.textContent === name);
    assert.ok(button, 'missing button: ' + name);
    button.click();
  };
  const type = value => {
    const field = node(element => element.tagName === 'textarea');
    assert.ok(field);
    field.value = value;
    field.dispatchEvent(new Event('input'));
  };
  const submit = () => node(element => element.tagName === 'form').dispatchEvent(new Event('submit', { cancelable: true }));
  return { root, ui, node, click, type, submit };
}

test('mounted UI autosaves exactly one completed draft, shows summary, and opens journal editor', async () => {
  const writes = [];
  let edit = 0;
  let complete;
  const { root, click, node, type, submit } = mount({
    existingNote: 'Prior journal content.',
    onSave: value => { writes.push(value); return new Promise(resolve => { complete = resolve; }); },
    onEdit: () => { edit++; },
  });
  assert.ok(node(el => el.textContent.includes('saves a short summary automatically')));
  click('Start writing');
  type('I laughed with a friend.');
  submit();
  assert.equal(writes.length, 0);
  assert.equal(node(el => el.tagName === 'textarea').value, '');
  assert.equal(node(el => el.textContent.includes('I laughed with a friend.')), undefined);
  type('Someone remembered my birthday.');
  submit();
  type('I want to remember the cake.');
  submit();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].mode, 'append');
  assert.ok(writes[0].note.includes('cake'));
  assert.ok(!writes[0].note.includes('Prior journal content'));
  assert.equal(node(el => el.textContent === 'Saving to Journal…').tagName, 'h2');
  complete(true);
  await Promise.resolve();
  assert.equal(node(el => el.textContent === 'Saved to Journal').tagName, 'h2');
  assert.equal(root.children[0].attributes['aria-busy'], 'false');
  click('Edit in Journal');
  assert.equal(edit, 1);
  assert.equal(root.children.length, 0);
});

test('mounted cancellation and urgent pause perform no writes', () => {
  let writes = 0, cancels = 0;
  const config = { onSave: () => writes++, onCancel: () => cancels++ };
  const first = mount(config);
  first.click('Start writing'); first.type('A synthetic note'); first.submit(); first.click('Cancel');
  assert.equal(writes, 0);
  assert.equal(cancels, 1);
  const second = mount(config);
  second.click('Start writing'); second.type('I am not safe'); second.click('Finish early');
  assert.equal(writes, 0);
  assert.equal(second.node(el => el.textContent === 'Let’s pause here').tagName, 'h2');
  assert.equal(second.node(el => el.textContent.includes('I am not safe')), undefined);
  second.click('Close');
  assert.equal(cancels, 2);
});

test('mounted save failure leaves a retryable draft without overwriting prior content', async () => {
  let writes = 0;
  const m = mount({ onSave: () => ++writes === 1 ? { saved: false, reason: 'note-full' } : true });
  m.click('Start writing'); m.type('Had a nice lunch.'); m.click('Finish early');
  await Promise.resolve();
  assert.equal(m.node(el => el.textContent === 'Couldn’t save this summary').tagName, 'h2');
  assert.ok(m.node(el => el.textContent.includes('too long')));
  m.click('Try again');
  await Promise.resolve();
  assert.equal(writes, 2);
  assert.ok(m.node(el => el.textContent === 'Saved to Journal'));
});
