import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const usage = `Loom Turso catalog setup (only for an existing, authorized Free organization).
Preview: node scripts/provision-turso.mjs <free-org-slug>
Apply:   node scripts/provision-turso.mjs <free-org-slug> --apply-free
Use “--reuse-existing” only if loom-knowledge is already this project's dedicated catalog.
The script does not sign up, change plans, store secrets, or deploy the Worker.
`;
const args = process.argv.slice(2);
const [org, ...flags] = args;
if (!org || org === '--help') {
  process.stdout.write(usage);
  process.exit(org ? 0 : 2);
}
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(org)
    || flags.some(flag => !['--apply-free', '--reuse-existing'].includes(flag))) {
  process.stderr.write(usage);
  process.exit(2);
}
const db = 'loom-knowledge';
const endpoint = `https://${db}-${org}.turso.io`;
const sql = readFileSync(new URL('../knowledge/catalog.seed.sql', import.meta.url), 'utf8');
if (!flags.includes('--apply-free')) {
  process.stdout.write(`${usage}\nTarget: ${endpoint}\nWould create or seed only the public guide catalog. No commands were run.\n`);
  process.exit(0);
}

function command(args, options = {}) {
  return spawnSync('turso', args, { encoding: 'utf8', windowsHide: true, maxBuffer: 2_000_000, ...options });
}
function must(result, explain) {
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.code === 'ENOENT'
      ? 'Turso CLI is not installed. On Windows, use the official WSL installation or seed from the dashboard.'
      : explain);
  }
  return result.stdout?.trim() || '';
}
try {
  must(command(['org', 'switch', org]), 'Could not select that organization. Sign in to the existing Turso account and check your organization slug.');
  must(command(['db', 'list']), 'Could not verify database access in that organization. Nothing was seeded.');

  const describe = () => command(['db', 'show', db, '--http-url']);
  const existing = describe();
  if (existing.status === 0) {
    if (!flags.includes('--reuse-existing')) {
      throw new Error('Database already exists. Verify that it is dedicated to Loom’s catalog before re-running with --reuse-existing.');
    }
  } else {
    must(command(['db', 'create', db]), 'Unable to create the catalog. Check that the Free organization has an available database slot; do not upgrade a plan to run this script.');
  }
  if (must(describe(), 'Could not resolve the selected database.') !== endpoint) {
    throw new Error('The resolved database did not match the requested organization. Nothing was seeded.');
  }
  must(command(['db', 'shell', db], { input: sql }), 'The catalog seed did not finish. See the Turso dashboard before retrying.');
  const outcome = must(command(['db', 'shell', db, "SELECT count(*) AS public_guides FROM knowledge_guides WHERE status IN ('educational-unreviewed','reviewed');"]), 'Could not verify the seed.');
  if (!/\b[1-9]\d*\b/.test(outcome)) throw new Error('Unable to verify a nonempty public catalog.');
  process.stdout.write(`Seed applied and checked: ${endpoint}\n${outcome}\nSet Worker secrets separately using the private steps in docs/KNOWLEDGE.md.\n`);
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
