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
