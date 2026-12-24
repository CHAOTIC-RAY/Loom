# Cloudflare deployment

Loom uses the existing `loom` Worker at https://loom.chaoticstudio.workers.dev/. It serves the static app and the Worker API, including the partner relay and its Durable Objects. The website is accessible to anyone with its URL; the response headers request that search engines not index it. Local journals remain local except for features the user explicitly shares. Runtime secrets belong in the existing Worker settings, never in the repository.

## Automatic production deployments

Cloudflare Workers Builds is connected to `CHAOTIC-RAY/Loom`, production branch `main`, root directory `/`. Preview branch builds are disabled.

Build command:

    npm run build && node --input-type=module -e "import {copyFileSync} from 'node:fs';copyFileSync('deploy/cloudflare-headers','dist/_headers')"

Deploy command:

    npx --yes wrangler@4.172.1 deploy --config wrangler.json

Only push reviewed changes to main. The deployment targets the existing Worker; preserve its bindings, migrations, routes and runtime secrets. Check the build output and public /loom-build-info.json before announcing a new app version. The Android release signing workflow is separate and requires its own review.

## Manual deployment

If a manual deployment is necessary, check the authenticated Cloudflare account first:

    npx --yes wrangler@4.172.1 whoami
    npm run build
    node --input-type=module -e "import {copyFileSync} from 'node:fs';copyFileSync('deploy/cloudflare-headers','dist/_headers')"
    npx --yes wrangler@4.172.1 deploy --config wrangler.json

Confirm the public build version and smoke-test relevant API changes using disposable test profiles, not real journals. New web clients require one online visit to cache the app; browser origins and Android installs store their local records separately.
