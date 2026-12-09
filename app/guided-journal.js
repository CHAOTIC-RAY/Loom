const QUESTIONS = Object.freeze({
  first: 'What’s one moment or thought from today you’d like to remember?',
  fond: ['What made that moment stand out?', 'Is there one detail from that moment you’d like to keep?'],
  hard: ['Which part of that felt hardest to put into words?', 'What do you want to remember about how you got through it?'],
  tired: ['What took up the most of your energy today?', 'What would you like tomorrow-you to know about today?'],
  people: ['What stayed with you about that interaction?', 'What would you want to remember about how it felt?'],
  busy: ['What mattered most in the middle of it all?', 'What can you leave for another day?'],
  plain: ['What happened around that moment that feels worth noting?', 'Is there one thing you’d like to carry into tomorrow?'],
});
const NUDGE = [
  ['people', /\b(friend|partner|family|sister|brother|mum|mom|dad|colleague|conversation|argued|reunited)\b/u],
  ['tired', /\b(tired|exhausted|drained|sleepy|burnt out|worn out|barely slept)\b/u],
  ['hard', /\b(hard|sad|worried|upset|tense|scared|frustrated|overwhelmed|angry|stressful)\b/u],
  ['fond', /\b(happy|grateful|proud|excited|joyful|calm|laughed|loved|lovely|relieved|wonderful|fun)\b/u],
  ['busy', /\b(work|deadline|school|meeting|class|study|exam|busy|tasks)\b/u],
];
const URGENT = /\b(?:suicid(?:e|al)|(?:self harm|self injur\w*|overdos\w*)|(?:kill|kill(?:ing)|hurt|harm|cut) myself|(?:kill|hurt|harm) (?:someone|another person)|(?:end|take) my (?:own )?life|(?:want|wish|going|plan) to die|want to be dead|better off dead|(?:dont|do not) want to (?:live|be alive|wake up)|(?:cant|cannot) (?:keep myself safe|breathe)|(?:im|i am) not safe|chest pain|bleeding heavily|lost consciousness|immediate danger|(?:threaten\w*) to (?:kill|hurt) me)\b/u;
export const JOURNAL_QUESTIONS = 3;
export const JOURNAL_ANSWER_LIMIT = 500;
const EXCERPT_LIMIT = 212;

const clean = value => typeof value === 'string' ? value.trim() : '';
const lookup = value => clean(value).normalize('NFKC').toLowerCase()
  .replace(/['’\u200b-\u200f\u2060]/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// A local precaution, not a reliable crisis detector or assessment.
export function shouldPauseJournal(value) {
  return URGENT.test(lookup(value));
}

function cue(value) {
  const text = lookup(value);
  return NUDGE.find(([, regex]) => regex.test(text))?.[0];
}

export function getJournalPrompt(answers = []) {
  if (!answers.length) return QUESTIONS.first;
  if (answers.length >= JOURNAL_QUESTIONS || answers.some(shouldPauseJournal)) return null;
  const lastCue = answers.map(cue).reverse().find(Boolean) || 'plain';
  return QUESTIONS[lastCue][answers.length - 1];
}

function excerpt(value) {
  const compact = clean(value).replace(/\s+/gu, ' ');
  if (compact.length <= EXCERPT_LIMIT) return compact;
  const parts = compact.split(/(?<=[.!?…])\s+(?=\S)/u);
  if (parts.length > 1 && parts[0].length <= EXCERPT_LIMIT && parts[0].length >= 45) {
    return [parts[0], parts[1]].join(' ').length <= EXCERPT_LIMIT
      ? [parts[0], parts[1]].join(' ') + (parts.length > 2 ? ' …' : '')
      : parts[0] + ' …';
  }
  const sliced = Array.from(compact).slice(0, EXCERPT_LIMIT).join('');
  const lastSpace = sliced.lastIndexOf(' ');
  const clipped = lastSpace >= EXCERPT_LIMIT * 0.65 ? sliced.slice(0, lastSpace) : sliced;
  return clipped.trimEnd() + '…';
}

export function buildJournalDraft(answers = []) {
  if (!Array.isArray(answers) || answers.some(shouldPauseJournal)) return '';
  const lines = [...new Set(answers.slice(0, JOURNAL_QUESTIONS).map(excerpt).filter(Boolean))];
  return lines.length ? 'Guided journal\n\n' + lines.map(line => '• ' + line).join('\n') : '';
}

export function appendGuidedJournalNote(existing, draft, maxLength = 1800) {
  const prior = typeof existing === 'string' ? existing : '';
  const next = clean(draft);
  if (!next) return prior;
  if (prior.trim() === next || prior.trimEnd().endsWith('\n\n' + next)) return prior;
  // Preserve the prior note literally; never truncate it or replace it.
  const combined = prior.trim() ? prior + '\n\n' + next : next;
  return combined.length <= maxLength ? combined : null;
}

export function createJournalSession() {
  let answers = [];
  let phase = 'intro';
  let draft = '';
  const view = () => ({
    phase, answered: answers.length,
    question: phase === 'answering' ? getJournalPrompt(answers) : null,
    draft: phase === 'ready' ? draft : '',
  });
  function clear(next) { answers = []; draft = ''; phase = next; return view(); }
  function answer(value, finish = false) {
    if (phase !== 'answering') return view();
    const text = clean(value);
    if (shouldPauseJournal(text)) return clear('paused');
    if (text.length > JOURNAL_ANSWER_LIMIT || (!text && !finish)) return view();
    if (text) answers.push(text);
    if (answers.length && (finish || answers.length >= JOURNAL_QUESTIONS)) {
      draft = buildJournalDraft(answers);
      phase = draft ? 'ready' : 'paused';
    }
    return view();
  }
  return {
    view,
    start() { if (phase === 'intro') phase = 'answering'; return view(); },
    answer,
    clear,
  };
}

let id = 0;
function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}
function control(label, handler, primary = false) {
  const button = make('button', primary ? 'guided-journal-primary' : 'guided-journal-link', label);
  button.type = 'button';
  button.addEventListener('click', handler);
  return button;
}

// The caller owns private storage; keep answers inside this controller only.
// onSave receives only the completed draft, and must merge it into the current day.
export function createGuidedJournal({ existingNote = '', onSave, onCancel, onEdit, cancelLabel = 'Cancel' } = {}) {
  const session = createJournalSession();
  const uid = 'guided-journal-' + (++id);
  const mode = clean(existingNote) ? 'append' : 'new';
  let saved = '';
  let saving = false;
  let saveIssue = '';
  let disposed = false;
  let section = null;

  function destroy() {
    disposed = true;
    session.clear('cancelled');
    saved = '';
    section?.remove();
    section = null;
  }
  function close() {
    if (saving || disposed) return;
    destroy();
    onCancel?.();
  }
  function edit() {
    if (disposed) return;
    destroy();
    (onEdit || onCancel)?.();
  }

  function shell(title, eyebrow) {
    const tag = make('p', 'guided-journal-eyebrow', eyebrow);
    const heading = make('h2', 'guided-journal-title', title);
    heading.id = uid + '-title';
    heading.tabIndex = -1;
    section.replaceChildren(tag, heading);
    return heading;
  }
  function focus(target) {
    if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
  }
  function row(...controls) {
    const el = make('div', 'guided-journal-actions');
    el.append(...controls);
    section.append(el);
    return el;
  }

  async function persist() {
    const status = session.view();
    if (disposed || saving || saved || status.phase !== 'ready' || !status.draft) return;
    const note = status.draft;
    saving = true;
    saveIssue = '';
    draw();
    try {
      const result = typeof onSave === 'function' ? await onSave({ note, mode }) : false;
      if (disposed) return;
      if (result === false || result?.saved === false) saveIssue = result?.reason || 'save-failed';
      else {
        saved = note;
        session.clear('saved');
      }
    } catch {
      if (!disposed) saveIssue = 'save-failed';
    } finally {
      saving = false;
      if (!disposed) draw();
    }
  }

  function draw() {
    if (!section || disposed) return;
    const view = session.view();
    section.dataset.phase = view.phase;
    section.setAttribute('aria-busy', String(saving));
    if (saved) {
      const heading = shell('Saved to Journal', 'WRITE WITH LOOM');
      const hint = make('p', 'guided-journal-hint', 'Here’s the summary saved on this device. You can edit it anytime.');
      const summary = make('p', 'guided-journal-summary', saved);
      section.append(hint, summary);
      row(control('Edit in Journal', edit, true), control('Done', close));
      focus(heading);
      return;
    }
    if (view.phase === 'intro') {
      const heading = shell('Write with Loom', 'PRIVATE GUIDED WRITING');
      const description = 'Answer up to three short questions. Your replies guide the next question, and Loom saves a short summary automatically when you finish. You can edit it later.';
      const privacy = 'This runs on this device, not through cloud AI. Your replies aren’t added to chat history. If you cancel before finishing, nothing is saved.';
      section.append(make('p', 'guided-journal-hint', description), make('p', 'guided-journal-hint', privacy));
      if (mode === 'append') section.append(make('p', 'guided-journal-hint', 'Your new summary will be added after today’s existing note.'));
      row(control('Start writing', () => { session.start(); draw(); }, true), control(cancelLabel, close));
      focus(heading);
      return;
    }
    if (view.phase === 'paused') {
      const heading = shell('Let’s pause here', 'NOT SAVED');
      const caution = make('p', 'guided-journal-hint', 'This guided session wasn’t saved. If you or someone else may be in immediate danger, contact local emergency services or seek urgent in-person help now.');
      caution.setAttribute('role', 'alert');
      section.append(caution);
      row(control('Close', close, true));
      focus(heading);
      return;
    }
    if (view.phase === 'ready') {
      const heading = shell(saving ? 'Saving to Journal…' : 'Couldn’t save this summary', 'WRITE WITH LOOM');
      if (!saving) {
        const hint = make('p', 'guided-journal-hint', saveIssue === 'note-full'
          ? 'Today’s note is too long to add this summary without cutting text. Your existing note was not changed.'
          : 'Your existing note was not changed. Try again, or cancel to discard this guided draft.');
        hint.setAttribute('role', 'alert');
        section.append(hint);
        row(control('Try again', persist, true), control('Cancel', close));
      } else {
        section.append(make('p', 'guided-journal-hint', 'Adding your summary on this device.'));
      }
      focus(heading);
      return;
    }
    shell(view.question || 'What else would you like to remember?', 'QUESTION ' + (view.answered + 1) + ' OF ' + JOURNAL_QUESTIONS);
    const form = make('form', 'guided-journal-form');
    const field = make('textarea', 'guided-journal-field');
    field.id = uid + '-reply';
    field.setAttribute('aria-labelledby', uid + '-title');
    field.setAttribute('autocomplete', 'off');
    field.setAttribute('autocorrect', 'off');
    field.spellcheck = false;
    field.maxLength = JOURNAL_ANSWER_LIMIT;
    field.rows = 4;
    field.placeholder = 'A few words is enough.';
    const label = view.answered === JOURNAL_QUESTIONS - 1 ? 'Finish and save' : 'Continue';
    const next = make('button', 'guided-journal-primary', label);
    next.type = 'submit';
    next.disabled = true;
    function move(finish) {
      const entered = field.value;
      if (!finish && !clean(entered)) return;
      const updated = session.answer(entered, finish);
      // Replace the old input, without retaining the reply in the DOM/chat.
      field.value = '';
      if (updated.phase === 'ready') { void persist(); return; }
      draw();
    }
    const early = control('Finish early', () => move(true));
    early.disabled = view.answered === 0;
    const actions = make('div', 'guided-journal-actions');
    actions.append(next, early, control('Cancel', close));
    form.append(field, actions);
    field.addEventListener('input', () => {
      const typed = !!clean(field.value);
      next.disabled = !typed;
      early.disabled = !typed && !view.answered;
    });
    form.addEventListener('submit', event => { event.preventDefault(); move(false); });
    section.append(form);
    focus(field);
  }

  return {
    mount(container) {
      if (disposed || section) return this;
      section = make('section', 'guided-journal');
      section.setAttribute('aria-labelledby', uid + '-title');
      container.append(section);
      draw();
      return this;
    },
    destroy,
  };
}
