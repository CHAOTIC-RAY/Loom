# Loom’s Turso knowledge catalog

`GET /api/knowledge` provides a bounded public catalog (`{ version: 1, items }`) that is identical for everyone. Loom can fetch it without cookies or query parameters and choose which guides to surface on the device. It never sends onboarding, journal, mood, libido, conditions, medication logs or account details to Turso. The Worker applies one fixed read-only query, does not forward request headers, and keeps the token server-side. The catalog is education, not diagnosis, triage, fertility advice or medication instructions. The offline edition uses `knowledge/catalog.json`.

## Provision a dedicated catalog database

Sign in to the [Turso dashboard](https://app.turso.tech/) with the existing account that will own Loom. Confirm that that organization is on the Free plan and has a database slot. Create or select a dedicated database named `loom-knowledge`. Do not add any user tables. No signup, plan change, or checkout is required if you already have an eligible organization.

If an authenticated [Turso CLI](https://docs.turso.tech/cli/installation) is available (on Windows it uses WSL), use the guarded setup helper:

```sh
node scripts/provision-turso.mjs <free-org-slug>
node scripts/provision-turso.mjs <free-org-slug> --apply-free
```

The first command is offline and shows the expected target. Run the second only after confirming that this is the correct Free organization. If the database already exists, verify that it is Loom's dedicated catalog and add `--reuse-existing` to the apply command. The helper seeds and verifies the public rows without creating credentials. Alternatively, create the database in the dashboard and run the supplied `knowledge/catalog.seed.sql` via the available SQL editor or `turso db shell loom-knowledge < knowledge/catalog.seed.sql`.

The SQL artifact applies `knowledge/schema.sql` and can be refreshed with `node knowledge/seed-sql.mjs > knowledge/catalog.seed.sql` under Bash. Re-importing does not demote, restore or overwrite manually reviewed or withdrawn records, and only updates other records when their revision increases.

Configure `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` as [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) for the **loom** Worker. Use a new, dedicated database-level [read-only token](https://docs.turso.tech/cli/db/tokens/create), not a Turso admin or platform token. For example, run `turso db tokens create loom-knowledge --read-only --expiration 30d` in a private shell, set an appropriate rotation reminder, and enter it at the `npx wrangler secret put TURSO_AUTH_TOKEN` prompt (not in the command itself). Enter the hosted `.turso.io` origin from `db show` using `npx wrangler secret put TURSO_DATABASE_URL`. Do not paste credentials into chat, or put them into GitHub-source files, frontend variables, the web build, or the APK. For local development, add them only to an ignored `.dev.vars` or use the offline fallback; leave production credentials off development machines.

After the normal build and authorized deploy, make an anonymous request to `/api/knowledge` and verify the version, guide count, statuses and links. A `503 { "error": "knowledge_unavailable" }` with no caching means bindings are missing/invalid, or the DB is unavailable, empty, incompatible, or unseeded; the app should continue showing its local guides. Rejected methods (`405`), rejected query strings (`400`) and unknown API routes (`404`) never contact Turso. Static site pages and APK releases can continue without these bindings.

Reference: [Turso SQL over HTTP](https://docs.turso.tech/sdk/http/reference), [Turso shell/schema imports](https://docs.turso.tech/cli/db/shell), [Cloudflare selective Worker routes](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/).

## Expanding and reviewing entries

Use directly attributable patient education or primary official public-health material. Maintain a stable article ID, canonical HTTPS source URL, a short plain-text paraphrase, article revision and `verifiedOn` (source/date checked). `educational-unreviewed` means Loom’s summary has not been reviewed by a qualified clinician, even though the referenced source was verified. `reviewed` is reserved for manual approval from a qualified clinician with a recorded sign-off in the editor’s change record; `withdrawn` is never served. Keep proposed future additions unreviewed until independently approved. Review outdated links and claims before each catalog release, and update the bundled copy when withdrawing a guide. Do not seed profiles, medication schedules or clinical decision logic here.

Tests: `node --test server/knowledge.test.mjs` with mocked Turso responses. No credentials needed.
