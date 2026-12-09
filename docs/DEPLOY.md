# Cloudflare deployment

Use the owner's Cloudflare account. The deployment publishes only the built, static app; no account IDs, API tokens, Android keys, health logs, analytics, user accounts or database are deployed. The site is accessible to anyone with its URL; its headers request that search engines not index it. The deployment does not turn local browser records into synced records.

    npm run build
    node --input-type=module -e "import {copyFileSync} from 'node:fs';copyFileSync('deploy/cloudflare-headers','dist/_headers')"
    npx --yes wrangler@4.172.1 deploy --config wrangler.json

Run `npx --yes wrangler@4.172.1 whoami` to check the active Cloudflare account first. A browser needs one online first visit on the deployed origin. Each browser origin and app install stores its own records.
