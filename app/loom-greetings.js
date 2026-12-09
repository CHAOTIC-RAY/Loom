import {dateKey, delta, normalizeMemory, validDate} from './model.js';

const MOOD = Object.freeze({Happy:'bright', Steady:'steady', Tender:'gentle', 'Low energy':'quiet'});
const TIME = Object.freeze({
  morning:['Good morning','Morning','A fresh morning','Here’s to a new morning','A little hello for your morning','Morning, one thing at a time'],
  afternoon:['Good afternoon','Afternoon hello','A pause in the afternoon','Hello from the middle of the day','A little room in your afternoon','An afternoon check-in'],
  evening:['Good evening','Evening hello','A quiet hello for your evening','A moment before the day wraps up','A soft landing for this evening','Here’s a pause for the end of the day'],
  night:['Hello in the quiet hours','Still up','A quiet-hours hello','A small pause in the dark','Here for a night-time check-in','A little hello at this hour'],
});
const FEELING = Object.freeze({
  bright:['A bright moment worth keeping','Here’s to what went right','Room for a little joy','A good moment is worth a second look','Let’s make room for what felt good','A little more of what made you smile'],
  steady:['Here’s to taking the day as it comes','An easy pace sounds good','One clear moment at a time','A moment to keep things simple','One thing at a time feels right','There’s room to take your time'],
  gentle:['A softer hello','No need to find all the words','A little room for how today feels','We can take this gently','Easy does it for this moment','There’s space to go slow'],
  quiet:['A quiet hello','Small is enough','No rush to do it all','A low-key moment for you','We can leave the big things for later','A small check-in is plenty'],
  general:['A moment for yourself','A fresh page whenever you’re ready','Let’s see what’s worth keeping','Here’s a little room to pause','One breath between things','Hello, and no rush'],
});
const OBSERVED = Object.freeze({
  'period-recorded':['Let’s make room for comfort','A small check-in is plenty','Take the moment at your own pace','There’s no need to push this moment','A little attention to what feels comfortable','Here’s room to take it gently'],
  'cycle-logged':['A moment to notice what changed','Today is yours to describe','A new page for whatever you notice','Let’s begin with what’s here today','No need for today to match yesterday','A moment for today as it is'],
  'none':['A tiny pause for whatever today brings','Start wherever you are','Here’s a quiet place to begin','A little room for today as it is','A fresh look at this moment','A space to take things one at a time'],
});
const VOICE = ['Glad you made a little time for yourself','Here’s a little hello from Loom','One small thing is enough for now','A good time to stop and notice','You can start with a sentence','Your moment, your pace','A small hello before whatever comes next','A moment that’s just yours'];
const UNSAFE_GREETING = /[\d@<>/\\\[\]{}#\u0000-\u001f\u007f-\u009f\u202a-\u202e]|(?:https?|www\.)|\b(?:diagnos\w*|medicin\w*|medicat\w*|therap\w*|emergen\w*|suicid\w*|pregnan\w*|period|ovulat\w*|fertil\w*|bleed\w*|hormon\w*|cycle|pcos|pmos|depress\w*|disorder|anxiet\w*|treat\w*|pain|safe space|you(?:'|’)re safe)\b/iu;
function clock(now) {
  const hours = now.getHours();
  return hours < 5 || hours >= 22 ? 'night' : hours < 12 ? 'morning' : hours < 18 ? 'afternoon' : 'evening';
}

function observedCycle(data, day) {
  if (data?.settings?.mode !== 'cycle' || !Array.isArray(data.periods)) return { phase: null, cycleLabel: null };
  const rows = data.periods.filter(record => record?.kind === 'period' && validDate(record.start) && validDate(record.end)
    && record.start <= record.end && record.end <= day).sort((a,b) => b.start.localeCompare(a.start));
  const latest = rows[0];
  if (!latest) return { phase: null, cycleLabel: null };
  const since = delta(day, latest.start) + 1;
  if (!Number.isInteger(since) || since < 1 || since > 45) return { phase: null, cycleLabel: null };
  if (latest.end === day) return { phase:'period-recorded', cycleLabel:'Recorded period' };
  return { phase:'cycle-logged', cycleLabel:'Cycle day ' + since + ' · from your log' };
}

export function greetingContext(data, now = new Date()) {
  const day = dateKey(now);
  const privateMode = Boolean(data?.settings?.discreet || data?.settings?.demo);
  const name = privateMode ? '' : normalizeMemory(data?.settings?.memory).name
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu, '').trim();
  const recordedMood = privateMode ? null : data?.entries?.[day]?.mood;
  const mood = Object.hasOwn(MOOD, recordedMood) ? MOOD[recordedMood] : null;
  const cycle = privateMode ? { phase:null, cycleLabel:null } : observedCycle(data, day);
  return { day, period:clock(now), privateMode, name, mood, ...cycle };
}

function lineWithName(line, name) {
  const punctuation = /[.!?…]$/u.exec(line)?.[0];
  const body = punctuation ? line.slice(0,-1) : line;
  const tail = punctuation || '.';
  return body + (name ? ', ' + name : '') + (name.endsWith(tail) ? '' : tail);
}

function dateSequence(day) {
  return Math.floor(Date.parse(day + 'T00:00:00Z') / 86400000) || 0;
}

export function dailyGreetingOptions(context) {
  const n = dateSequence(context.day);
  const groups = [
    TIME[context.period] || TIME.morning, FEELING[context.mood] || FEELING.general, OBSERVED[context.phase] || OBSERVED.none, VOICE,
  ];
  const selected = new Set();
  return groups.map((pool, index) => {
    const offset = (n + index * 3) % pool.length;
    let wording;
    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[(offset + i) % pool.length];
      if (!selected.has(candidate)) { wording = candidate; break; }
    }
    wording ||= VOICE[index];
    selected.add(wording);
    return lineWithName(wording, context.name);
  });
}

function normalizeGenerated(raw) {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const lines = [];
  for (const item of raw) {
    if (typeof item !== 'string' || item.length > 110 || UNSAFE_GREETING.test(item)) return null;
    const line = item.normalize('NFKC').trim().replace(/\s+/gu, ' ');
    if (line.length < 5 || UNSAFE_GREETING.test(line) || !/\p{L}/u.test(line)
      || /,\s*[\p{Lu}][\p{L}\p{M}'’-]*[.!?]?$/u.test(line)) return null;
    lines.push(line);
  }
  if (new Set(lines.map(line => line.toLocaleLowerCase().replace(/[.!?…]+$/u,''))).size !== 4) return null;
  return lines;
}


/** Generated decks are optional input, never requested by this module. */
export function renderGeneratedGreetings(generated, context) {
  if (!generated || context.privateMode || (generated.day !== undefined && generated.day !== context.day)) return null;
  if (Array.isArray(generated.greetings)) {
    if (generated.period !== context.period) return null;
    return normalizeGenerated(generated.greetings)?.map(line => lineWithName(line, context.name)) || null;
  }
  const generatedByPeriod = generated.greetings;
  const periods = ['night','morning','afternoon','evening'];
  if (!generatedByPeriod || typeof generatedByPeriod !== 'object'
    || Object.keys(generatedByPeriod).length !== periods.length
    || !periods.every(period => Object.hasOwn(generatedByPeriod, period))) return null;
  const validated = normalizeGenerated(periods.map(period => generatedByPeriod[period]));
  const phrase = validated?.[periods.indexOf(context.period)];
  if (!phrase) return null;
  const selected = lineWithName(phrase, context.name);
  const baseline = dailyGreetingOptions(context);
  // Keep the live name and any mood/log-based language in the on-device deck.
  return [selected,...baseline.slice(1),baseline[0]]
    .filter((value,index,all)=>all.findIndex(other=>other.toLocaleLowerCase()===value.toLocaleLowerCase())===index).slice(0,4);
}
