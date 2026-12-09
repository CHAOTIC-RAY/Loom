import { readFile } from 'node:fs/promises';
import { validGuide } from './validate.mjs';

const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
const { version, items } = JSON.parse(await readFile(new URL('./catalog.json', import.meta.url), 'utf8'));
if (version !== 1 || !Array.isArray(items) || !items.length || items.length > 48
    || new Set(items.map(({ id }) => id)).size !== items.length
    || items.some(item => !validGuide(item) || item.status !== 'educational-unreviewed')) {
  throw new Error('Invalid Loom seed catalog. Seed content must remain marked educational-unreviewed.');
}

const quote = value => typeof value === 'number' ? value : "'" + value.replaceAll("'", "''") + "'";
const statements = items.map((item, index) => {
  const values = [item.id, item.topic, item.title, item.summary, item.body, item.sourceUrl,
    item.sourceTitle, item.verifiedOn, item.status, item.revision, index + 1].map(quote).join(', ');
  return `INSERT INTO knowledge_guides (id, topic, title, summary, body, source_url, source_title, verified_on, status, revision, display_order)
VALUES (${values})
ON CONFLICT (id) DO UPDATE SET
  topic = excluded.topic, title = excluded.title, summary = excluded.summary, body = excluded.body,
  source_url = excluded.source_url, source_title = excluded.source_title, verified_on = excluded.verified_on,
  revision = excluded.revision, display_order = excluded.display_order
WHERE knowledge_guides.status = 'educational-unreviewed' AND excluded.revision > knowledge_guides.revision;`;
});
process.stdout.write('BEGIN;\n' + schema + statements.join('\n') + '\nCOMMIT;\n');
