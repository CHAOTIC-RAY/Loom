import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendGuidedJournalNote, buildJournalDraft, createGuidedJournal, createJournalSession,
  getJournalPrompt, shouldPauseJournal,
} from '../app/guided-journal.js';

test('varies questions with the latest cue and does not repeat a local question family', () => {
  assert.notEqual(getJournalPrompt(['I laughed today.']), getJournalPrompt(['I felt exhausted.']));
  assert.match(getJournalPrompt(['I saw my sister.', 'At noon.']), /mattered/u);
  assert.match(getJournalPrompt(['My friend visited.', 'I felt worried about work.']), /more manageable/u);
  const j=createJournalSession();
  const questions=[j.start().question];
  for(let i=0;i<7;i++)questions.push(j.answer(i===2?'I felt worried.':'A small detail '+i).question);
  assert.equal(new Set(questions).size,8);
  assert.equal(j.view().answered,7);
  assert.equal(j.answer('I felt stressed about the rest of my day.').mode,'offer');
  assert.equal(j.view().phase,'answering');
});

test('draft is extractive, preserves negation, budgets deep notes and de-duplicates excerpts', () => {
  assert.equal(buildJournalDraft(['I did not sleep well.', '', 'I did not sleep well.', 'Another thought.']), 'Guided journal\n\n• I did not sleep well.\n• Another thought.');
  const long = 'I wrote down a simple fact about my day. ' + 'The rest can be left in the private drafts. '.repeat(12);
  const draft = buildJournalDraft([long]);
  assert.ok(draft.length < 250);
  assert.match(draft, /^Guided journal\n\n• I wrote down a simple fact about my day\./u);
  const lengthy=buildJournalDraft(Array.from({length:21},(_,i)=>'Thought '+i+': '+long));
  assert.ok(lengthy.length<=1350);
  assert.match(lengthy,/Thought 20/u);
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

test('user can finish anytime, can skip without writing, and is not forced to save after three', () => {
  const session=createJournalSession();
  assert.equal(session.answer('ignored').phase,'intro');
  const start=session.start();
  assert.equal(session.answer('',true).phase,'answering');
  assert.notEqual(session.skip().question,start.question);
  assert.equal(session.view().answered,0);
  for(const text of ['A long day.','Other details','One good moment.','One more thought.'])assert.equal(session.answer(text).draft,'');
  assert.match(session.answer('',true).draft,/One more thought/u);
  const early=createJournalSession();early.start();
  assert.match(early.answer('Worth remembering.',true).draft,/Worth remembering/u);
  assert.equal(early.clear('cancelled').draft,'');
});

test('later perspective can appear once; invalid or duplicate output falls back to private writing',()=>{
  const endLocal=()=>{const j=createJournalSession();j.start();for(let i=0;i<8;i++)j.answer('A remembered detail '+i);return j;};
  const j=endLocal(),question='What surprised you about the way you noticed ordinary things today?';
  assert.equal(j.view().mode,'offer');
  assert.equal(j.useAi(question).mode,'ai');
  assert.equal(j.answer('An answer to that.').mode,'free');
  assert.equal(j.useAi(question).mode,'free');
  const invalid=endLocal();
  assert.equal(invalid.useAi(invalid.view().turns[0].question).mode,'free');
  assert.match(invalid.answer('Still more to say.',true).draft,/Still more to say/u);
});

test('urgent language pauses the session, clears earlier answers, and never produces a summary', () => {
  assert.equal(shouldPauseJournal('I am not safe right now.'), true);
  assert.equal(shouldPauseJournal('I felt unsafe on a video game map.'), false);
  const session = createJournalSession();
  session.start();
  session.answer('Personal synthetic note.');
  const paused=session.answer('I plan to die.');
  assert.deepEqual([paused.phase,paused.answered,paused.question,paused.draft,paused.turns],['paused',0,null,'',[]]);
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
  assert.ok(node(el => el.className==='guided-journal-written'&&el.textContent==='I laughed with a friend.'));
  type('Someone remembered my birthday.');
  submit();
  type('I want to remember the cake.');
  submit();
  assert.equal(writes.length, 0);
  click('Finish and save');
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
  second.click('Start writing'); second.type('I am not safe'); second.click('Finish and save');
  assert.equal(writes, 0);
  assert.equal(second.node(el => el.textContent === 'Let’s pause here').tagName, 'h2');
  assert.equal(second.node(el => el.textContent.includes('I am not safe')), undefined);
  second.click('Close');
  assert.equal(cancels, 2);
});

test('mounted save failure leaves a retryable draft without overwriting prior content', async () => {
  let writes = 0;
  const m = mount({ onSave: () => ++writes === 1 ? { saved: false, reason: 'note-full' } : true });
  m.click('Start writing'); m.type('Had a nice lunch.'); m.click('Finish and save');
  await Promise.resolve();
  assert.equal(m.node(el => el.textContent === 'Couldn’t save this summary').tagName, 'h2');
  assert.ok(m.node(el => el.textContent.includes('too long')));
  m.click('Try again');
  await Promise.resolve();
  assert.equal(writes, 2);
  assert.ok(m.node(el => el.textContent === 'Saved to Journal'));
});

test('AI is never called automatically and declining/failing keeps an unchanged local draft',async()=>{
 const requests=[];
 const ai={available:()=>true,topicFrom:()=> 'feelings',
  question:async preset=>{requests.push(preset);return null;}};
 const m=mount({ai,onSave:()=>true});m.click('Start writing');
 const field=m.node(el=>el.tagName==='textarea');
 m.click('Skip question');
 for(let i=0;i<7;i++){m.type('A private synthetic marker '+i);m.submit();}
 assert.deepEqual(requests,[]);
 assert.equal(m.node(el=>el.tagName==='textarea'),field);
 assert.ok(m.node(el=>el.textContent.includes('not your journal answers')));
 m.click('Ask for one AI question');await Promise.resolve();
 assert.deepEqual(requests,['feelings']);
 assert.ok(m.node(el=>el.textContent==='Add to draft'));
 assert.equal(m.node(el=>el.textContent==='Ask for one AI question'),undefined);
 m.type('Concluding thought');m.click('Finish and save');await Promise.resolve();
 assert.ok(m.node(el=>el.textContent==='Saved to Journal'));
 const offline=mount({ai:{...ai,available:()=>false}});offline.click('Start writing');
 for(let i=0;i<8;i++){offline.type('No online option '+i);offline.submit();}
 assert.equal(offline.node(el=>el.textContent==='Ask for one AI question'),undefined);
 assert.ok(offline.node(el=>el.textContent==='Add to draft'));
 assert.deepEqual(requests,['feelings']);
});

test('free writing continues past 32 entries and a genuinely new cue offers a distinct local lens',()=>{
 const j=createJournalSession();j.start();
 for(let i=0;i<8;i++)j.answer('A remembered detail '+i);
 j.continueLocal();
 for(let i=8;i<47;i++)assert.equal(j.answer('A remembered detail '+i).mode,'free');
 const next=j.answer('I felt exhausted, an altogether new thing to note.');
 assert.equal(next.answered,48);
 assert.match(next.freshQuestion,/gentler version/);
 assert.equal(next.draft,'');
 assert.equal(j.useFresh().mode,'fresh');
 assert.equal(j.answer('There was a better way to think about it.').mode,'free');
 assert.equal(j.answer('I felt exhausted again.').freshQuestion,null);
 for(let i=50;i<=60;i++)j.answer('A remembered detail '+i);
 const draft=j.answer('',true).draft;
 assert.ok(draft.length<=1350);
 assert.match(draft,/A remembered detail 0/u);
 assert.match(draft,/A remembered detail 60/u);
});
