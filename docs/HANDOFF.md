# Handoff

Updated 2026-12-01 by S109 (Sonnet 5.5 · high). `/end-session` rewrites this file; keep it under 40 lines.

## State
- S109 (1 Dec) done: `vite build` now writes a static HTML file for `/`, `/how-to-play`, `/learn`, `/privacy` and the rules page of each listed ruleset (D84: the six presets, plus any ruleset marked `listed`; none is). Each has its own title, meta description, canonical, Open Graph and Twitter tags, and its main text in the no-JavaScript block, drawn by the app's own components (`apps/web/src/static/pages.tsx`; no board). The home page carries JSON-LD (WebSite, VideoGame). The app starts as before. Checked with `curl` through `wrangler dev`: each route answers its own tags; an unknown path still gets the home shell.
- The pages join the service worker's precache (`/how-to-play` for `how-to-play.html`, via `fileOfPath` in `build-sw.mjs`), so each opens offline as itself and its hash covers them. `sitemap.xml` stays hand-written; a test fails if it differs from the page list. 3,285 tests pass; typecheck, lint, validate:rules, build and the six browser scripts green (axe on).
- Added beyond the step: `/learn` has a static page too (it is in the sitemap). `e2e-offline.mjs` now checks four static pages offline and its server serves `x.html` for `/x`, as Cloudflare does.
- D104 (robots.txt, the owner's): I can't see the Cloudflare dashboard, so its state is unknown; the repo's `robots.txt` is unchanged. I50 stays open; Safari, Firefox and a real screen reader are not checked.
- Phase 7. D7 (record 0026): `scripts/claude/ship.sh` fast-forwards `main`. Good Practice (3-player) is `draft-3p` 0.5.0; its full balance run is still to do.
- Not checked: Hard on real phones; the lessons by touch on a real phone; link previews on real sites (share.png unchanged).

## Next session
**S110 — Hardening and test gaps** · Sonnet 5.5 · effort medium
Why: next in the plan; S109 is shipped, so testers can be invited after S110.
Start with: `/start-session S110`

## Decisions in effect for the next step
- D103: the deploy build and CI fail on a missing rate-limit binding. I47 / issue #97: the not-found page is S110's (status 200, `noindex`, link to the game); unknown paths now return the home shell with the home tags, so S110 must change that.

## Open questions for the owner
- axe-core is MPL-2.0, not on the permissive list, so it is not a dependency: the browser scripts load it from `AXE_CORE` (CLAUDE.md). Default: keep it that way.
- Approve the lesson texts (`apps/web/src/learn/lessons.ts`) and the Hard notice text; default: they ship as written.
- D104: in Cloudflare's AI Crawl Control, allow AI assistants that fetch for a person on chess9s.com and chessnines.com; keep training crawlers blocked. Say when it is done.
- Optional: Cloudflare's NEL `report-to` header. Add the Repository admin bypass to the `main` ruleset. Delete the old branch `claude/hopeful-feynman-1s0wcg`.
- Pin the feedback post in playtest-feedback; recruit testers (S29) by `docs/LAUNCH.md` quotas; run the screen-reader checklist with a tester who uses one.
- Still to approve before S100: the press page contact line and the post drafts' wording.
- Carried over: OpenRouter credits, turn-cycle direction, S74/0020 readings, held-setting rule, Easy Start calls, clock readings, S53 defaults, draw-offer default, flag rule, favicon, Ting Yang art, the "hollow tetrahedral bases" line, larger source PNGs, security.txt renewal before 2027-11-01, D10 vs the pinned Sonnet.

## Notes for Claude
- Read `docs/decisions/LEDGER-SNAPSHOT.md` for decisions; its precedence line says what wins.
- Run all four checks before `ship.sh`: CI on `main` runs after the push. Fix a red `main` forward.
- workerd refuses a number (or string) export from `apps/worker/src/index.ts`; a test checks it.
- Pages that render the app in tests need `beforeAll(preloadPages)`; add new on-demand pages to `ON_DEMAND`.
- The engine reads no clock: a time limit is the caller's `stop` function (`stopAfter` in `apps/web/src/game/bot.ts`).
- The live region repeats visible notices: in browser scripts find status text with `p.status` or `.notice`, not `getByText`.
- axe runs by `page.evaluate`, not `addScriptTag`: the Worker's CSP blocks injected scripts.
- Static pages: the text is drawn by `renderToStaticMarkup` from `HowToPlay`, `Privacy` and `RulesPage` (buttons stripped), so a change to those shows in the static HTML at the next build. `scripts/check-dist.mjs` (CI) checks every page file and allows only JSON-LD as inline script; run it after `pnpm build`. `closeBundle` hooks may run in parallel: pages and `sw.js` are written in one hook, in that order.
- `e2e-offline.mjs` failed once on "the first move is announced" (Pixel 7, read the pick-up text) and passed on the rerun: a timing flake, not reproduced.
