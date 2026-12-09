
const checked = '2026-12-09';
const disclosure = 'Research summary; not clinically reviewed by Loom';

function record({ id, title, short, keywords, keyPoints, sections, sources }) {
  const [primary] = sources;
  return {
    guide: {
      id, topic: 'Research', kind: 'research', title, short, keywords,
      headings: keyPoints.map(([heading]) => heading),
      body: keyPoints.map(([, paragraph]) => paragraph),
      publisher: primary.label,
      source: primary.url,
      sourceChecked: checked,
      status: disclosure,
    },
    depth: { sections, sources },
  };
}

const records = [
  record({
    id: 'research-pcos-pmos', title: 'PCOS and PMOS: What the evidence explains',
    short: 'Why the name changed, what clinicians look at, and what a cycle log cannot tell you.',
    keywords: ['PCOS', 'PMOS', 'polycystic ovary syndrome', 'polyendocrine metabolic ovarian syndrome', 'irregular periods', 'androgens', 'ultrasound', 'AMH', 'insulin resistance', 'teen cycles'],
    keyPoints: [
      ['Two names, one condition', 'The term polycystic ovary syndrome (PCOS) still appears in older research. The 2026 international naming consensus adopted polyendocrine metabolic ovarian syndrome (PMOS) to reflect that the condition can involve hormones and metabolism, not just the ovaries. Monash publishes the international guideline under the updated name.'],
      ['An irregular cycle is one piece of information', 'The international guideline looks at patterns of ovulation, signs or measurements of androgens, and, in some adult assessments, ovarian findings. Other possible explanations also matter. Neither an irregular period nor an ultrasound finding on its own establishes PMOS.'],
      ['Care can be about more than periods', 'The Monash guideline also covers metabolic health and emotional wellbeing. Period dates can make a conversation more concrete, but they cannot show hormone levels, blood sugar, or which kind of care is appropriate.'],
    ],
    sections: [
      { title: 'Why a scan is not the whole story', paragraphs: [
        'In the international guideline, an ultrasound is not needed in every adult assessment. For example, when irregular cycles and evidence of higher androgens are both established by a clinician, a scan is not required for that purpose. An ultrasound image and a blood test for anti-Müllerian hormone (AMH) are not stand-alone ways to diagnose yourself.',
        'Teenage cycles and ovarian findings can look different during puberty. The guideline therefore treats adolescent assessment differently and does not use ultrasound or AMH for adolescent diagnosis. This is one reason not to apply an adult internet checklist to a teenager.',
      ] },
      { title: 'What the name study can and cannot show', paragraphs: [
        'Teede and colleagues’ 2026 study describes how different groups contributed to the name change and how a consensus was reached. It establishes the rationale for the terminology, not whether a particular person has the condition or whether a treatment works. The separate guideline evaluates diagnosis and management evidence, and the strength of that evidence varies by question.',
      ] },
      { title: 'A note you can bring to an appointment', paragraphs: [
        'If this comes up in your care, a record of when bleeding began, how the pattern changed, and any medicines or contraception you use can be starting information. Write down the questions you want answered, rather than trying to match the record to a diagnosis.',
      ], bullets: ['“Is there anything else that might explain this pattern?”', '“Which parts of the assessment are relevant for my age and situation?”'] },
    ],
    sources: [
      { label: 'Monash international PCOS/PMOS guideline', url: 'https://www.monash.edu/medicine/mchri/pcos/guideline' },
      { label: 'Teede et al. (2023): evidence-based guideline recommendations', url: 'https://academic.oup.com/jcem/article/108/10/2447/7242360' },
      { label: 'Teede et al. (2026): global consensus on the PMOS name', url: 'https://pubmed.ncbi.nlm.nih.gov/42119588/' },
    ],
  }),
  record({
    id: 'research-endometriosis', title: 'Endometriosis and pelvic pain: Beyond the scan',
    short: 'What symptom history and imaging each contribute, and why everyday impact matters.',
    keywords: ['endometriosis', 'pelvic pain', 'period pain', 'pain during sex', 'painful bowel movements', 'ultrasound', 'normal scan', 'laparoscopy', 'quality of life'],
    keyPoints: [
      ['The pattern matters, but it is not diagnostic', 'NICE identifies patterns that can raise suspicion, including pelvic pain, period pain that disrupts daily activities, deep pain during or after sex, and some cyclical bowel or urinary symptoms. These experiences can have other causes; a journal can describe them without deciding what they mean.'],
      ['A normal scan does not necessarily rule it out', 'NICE and the European Society of Human Reproduction and Embryology (ESHRE) distinguish between what imaging can detect and what it can miss. A scan may help identify certain forms of endometriosis. Some disease, especially superficial disease, can remain undetected. A clinician can interpret that result alongside symptoms and examination.'],
      ['Record what gets interrupted', 'The value of a record is not just how strong pain felt. Timing, changes over time and impact on activities are also useful details. An example is “I stopped a shift early because sitting hurt,” rather than only “pain: seven.”'],
    ],
    sections: [
      { title: 'Why people with similar symptoms can get different next steps', paragraphs: [
        'The NICE guideline treats symptoms, imaging and referral as parts of one assessment, not a single pass-or-fail test. A normal result can leave an open question. ESHRE also notes the limits of imaging, especially for disease on the surface of the pelvic lining. An individual plan depends on the symptoms, what has already been investigated, and the person’s priorities.',
        'Loom notes do not distinguish endometriosis from other causes of pelvic pain. They also cannot interpret an imaging report. A plain-language note about what the report said and what questions remain often makes a better starting point than a guess about what the result proves.',
      ] },
      { title: 'What a 10-country study found about daily life', paragraphs: [
        'Nnoaham and colleagues studied 1,418 people scheduled for laparoscopy across ten countries and found that endometriosis was associated with poorer quality of life and reduced work productivity in that sample. The participants were already receiving hospital care, and the study measured people at one point in time. Its results are not an estimate of what everyone with pelvic pain experiences or a prediction of what one person will lose or need.',
      ] },
      { title: 'Make a symptom timeline', paragraphs: [
        'Record when pain appeared, whether there was bleeding at the time, and which ordinary activity it disrupted. Note symptoms on days without a period, too. If you keep sensitive notes about sex or bowel symptoms, you choose what to share and what to leave private.',
      ] },
    ],
    sources: [
      { label: 'NICE NG73 endometriosis guideline', url: 'https://www.nice.org.uk/guidance/ng73/chapter/recommendations' },
      { label: 'ESHRE (2022): endometriosis guideline', url: 'https://www.eshre.eu/guideline/endometriosis' },
      { label: 'Nnoaham et al. (2011): multicentre quality-of-life study', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3679489/' },
    ],
  }),
  record({
    id: 'research-cycle-mood', title: 'Cycle and mood: Look for timing, not a label',
    short: 'What prospective symptom diaries and a hormone study can tell us about mood changes.',
    keywords: ['mood', 'PMS', 'PMDD', 'premenstrual dysphoric disorder', 'premenstrual syndrome', 'irritable', 'sad', 'mood diary', 'hormone sensitivity'],
    keyPoints: [
      ['Notice what happens between periods, too', 'ACOG’s guideline on premenstrual disorders treats recurring timing as important. Distress in the days before bleeding is not the same pattern as symptoms present across the month that happen to be worse before a period. Those experiences can both deserve attention, but they are not interchangeable.'],
      ['A single difficult day does not establish a disorder', 'Notes entered around the time symptoms happen can give a clearer timeline than trying to remember an entire month later. A Loom entry represents what you noticed on one day. It is not a screening decision, a PMDD diagnosis, or a measure of hormones.'],
      ['Hormone sensitivity is not the same as a measured imbalance', 'In a 2025 research study by Wei and colleagues, mood responses differed between participants with established PMDD and healthy comparison participants during controlled changes in ovarian hormone exposure. The study does not let an app work backwards from a mood entry to an individual hormone level.'],
    ],
    sections: [
      { title: 'What more than one cycle adds', paragraphs: [
        'Prospective records describe a day as it happens. Work on the Carolina Premenstrual Assessment Scoring System by Eisenlohr-Moul and colleagues uses daily ratings to distinguish when symptoms appear and when they ease. Its results support looking at the pattern across time, not labelling an isolated feeling.',
        'The scoring system was studied in people being assessed for premenstrual symptoms. Loom does not reproduce it or use it to score entries. A simple private timeline can still help you remember examples to discuss with a qualified clinician if you choose.',
      ] },
      { title: 'What the hormone experiment did and did not show', paragraphs: [
        'The Wei study compared symptoms across controlled hormone conditions in 34 participants with PMDD and 76 healthy comparison participants. It was designed to investigate responses in defined groups, not to identify PMDD in a general population or establish the cause of everyone’s mood changes.',
        'Changes in sleep, workload, illness or relationships can coincide with cycle timing. Your own notes can preserve that context; they cannot separate which factor caused a particular day to feel different.',
      ] },
      { title: 'A simple way to write it down', paragraphs: [
        'If you decide to keep a record, use the same few details on difficult and ordinary days: how you felt, how it affected your day, and whether there was bleeding. A missing entry means nothing was recorded, not that you had no symptoms.',
      ] },
    ],
    sources: [
      { label: 'ACOG (2023), Clinical Practice Guideline No. 7', url: 'https://pubmed.ncbi.nlm.nih.gov/37973069/' },
      { label: 'Eisenlohr-Moul et al. (2017): prospective assessment research', url: 'https://psychiatryonline.org/doi/10.1176/appi.ajp.2016.15121510' },
      { label: 'Wei et al. (2025): ovarian hormone experiment in PMDD', url: 'https://pubmed.ncbi.nlm.nih.gov/41030005/' },
    ],
  }),
  record({
    id: 'research-cycle-variation', title: 'Why cycle length and ovulation timing vary',
    short: 'What two very different studies found, and why past period dates are not a fertility forecast.',
    keywords: ['cycle length', 'cycle day', 'day 14', '28-day cycle', 'ovulation', 'fertile window', 'basal body temperature', 'calendar prediction', 'fertility'],
    keyPoints: [
      ['An average is not a schedule', 'A cycle is counted from the first day of one period to the first day of the next. Across the large app-based study by Bull and colleagues, cycle length and estimated timing varied. The popular 28-day example is a teaching aid, not the calendar your body has to follow.'],
      ['A recorded period date and an ovulation estimate are different', 'Wilcox and colleagues estimated ovulation from daily urine samples, not from a calendar. They observed that timing could vary even among participants who described their cycles as regular. A date logged in Loom does not recreate those measurements or confirm that ovulation occurred.'],
      ['Do not use Loom dates to avoid pregnancy', 'A calendar can describe past intervals but cannot tell you which dates are safe for sex without contraception. The underlying studies did not test Loom and do not turn a period-tracking display into contraception.'],
    ],
    sections: [
      { title: 'What the prospective study measured', paragraphs: [
        'Wilcox, Dunson and Baird recruited 221 participants who were trying to become pregnant. They collected daily urine samples and used changing hormone metabolites to estimate when ovulation occurred. This gave researchers a different view from simply counting forward from the start of a period.',
        'The study was published in 2000 and used a selected North Carolina cohort. Its findings illustrate why timing is not fixed. They do not predict an individual cycle or describe everyone, including people using hormonal contraception.',
      ] },
      { title: 'What app data adds and where it falls short', paragraphs: [
        'The 2019 study by Bull and colleagues analyzed 612,613 cycles classified as ovulatory by the Natural Cycles system. The study used temperature and, where available, other measurements alongside period dates. It included selected users whose records met the study’s criteria, and several authors had connections to the app company.',
        'A large sample helps describe variation in that dataset. It does not remove selection bias, make the study representative of everyone with periods, or validate a different app that records different information.',
      ] },
      { title: 'Read your calendar as a record', paragraphs: [
        'Treat logged start dates as observations. If a period was not logged, the gap is not evidence that it did not happen. If you need individualized guidance about preventing or planning pregnancy, use advice specific to that decision rather than an estimate from a journal or calendar.',
      ] },
    ],
    sources: [
      { label: 'Wilcox et al. (2000), BMJ prospective ovulation-timing study', url: 'https://www.bmj.com/content/321/7271/1259' },
      { label: 'Bull et al. (2019): app cohort and study limitations', url: 'https://www.nature.com/articles/s41746-019-0152-7' },
      { label: 'MedlinePlus: how the menstrual cycle is counted', url: 'https://medlineplus.gov/menstruation.html' },
    ],
  }),
  record({
    id: 'research-heavy-bleeding', title: 'Heavy periods: What matters beyond a number',
    short: 'Why research and clinical guidance consider the effect of bleeding on everyday life.',
    keywords: ['heavy periods', 'heavy menstrual bleeding', 'heavy flow', 'bleeding', 'menorrhagia', 'period diary', 'quality of life', 'menstrual bleeding questionnaire'],
    keyPoints: [
      ['Impact is part of the assessment', 'NICE’s heavy menstrual bleeding guideline puts quality of life at the centre of care. A person’s description of interrupted sleep, changes to plans or difficulty getting through work is useful information. It is not necessary to estimate a volume at home to make those experiences worth discussing.'],
      ['A note can describe more than the amount of blood', 'An entry can capture when bleeding began, how long it lasted, unexpected leaks, and whether there was pain or bleeding between periods. NICE also asks clinicians to take account of other symptoms and changes, rather than relying on one number.'],
      ['A diary does not identify the cause', 'The Menstrual Bleeding Questionnaire study by Matteson and colleagues evaluated how to measure patients’ experiences. It did not establish that a score can identify the cause for one individual. Loom neither calculates that score nor diagnoses what caused a change.'],
    ],
    sections: [
      { title: 'What the questionnaire study contributes', paragraphs: [
        'Matteson and colleagues worked with patients and clinicians to develop a questionnaire for research and care. In validation work involving 182 participants, answers from the questionnaire agreed well with daily bleeding-related reports on the areas it was designed to measure. That supports listening to the experiences people record, not treating a journal as a medical test.',
        'The study involved adults at an outpatient women’s health service, and it tested a specific instrument. Its results do not establish a threshold for Loom entries, validate a consumer tracker, or show that everyone with a similar note has the same cause of bleeding.',
      ] },
      { title: 'What NICE guidance uses alongside the record', paragraphs: [
        'NICE places the bleeding history alongside associated symptoms and its effect on day-to-day life. Assessment can differ when there is pain, bleeding between periods or other concerns. A later conversation may clarify what needs evaluation; a bleeding diary should not be a requirement for your concerns to be taken seriously.',
      ] },
      { title: 'Describe what you actually observed', paragraphs: [
        'If you want to use a journal, make it easy to remember concrete details without turning the note into a measurement task. Use your own words or the rough categories you already understand.',
      ], bullets: ['Timing: when it started, how long it lasted, and whether there was bleeding between periods.', 'Daily impact: a leak, a night waking, or a change in plans you want to remember.', 'Context: whether this was different from your usual pattern.'] },
    ],
    sources: [
      { label: 'NICE NG88 heavy menstrual bleeding guideline', url: 'https://www.nice.org.uk/guidance/ng88/chapter/Recommendations' },
      { label: 'Matteson et al. (2015): Menstrual Bleeding Questionnaire validation', url: 'https://pubmed.ncbi.nlm.nih.gov/25615842/' },
    ],
  }),
];

export const researchGuides = Object.freeze(records.map(({ guide }) => Object.freeze(guide)));
const depths = new Map(records.map(({ guide, depth }) => [guide.id, depth]));
export const researchGuideDepth = id => depths.get(id);
