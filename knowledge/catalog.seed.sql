BEGIN;
CREATE TABLE IF NOT EXISTS knowledge_guides (
  id TEXT PRIMARY KEY NOT NULL,
  topic TEXT NOT NULL CHECK (topic IN ('cycles','mood','pill','pcos','libido','symptoms')),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 140),
  summary TEXT NOT NULL CHECK (length(summary) BETWEEN 1 AND 300),
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  source_url TEXT NOT NULL CHECK (length(source_url) BETWEEN 1 AND 300),
  source_title TEXT NOT NULL CHECK (length(source_title) BETWEEN 1 AND 180),
  verified_on TEXT NOT NULL CHECK (length(verified_on) = 10),
  status TEXT NOT NULL CHECK (status IN ('educational-unreviewed','reviewed','withdrawn')),
  revision INTEGER NOT NULL CHECK (revision >= 1),
  display_order INTEGER NOT NULL
) STRICT;
INSERT INTO knowledge_guides (id, topic, title, summary, body, source_url, source_title, verified_on, status, revision, display_order)
VALUES ('cycle-basics', 'cycles', 'How cycle days are counted', 'The first day of a period starts a new cycle.', 'Cycle length is counted from the day a period starts to the day before the next starts. Hormones help regulate this cycle. Logged dates describe the past; the dates alone cannot confirm ovulation.', 'https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/', 'NHS: Periods and fertility in the menstrual cycle', '2026-12-09', 'educational-unreviewed', 1, 1)
ON CONFLICT (id) DO UPDATE SET
  topic = excluded.topic, title = excluded.title, summary = excluded.summary, body = excluded.body,
  source_url = excluded.source_url, source_title = excluded.source_title, verified_on = excluded.verified_on,
  revision = excluded.revision, display_order = excluded.display_order
WHERE knowledge_guides.status = 'educational-unreviewed' AND excluded.revision > knowledge_guides.revision;
INSERT INTO knowledge_guides (id, topic, title, summary, body, source_url, source_title, verified_on, status, revision, display_order)
VALUES ('mood-and-cycle', 'mood', 'Mood changes before a period', 'Some people notice mood changes in the weeks before a period.', 'Premenstrual symptoms can include changes in mood, sleep and appetite. The pattern can vary from month to month, and a mood log on its own cannot identify a cause.', 'https://www.nhs.uk/conditions/pre-menstrual-syndrome/', 'NHS: Premenstrual syndrome (PMS)', '2026-12-09', 'educational-unreviewed', 1, 2)
ON CONFLICT (id) DO UPDATE SET
  topic = excluded.topic, title = excluded.title, summary = excluded.summary, body = excluded.body,
  source_url = excluded.source_url, source_title = excluded.source_title, verified_on = excluded.verified_on,
  revision = excluded.revision, display_order = excluded.display_order
WHERE knowledge_guides.status = 'educational-unreviewed' AND excluded.revision > knowledge_guides.revision;
INSERT INTO knowledge_guides (id, topic, title, summary, body, source_url, source_title, verified_on, status, revision, display_order)
VALUES ('combined-pill-basics', 'pill', 'What the combined pill is', 'The combined pill is one type of hormonal contraception.', 'It contains two hormones, oestrogen and progestogen, and works by preventing ovulation. It differs from progestogen-only pills. A tracker log does not establish contraceptive protection.', 'https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/what-is-it/', 'NHS: What is the combined pill?', '2026-12-09', 'educational-unreviewed', 1, 3)
ON CONFLICT (id) DO UPDATE SET
  topic = excluded.topic, title = excluded.title, summary = excluded.summary, body = excluded.body,
  source_url = excluded.source_url, source_title = excluded.source_title, verified_on = excluded.verified_on,
  revision = excluded.revision, display_order = excluded.display_order
WHERE knowledge_guides.status = 'educational-unreviewed' AND excluded.revision > knowledge_guides.revision;
INSERT INTO knowledge_guides (id, topic, title, summary, body, source_url, source_title, verified_on, status, revision, display_order)
VALUES ('pcos-pmos-basics', 'pcos', 'Understanding PCOS (also called PMOS)', 'This hormone condition can affect period regularity.', 'The NHS uses the name polyendocrine metabolic ovarian syndrome (PMOS) for the condition previously called polycystic ovary syndrome (PCOS). Symptoms can vary. Irregular periods alone do not establish that someone has this condition.', 'https://www.nhs.uk/conditions/polyendocrine-metabolic-ovarian-syndrome-pmos/', 'NHS: Polyendocrine metabolic ovarian syndrome (PMOS)', '2026-12-09', 'educational-unreviewed', 1, 4)
ON CONFLICT (id) DO UPDATE SET
  topic = excluded.topic, title = excluded.title, summary = excluded.summary, body = excluded.body,
  source_url = excluded.source_url, source_title = excluded.source_title, verified_on = excluded.verified_on,
  revision = excluded.revision, display_order = excluded.display_order
WHERE knowledge_guides.status = 'educational-unreviewed' AND excluded.revision > knowledge_guides.revision;
INSERT INTO knowledge_guides (id, topic, title, summary, body, source_url, source_title, verified_on, status, revision, display_order)
VALUES ('changes-in-sex-drive', 'libido', 'Different things can affect sex drive', 'Sex drive can change for many reasons.', 'Stress, relationship factors, some medicines and some health conditions can all play a part. A change in sex drive does not by itself indicate a particular hormone level.', 'https://www.nhs.uk/symptoms/loss-of-libido/', 'NHS: Low sex drive (loss of libido)', '2026-12-09', 'educational-unreviewed', 1, 5)
ON CONFLICT (id) DO UPDATE SET
  topic = excluded.topic, title = excluded.title, summary = excluded.summary, body = excluded.body,
  source_url = excluded.source_url, source_title = excluded.source_title, verified_on = excluded.verified_on,
  revision = excluded.revision, display_order = excluded.display_order
WHERE knowledge_guides.status = 'educational-unreviewed' AND excluded.revision > knowledge_guides.revision;
INSERT INTO knowledge_guides (id, topic, title, summary, body, source_url, source_title, verified_on, status, revision, display_order)
VALUES ('recording-period-symptoms', 'symptoms', 'Keeping a record of period symptoms', 'A symptom diary gives a record of what happened and when.', 'Period symptoms can vary. Recording dates, bleeding and symptoms can help describe a pattern when discussing period changes with a healthcare professional. It does not diagnose the reason for those changes.', 'https://www.nhs.uk/conditions/periods/period-problems/', 'NHS: Period problems', '2026-12-09', 'educational-unreviewed', 1, 6)
ON CONFLICT (id) DO UPDATE SET
  topic = excluded.topic, title = excluded.title, summary = excluded.summary, body = excluded.body,
  source_url = excluded.source_url, source_title = excluded.source_title, verified_on = excluded.verified_on,
  revision = excluded.revision, display_order = excluded.display_order
WHERE knowledge_guides.status = 'educational-unreviewed' AND excluded.revision > knowledge_guides.revision;
COMMIT;
