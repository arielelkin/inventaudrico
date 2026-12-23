# Workshop move to hidraulicos.espigola.com

## Target

Use a standalone Cloudflare Pages Direct Upload project named `espigola-hidraulicos` if available. Keep the Vue app and its deployment workflow here. The Hugo site in `../website` already publishes to the separate `espigola` project. Leave its production files, Functions, D1, KV, apex and www routing alone.

The Cloudflare check on 23 December 2026 showed an active espigola.com zone, no exact or wildcard DNS record for the proposed host, and no existing workshop Pages project in the account. The current unproxied CNAME for inventaudrico.arivibes.com points to arielelkin.github.io. Recheck before making changes.

## Cutover

1. Run `npm ci`, `node --test tests/*.mjs` and `npm run build` on Node 24. Upload only `dist/`. The app uses root-relative asset URLs, which suit a dedicated hostname.
2. Create the Direct Upload project with production branch `main`. Stage a manual deployment with `wrangler pages deploy dist --project-name=espigola-hidraulicos --branch=main` using the authenticated account. Check the assigned pages.dev host. Match the main site's current prelaunch indexing policy by adding the same `X-Robots-Tag` rule in this app's `public/_headers` if that policy still applies.
3. Configure the repository variable `CLOUDFLARE_ACCOUNT_ID` and secret `CLOUDFLARE_API_TOKEN` for GitHub Actions. Neither was configured here during preflight. Use a dedicated token with Cloudflare Pages Edit for the target account. The local CLI session does not authenticate the runner. Follow the [Direct Upload CI guide](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/).
4. Replace the GitHub Pages deployment in `.github/workflows/pages.yml` with a main-branch deployment patterned on `../website/.github/workflows/deploy-pages.yml`. Keep the test and build steps above, pin Wrangler, upload `dist/` with the commit hash, and give only the deploy step the Cloudflare credentials. Check that the successful deployment matches the pushed SHA.
5. Associate `hidraulicos.espigola.com` with the workshop project under [Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/). Confirm the CNAME to the assigned pages.dev target and wait for active HTTPS. Check that the hostname serves the expected bundle, all tile images load, all 20 styles appear, and a board survives reload. Test Random, Match edges and Undo on phone and desktop. Confirm the apex and www still serve Espigola.
6. Remove the old CNAME, detach the old GitHub Pages domain and disable Pages for this repository. Leave no dangling DNS record. There is no redirect, saved-board transfer or compatibility layer. The new origin starts with the default mosaic.

If validation fails, keep the old deployment intact until the new one passes. After cutover, recover by redeploying a known-good build to the new Pages project.
