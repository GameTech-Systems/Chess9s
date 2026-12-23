# Handoff

Updated 2026-12-23 by a direct session (Opus 5.6). `/end-session` rewrites this file; keep it under 40 lines.

## State
- 23 Dec, in review as a pull request from an outside audit: see the last line of `docs/sessions/LOG.md`. For the owner to look over: the drawn chess silhouettes (`apps/web/src/board/pieceArt.tsx`), the puzzle and guide texts, and the 3-player level names (Random, Easy, Hard in place of Simple, Medium, Hard; D107's strengths and defaults are unchanged).
- S110 (1 Dec) done: (a) `scripts/check-bindings.mjs` runs first in `pnpm build` (CI and the deploy) and fails if ROOM_LIMIT, SOCKET_LIMIT or INFO_LIMIT is missing at the top level, in any `env.*` or in `previews` (D103; runtime `within()` unchanged). (b) Unknown paths show "Page not found" with a link to the game and `<meta name="robots" content="noindex">` while shown (I47, issue #97). The host still answers 200 with the home shell, so crawlers that do not run JavaScript still see the home tags. (c) The regression map is in `docs/audits/2026-11-30/SUMMARY.md`; new tests: `rules/per-ruleset.test.ts` (castling, promotion, check, mate under all 12 current rulesets) and `apps/web/src/game/oldVersions.test.ts` (records and share links under archived versions). 3,355 tests pass; typecheck, lint, validate:rules, build, check-dist, worker:check and worker:e2e green.
- S99 started 1 Dec, no tester reports yet (S29 still running); shipped meanwhile: the explainer board no longer overlaps its text (I55); the explainer's last-King line matches the rulesets (I56, Easy Start keeps either/or); 3-player computer seats offer random, greedy and Hard play (D107; Dragon starts on greedy, Kinged seats on Hard, provisional); Standard (3-player)'s rules page shows its full depth-3 run, 31.0 / 32.2 / 36.8 (D106; I38 closed). Ledger synced (S105 to S110 done, I46 to I48 and I51 to I55 resolved).
- Phase 7. Soft launch is next: testers can be invited (S29, owner); send them https://chessnines.com/testers/ (unlisted guide, ChessNines repo; it repeats `docs/launch/tester-tasks.md`). Good Practice (3-player) is `draft-3p` 0.5.0; its full balance run is still to do.
- Not checked: Hard on real phones; lessons by touch; link previews on real sites; Safari, Firefox, a real screen reader (I50).

## Next session
**S99 — Soft-launch fixes** · Sonnet 5.5 · effort medium (after the owner runs S29 and testers report)
Why: S110 is the last build step before testers; S99 fixes what they find.
Start with: `/start-session S99`

## Decisions in effect for the next step
- D103: decided (build fails on a missing binding). D104: decided, set by the owner. D105: S104 to S107 shipped before testers.

## Open questions for the owner
- Workers Builds' build command lives in the Cloudflare dashboard; I can't see it. The check runs inside `pnpm build`; if the dashboard builds with another command, make it `pnpm build`. Default: assume it does.
- draft-3p 0.4.0 was archived without a lock (decision 0027), so a game record made under it opens as "could not be replayed". Give it a lock, or accept it? Default: accept (it was never a Candidate).
- The not-found `noindex` is set by the app, not by an HTTP header: a crawler that does not run JavaScript sees the home page. A header needs the Worker to run first for every path. Default: leave as is.
- axe-core is MPL-2.0, so it stays out of the dependencies. Approve the lesson texts and the Hard notice; default: they ship as written.
- Optional: Cloudflare NEL `report-to`; Repository admin bypass on the `main` ruleset; delete branch `claude/hopeful-feynman-1s0wcg`.
- Pin the feedback post; recruit testers (S29) by `docs/LAUNCH.md`; run the screen-reader checklist with a tester who uses one. Approve the press page contact line and the post drafts.
- Carried over: OpenRouter credits, S74/0020 readings, held-setting rule, Easy Start calls, clock readings, S53 defaults, draw-offer default, flag rule, favicon, Ting Yang art, the "hollow tetrahedral bases" line, larger source PNGs, security.txt renewal before 2027-11-01, D10 vs the pinned Sonnet.

## Notes for Claude
- Read `docs/decisions/LEDGER-SNAPSHOT.md` for decisions; its precedence line says what wins.
- Run all four checks before `ship.sh`: CI on `main` runs after the push. Fix a red `main` forward.
- workerd refuses a number (or string) export from `apps/worker/src/index.ts`; a test checks it.
- Pages that render the app in tests need `beforeAll(preloadPages)`; add new on-demand pages to `ON_DEMAND`.
- `pageOf` now returns `notfound` for any path that is not `/` or a known page; add a new route there or it shows the not-found page.
- The engine reads no clock: a time limit is the caller's `stop` function (`stopAfter` in `apps/web/src/game/bot.ts`).
- A game on this screen lives at `/play/<ruleset id>`, its online setup at `/play/<ruleset id>/online`; `App` reads the ruleset from the address. Who plays, records and sound are under More once a game has begun.
- The live region repeats visible notices: in browser scripts find status text with `p.status` or `.notice`.
- axe runs by `page.evaluate`, not `addScriptTag`: the Worker's CSP blocks injected scripts.
- Static pages: text is drawn by `renderToStaticMarkup`; `scripts/check-dist.mjs` (CI) checks every page file; run it after `pnpm build`.
