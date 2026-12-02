# What the reviewers were sent

One prompt of about 38,700 tokens, the same to every model: the audit instructions, then
`docs/HANDOFF.md`, `docs/audits/2026-11-30/SUMMARY.md`, the commit log since that audit (`19cbc21^..HEAD`, 23 commits, S104 to S110 and S99),
the live site's response headers for `/`, its `robots.txt` (comments removed) and the home page, and the non-test source diff
for `apps/web/src`, `apps/web/vite.config.ts`, `apps/web/public`, `apps/worker/src`, `scripts`, `packages`, `rules/boards` and `package.json`
(CSS, tests and browser scripts left out). Cloudflare's NEL report URL was removed. Nothing else left the repo: no `.env`, no private paths, no personal details.
The prompt asked for at most 15 findings, each marked Verified-in-bundle or Uncertain, then a verdict and three first steps.
