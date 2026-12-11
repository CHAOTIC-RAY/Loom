import {dateKey, periodOn, validDate} from './model.js';
import {estimatedOvulation, cycleMedicationForDates} from './ovulation-estimate.js';

// Educational copy: U.S. HHS Office on Women's Health,
// https://womenshealth.gov/pregnancy/menstrual-cycle
// Calendar limitations: American Society for Reproductive Medicine,
// https://www.asrm.org/practice-guidance/practice-committee-documents/optimizing-natural-fertility-a-committee-opinion-2021/
const phases = {
  menstruation: ['Menstruation', 'Menstruation is when the lining of the uterus sheds.'],
  follicular: ['Estimated follicular phase', 'Before ovulation, a follicle in the ovary matures.'],
  ovulation: ['Estimated ovulation', 'Ovulation is when an ovary releases an egg.'],
  luteal: ['Estimated luteal phase', 'The luteal phase follows ovulation and ends when the next period starts.']
};

const prompts = {
  owner: [
    'Take a moment to notice what feels different or familiar today.',
    'If something stood out today, jot down a few words for later.',
    'Pick one small thing that would make today feel easier.'
  ],
  partner: [
    'Ask: “Would company or a little quiet feel better today?”',
    'Offer to take one thing off their plate and let them choose what.',
    'Ask what would make their day a little easier instead of guessing.'
  ]
};

function card(side, day, phase = null) {
  const prompt = prompts[side];
  const index = validDate(day) ? Math.floor(Date.parse(day) / 86_400_000) : 0;
  const estimated = phase !== null && phase !== 'menstruation';
  return {
    heading: phase ? phases[phase][0] : side === 'partner' ? 'Check in, don’t assume' : 'A moment to check in',
    context: phase
      ? phases[phase][1]
      : side === 'partner' ? 'No cycle phase was shared for today.' : 'There isn’t a cycle phase to show today.',
    status: estimated
      ? 'Calendar estimate, not a confirmation or a guide for birth control.'
      : phase === 'menstruation' ? side === 'partner' ? 'Shared for today' : 'Logged for today' : null,
    actionLabel: side === 'partner' ? 'One way to help today' : 'One small thing to try',
    action: prompt[((index % prompt.length) + prompt.length) % prompt.length]
  };
}

/** The owner card is local, real and current, not tied to the selected calendar date. */
export function ownerDailyInsight(data, day = dateKey()) {
  if (data?.settings?.discreet) return null;
  if (!validDate(day) || !Array.isArray(data?.periods) || data?.settings?.mode === 'pill' ||
      cycleMedicationForDates(data, day, day, day)) {
    return card('owner', day);
  }
  const record = periodOn(data, day);
  if (record?.kind === 'period') return card('owner', day, 'menstruation');
  // Other bleeding is not labelled a period or evidence for another phase.
  if (record) return card('owner', day);
  // Use Loom's existing eligibility gates. Don't invent dates from mood, energy or symptoms,
  // and don't override paused forecasts or treat a manually marked date as confirmation.
  const forecast = estimatedOvulation(data, day);
  return card('owner', day, !forecast ? null : forecast.date === day ? 'ovulation'
    : forecast.date > day ? 'follicular' : 'luteal');
}

/** Inputs must be the already decrypted partner snapshot and validated shared calendar rows. */
export function partnerDailyInsight(snapshot, rows, day = dateKey()) {
  if (!validDate(day) || snapshot?.v !== 2 || snapshot.day !== day ||
      !Number.isInteger(snapshot.cycleDay) || snapshot.cycleDay < 1 || snapshot.cycleDay > 365) {
    return card('partner', day);
  }
  if (snapshot.stage === 'period-recorded') return card('partner', day, 'menstruation');
  if (snapshot.stage === 'cycle-day' && Array.isArray(rows) &&
      rows.some(row => Array.isArray(row) && row[0] === day && Array.isArray(row[1]) &&
        row[1].includes('ovulationEstimate') && !row[1].includes('period'))) {
    return card('partner', day, 'ovulation');
  }
  // A bare shared cycle day is not enough to infer a phase.
  // Never read partner energy, mood, journal, symptoms or intimacy markers for this card.
  return card('partner', day);
}

export function renderDailyInsight(insight, node, add) {
  if (!insight) return null;
  const section = node('section', null, 'loom-daily-insight');
  section.setAttribute('aria-label', 'Daily insight');
  return add(section,
    node('p', 'Daily insight', 'eyebrow'),
    node('h2', insight.heading),
    node('p', insight.context, 'loom-daily-insight-context'),
    insight.status && node('p', insight.status, 'loom-daily-insight-status'),
    add(node('div', null, 'loom-daily-insight-action'),
      node('h3', insight.actionLabel),
      node('p', insight.action)));
}
