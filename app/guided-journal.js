// Open questions and brief reflections are design inspiration, not therapy.
const FIRST = 'What’s one moment or thought from today you’d like to remember?';
const FREE = 'You can keep writing here, or save whenever you’re ready.';
const PROMPTS=Object.freeze({
 context:{plain:'What was happening just before that?',people:'What happened between you that made the moment stand out?',busy:'What was happening when things started to pile up?'},
 impact:{plain:'How did that change the rest of your day?',hard:'What part of that stayed with you afterward?',fond:'How did that good moment change the rest of your day?',tired:'Where did you notice the effect of feeling tired most?'},
 meaning:{plain:'Why does that moment feel worth keeping?',people:'What mattered most to you about how that interaction went?',fond:'What does that moment say about what you value?',hard:'What felt at stake in that moment?'},
 need:{plain:'What would have made you feel more supported in that moment?',tired:'What did you need more of when your energy was low?',busy:'What would you have liked to have more room for?'},
 helped:{plain:'Was there even a small moment when things felt easier?',hard:'Was there one thing that made the difficult part more manageable?',tired:'When, if at all, did you get a bit of your energy back?'},
 support:{plain:'Who or what could make this feel easier to carry, if anything?',people:'What kind of support would feel right to ask for, if you want it?'},
 next:{plain:'Is there one thing you want to do differently, or keep doing?',fond:'Is there a small way you’d like to make room for more moments like that?',busy:'Is there one thing you’d like to do, leave, or try differently tomorrow?'},
});
const ORDER=Object.freeze({
 plain:['context','impact','meaning','need','helped','support','next'],
 people:['impact','meaning','need','support','context','helped','next'],
 tired:['impact','need','helped','context','meaning','support','next'],
 hard:['impact','helped','need','meaning','context','support','next'],
 fond:['meaning','impact','context','helped','need','support','next'],
 busy:['context','need','helped','impact','meaning','next','support'],
});
const NUDGE=[
 ['hard', /\b(hard|sad|worried|upset|tense|scared|frustrated|overwhelmed|angry|stressful|stressed)\b/u],
 ['tired', /\b(tired|exhausted|drained|sleepy|burnt out|worn out|barely slept)\b/u],
 ['fond', /\b(happy|grateful|proud|excited|joyful|calm|laughed|loved|lovely|relieved|wonderful|fun)\b/u],
 ['people', /\b(friend|partner|family|sister|brother|mum|mom|dad|colleague|conversation|argued|reunited)\b/u],
 ['busy', /\b(work|deadline|school|meeting|class|study|exam|busy|tasks)\b/u],
];
const REFLECT={
 hard:'That sounds like it was difficult.',tired:'That sounds like it took a lot out of you.',
 fond:'That sounds worth holding on to.',people:'That interaction seems to have stayed with you.',
 busy:'There was a lot going on.',plain:'',
};
const NEW_PERSPECTIVE=/\b(?:surpris\w*|notice(?:d)? differently|point of view|different perspective|from (?:a different|another) angle|look(?:ed)? at .* in a new way|tell (?:a friend|someone)|view it differently)\b/iu;
const URGENT = /\b(?:suicid(?:e|al)|(?:self harm|self injur\w*|overdos\w*)|(?:kill|kill(?:ing)|hurt|harm|cut) myself|(?:kill|hurt|harm) (?:someone|another person)|(?:end|take) my (?:own )?life|(?:want|wish|going|plan) to die|want to be dead|better off dead|(?:dont|do not) want to (?:live|be alive|wake up)|(?:dont want to be here anymore|not worth living)|(?:cant|cannot) (?:keep myself safe|breathe)|(?:im|i am) not safe|chest pain|bleeding heavily|lost consciousness|immediate danger|(?:threaten\w*) to (?:kill|hurt) me)\b/u;
export const JOURNAL_ANSWER_LIMIT = 500;
const EXCERPT_LIMIT=212,SUMMARY_LIMIT=1350,SUMMARY_HIGHLIGHTS=32;
const FRESH_LENS=Object.freeze({
 people:'What do you think the other person might have noticed that you didn’t?',
 fond:'If this new moment were a snapshot, what small detail would you see in it?',
 tired:'If you wrote a gentler version of that part of your day, what would it say?',
 busy:'What on that new list was yours to carry, and what wasn’t?',
 hard:'Is there a part of this new experience you’d rather set aside than try to make sense of right now?',
});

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
  const session=createJournalSession();session.start();
  for(const answer of answers)session.answer(answer);
  return session.view().question;
}

function excerpt(value,limit = EXCERPT_LIMIT) {
  const compact = clean(value).replace(/\s+/gu, ' ');
  if (compact.length <= limit) return compact;
  const sliced = compact.slice(0,Math.max(0,limit-1)).replace(/[\uD800-\uDBFF]$/u,'');
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace>=limit*.65?sliced.slice(0,lastSpace):sliced).trimEnd()+'…';
}

export function buildJournalDraft(answers = []) {
  if (!Array.isArray(answers) || answers.some(shouldPauseJournal)) return '';
  const distinct=[...new Set(answers.map(clean).filter(Boolean))];
  const keepFirst=6;
  const unique=distinct.length>SUMMARY_HIGHLIGHTS?[...distinct.slice(0,keepFirst),...distinct.slice(-(SUMMARY_HIGHLIGHTS-keepFirst))]:distinct;
  const allowance=Math.min(EXCERPT_LIMIT,Math.floor((SUMMARY_LIMIT-20)/Math.max(1,unique.length))-3);
  const lines=[...new Set(unique.map(line=>excerpt(line,allowance)))];
  return lines.length?'Guided journal\n\n'+lines.map(line=>'• '+line).join('\n'):'';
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
  let answers=[],turns=[],used=new Set(),phase='intro',draft='',question=null,reflection='',lastCue='plain',lastReflection='',mode='local';
  let aiConsidered=false,explored=new Set(),freshQuestion=null;
  const view=()=>({phase,answered:answers.length,question:phase==='answering'?question:null,reflection,mode,turns:turns.slice(-9),freshQuestion,
    draft:phase==='ready'?draft:''});
  function clear(next){
    answers=[];turns=[];used=new Set();draft='';phase=next;question=null;reflection='';lastCue='plain';lastReflection='';mode='local';aiConsidered=false;explored=new Set();freshQuestion=null;return view();
  }
  function advance(text=''){
    const newCue=cue(text);
    if(mode==='free'||mode==='ai'||mode==='fresh'){
      mode='free';question=FREE;reflection='';
      if(newCue&&!explored.has(newCue)){
        explored.add(newCue);freshQuestion=FRESH_LENS[newCue]||null;
      }
      return view();
    }
    if(mode==='offer')return continueLocal();
    if(newCue){lastCue=newCue;explored.add(newCue);}
    const lens=ORDER[lastCue].find(item=>!used.has(item));
    if(!lens){mode=aiConsidered?'free':'offer';question=FREE;reflection='';return view();}
    used.add(lens);question=PROMPTS[lens][lastCue]||PROMPTS[lens].plain;
    const line=newCue?REFLECT[newCue]:'';
    reflection=line&&line!==lastReflection?line:'';
    if(reflection)lastReflection=reflection;
    return view();
  }
  function answer(value,finish=false){
    if(phase!=='answering')return view();
    const text=clean(value);
    if(shouldPauseJournal(text))return clear('paused');
    if(text.length>JOURNAL_ANSWER_LIMIT||(!text&&!finish))return view();
    if(text){
      turns.push({question,reflection,answer:text,ai:mode==='ai'});answers.push(text);
    }
    if(finish&&answers.length){draft=buildJournalDraft(answers);phase=draft?'ready':'paused';return view();}
    if(text)return advance(text);
    return view();
  }
  function continueLocal(){aiConsidered=true;mode='free';question=FREE;reflection='';return view();}
  function useFresh(){if(mode==='free'&&freshQuestion){mode='fresh';question=freshQuestion;freshQuestion=null;}return view();}
  function useAi(prompt){
    if(phase!=='answering'||mode!=='offer'||aiConsidered)return view();
    aiConsidered=true;
    if(typeof prompt!=='string'||prompt.length>220||!NEW_PERSPECTIVE.test(prompt)||
       turns.some(t=>lookup(t.question)===lookup(prompt)))return continueLocal();
    mode='ai';question=prompt;reflection='';return view();
  }
  return {
    view,start(){if(phase==='intro'){phase='answering';question=FIRST;}return view();},
    answer,clear,skip(){if(phase!=='answering')return view();return mode==='offer'?continueLocal():advance();},
    continueLocal,useAi,useFresh,
    // Caller's policy may examine the last line locally, never forward it.
    journalContext(){return {last:answers.at(-1)||'',earlier:answers.slice(0,-1)};},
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
export function createGuidedJournal({ existingNote = '', onSave, onCancel, onEdit, cancelLabel = 'Cancel', ai = null, draftStore = null } = {}) {
  const session = createJournalSession();
  const uid = 'guided-journal-' + (++id);
  const mode = clean(existingNote) ? 'append' : 'new';
  let saved = '';
  let saving = false;
  let saveIssue = '';
  let disposed = false;
  let section = null, writer=null, aiAbort=null;
  let actions=[],restoredInput='',draftTimer=null,draftRevision=0,draftText='';
  function stamp(text){if(draftText===text)return;draftText=text;if(writer?.status)writer.status.textContent=text;}
  function flushDraft(input=writer?.field.value??restoredInput){
    clearTimeout(draftTimer);draftTimer=null;
    if(!draftStore||disposed||saved||session.view().phase==='paused')return;
    if(shouldPauseJournal(input)){removeDraft();return;}
    if(!actions.length&&!clean(input))return;
    const revision=++draftRevision;
    const snapshot={v:1,actions:actions.slice(),input:String(input).slice(0,JOURNAL_ANSWER_LIMIT)};
    void draftStore.write(snapshot)
      .then(()=>{if(revision===draftRevision)stamp('Draft saved on this device.');})
      .catch(()=>{if(revision===draftRevision)stamp('This device couldn’t save the draft. Keep this chat open or finish to save your journal.');});
  }
  function removeDraft(){
    clearTimeout(draftTimer);draftTimer=null;++draftRevision;stamp('');
    if(draftStore)void draftStore.remove().catch(()=>stamp('The device couldn’t remove the local draft.'));
  }
  function record(type,text=''){
    if(!draftStore)return;
    actions.push(text?{type,text}:{type});
  }
  function acceptedInput(){
    if(!writer||!draftStore)return;
    if(shouldPauseJournal(writer.field.value)){removeDraft();return;}
    clearTimeout(draftTimer);
    draftTimer=setTimeout(()=>flushDraft(),220);
  }
  function restoreDraft(found){
    if(found?.v!==1||!Array.isArray(found.actions)||typeof found.input!=='string'||shouldPauseJournal(found.input))return false;
    const types=new Set(['answer','skip','ai','free','fresh']);
    if(found.actions.some(x=>!x||!types.has(x.type)||(x.text!==undefined&&(typeof x.text!=='string'||x.text.length>JOURNAL_ANSWER_LIMIT||shouldPauseJournal(x.text)))))return false;
    if(!found.actions.length&&!found.input)return false;
    session.start();
    for(const {type,text} of found.actions){
      if(type==='answer')session.answer(text);
      if(type==='skip')session.skip();
      if(type==='ai')session.useAi(text);
      if(type==='free')session.continueLocal();
      if(type==='fresh')session.useFresh();
    }
    actions=found.actions;restoredInput=found.input.slice(0,JOURNAL_ANSWER_LIMIT);
    stamp('Private draft restored.');return true;
  }
  function stopAi(){aiAbort?.abort();aiAbort=null;}

  function destroy() {
    stopAi();flushDraft();disposed = true;
    session.clear('cancelled');
    saved = '';
    section?.remove();
    section = null;writer=null;
  }
  function close() {
    if (saving || disposed) return;
    destroy();
    onCancel?.();
  }
  function discard(){
    actions=[];restoredInput='';if(writer)writer.field.value='';
    session.clear('cancelled');removeDraft();close();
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
    section.replaceChildren(tag, heading);writer=null;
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
        removeDraft();session.clear('saved');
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
      const description = 'Go as deep as you like. Your replies guide the next question. Loom saves a short summary automatically when you finish, not a full transcript.';
      const privacy = draftStore?'Your draft saves on this device as you write. Finish adds a summary to your journal. You can discard the draft at any time.':'Your replies stay on this device and aren’t added to chat history. You can stop or discard what you write.';
      section.append(make('p', 'guided-journal-hint', description), make('p', 'guided-journal-hint', privacy));
      if(draftText)section.append(make('p','guided-journal-draft-status',draftText));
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
        row(control('Try again', persist, true), ...(draftStore?[control('Edit current journal note',edit)]:[]), control(draftStore?'Keep draft and close':'Cancel', close));
      } else {
        section.append(make('p', 'guided-journal-hint', 'Adding your summary on this device.'));
      }
      focus(heading);
      return;
    }
    showWriter(view);
  }

  function showWriter(view) {
    if(!writer){
      const heading=shell('Write with Loom','PRIVATE GUIDED WRITING');
      const transcript=make('div','guided-journal-thread');
      transcript.setAttribute('aria-label','Previous journal replies on this device');
      const reflection=make('p','guided-journal-reflection');
      const question=make('p','guided-journal-question');question.id=uid+'-question';question.setAttribute('aria-live','polite');
      const offer=make('div','guided-journal-offer');
      const form=make('form','guided-journal-form');
      const field=make('textarea','guided-journal-field');field.id=uid+'-reply';
      field.setAttribute('aria-labelledby',question.id);
      field.setAttribute('autocomplete','off');field.setAttribute('autocorrect','off');field.spellcheck=false;
      field.maxLength=JOURNAL_ANSWER_LIMIT;field.rows=3;field.placeholder='A few words is enough.';
      const next=make('button','guided-journal-primary','Continue');next.type='submit';
      const finish=control('Finish and save',()=>move(true));
      const skip=control('Skip question',()=>{
        stopAi();record('skip');session.skip();flushDraft();draw();focus(field);
      });
      const actions=make('div','guided-journal-actions');
      actions.append(next,finish,skip,control(draftStore?'Close':cancelLabel,close));
      if(draftStore)actions.append(control('Discard draft',discard));
      form.append(field,actions);
      const status=make('p','guided-journal-draft-status',draftText);status.setAttribute('role','status');
      section.append(transcript,reflection,question,offer,form,status);
      writer={heading,transcript,reflection,question,offer,field,next,finish,skip,status};
      field.value=restoredInput;restoredInput='';
      field.addEventListener('input',()=>{refreshButtons();acceptedInput();});
      form.addEventListener('submit',event=>{event.preventDefault();move(false);});
    }
    const {transcript,reflection,question,offer,field,skip}=writer;
    transcript.replaceChildren();
    for(const turn of view.turns.slice(-9)){
      const thread=make('div','guided-journal-exchange');
      if(turn.reflection)thread.append(make('p','guided-journal-reflection',turn.reflection));
      if(turn.question&&turn.question!==FREE)thread.append(make('p','guided-journal-prior-question',(turn.ai?'AI follow-up: ':'')+turn.question));
      thread.append(make('p','guided-journal-written',turn.answer));transcript.append(thread);
    }
    transcript.scrollTop=transcript.scrollHeight;
    reflection.textContent=view.reflection;reflection.hidden=!view.reflection;
    question.textContent=view.mode==='ai'?'AI follow-up: '+view.question:view.question;
    skip.hidden=view.mode==='free'||view.mode==='offer';
    offer.replaceChildren();
    if(view.mode==='offer'){
      const topic=ai?.available?.()?ai.topicFrom?.(session.journalContext()):null;
      if(!topic){record('free');session.continueLocal();flushDraft();draw();return;}
      if(aiAbort){offer.append(make('p','guided-journal-hint','Loom is thinking of one optional question.'));}
      else{
        offer.append(make('p','guided-journal-hint','Want one more question? OpenRouter receives a preset for a fictional everyday moment, not your journal answers, notes, or history. It may retain that fictional prompt.'));
        offer.append(control('Ask for one AI question',()=>{void askOne(topic);}));
      }
      offer.append(control('Keep writing privately',()=>{stopAi();record('free');session.continueLocal();flushDraft();draw();focus(field);}));
    }
    if(view.mode==='free'&&view.freshQuestion)offer.append(control('Try a fresh question',()=>{record('fresh');session.useFresh();flushDraft();draw();focus(field);}));
    if(view.mode==='free'&&view.answered&&globalThis.navigator?.clipboard?.writeText){
      offer.append(control('Copy full draft',async ()=>{
        const ctx=session.journalContext();
        if(shouldPauseJournal(field.value))return;
        const full=[...ctx.earlier,ctx.last,clean(field.value)].filter(Boolean).join('\n\n');
        try{await navigator.clipboard.writeText(full);stamp('Full draft copied to your clipboard.');}
        catch{stamp('Couldn’t copy from this device. Your draft is unchanged.');}
      }));
    }
    refreshButtons();
    if(!field.matches||!field.matches(':focus'))focus(field);
  }
  function refreshButtons(){
    if(!writer)return;
    const {field,next,finish}=writer,view=session.view(),typed=!!clean(field.value);
    next.textContent=view.mode==='free'?'Add to draft':'Continue';
    next.disabled=!typed;
    finish.disabled=!typed&&!view.answered;
  }
  function move(finish){
    if(!writer)return;
    const field=writer.field;
    const entered=field.value;
    if(!finish&&!clean(entered))return;
    stopAi();
    const before=session.view().answered,updated=session.answer(entered,finish);
    if(updated.phase==='paused'){actions=[];restoredInput='';field.value='';removeDraft();draw();return;}
    if(updated.answered>before){record('answer',clean(entered));field.value='';flushDraft('');}
    else if(updated.phase!=='answering')field.value='';
    if(updated.phase==='ready'){void persist();return;}
    draw();field.scrollIntoView?.({block:'nearest'});
  }
  async function askOne(topic){
    if(aiAbort||!ai?.available?.()||session.view().mode!=='offer')return;
    const request=new AbortController();aiAbort=request;draw();
    let reply=null;
    try{reply=await ai.question?.(topic,request.signal);}catch{}
    if(disposed||request.signal.aborted||aiAbort!==request)return;
    aiAbort=null;
    if(!ai.available?.()){record('free');session.continueLocal();flushDraft();draw();return;}
    const next=session.useAi(reply);record(next.mode==='ai'?'ai':'free',next.mode==='ai'?reply:'');flushDraft();draw();
  }

  function rememberDraftOpen(found){restoreDraft(found);draw();}
  return {
    mount(container) {
      if (disposed || section) return this;
      section = make('section', 'guided-journal');
      section.setAttribute('aria-labelledby', uid + '-title');
      container.append(section);
      if(!draftStore)draw();
      else{
        shell('Opening your private draft…','WRITE WITH LOOM');
        void draftStore.read().then(found=>{
          if(disposed)return;
          rememberDraftOpen(found);
        }).catch(()=>{
          if(disposed)return;
          stamp('This device couldn’t open its saved draft.');draw();
        });
      }
      return this;
    },
    destroy,
  };
}
