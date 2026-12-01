# Handoff

Updated 2026-12-01 by S107 (Sonnet 5.5 · high). `/end-session` rewrites this file; keep it under 40 lines.

## State
- S107 (1 Dec) done: the computer on phones. `warmUp()` starts the worker when a computer game opens or a computer seat is picked (Game, CreateRoom, ComputerSeat). `searchMove` keeps one request with the worker: a cancelled search finishes unseen, only the newest waiting request is sent. D101: Hard stops at its best move after 3 s in the browser (`stop` option on the engine's `bestMove`; the worker supplies the clock; `pnpm sim` and `pnpm bench` pass none, so they keep the node cap). D102: with no Web Worker Hard plays at Medium's settings and a line says so (`HARD_REDUCED_NOTE`). 3,229 tests pass; typecheck, lint, validate:rules, build green; `e2e-offline` passes.
- Timing is in `docs/benchmarks/phone-computer.md` (`node apps/web/scripts/bench-phone.mjs`). Hard with no limit took up to 4.1 s a move at 4x, so the D101 limit applies; with it, up to 3.3 s. Chromium cannot throttle a worker, so the search was timed on the throttled page thread; the warm-up saving shown (about 15 ms) is on an unthrottled worker and will be larger on a phone.
- Also fixed: a computer seat in a 2-player room saved with no level threw in `levelOf`; it now plays Medium.
- Phase 7. Gate 1 is settled. D7 (record 0026): `scripts/claude/ship.sh` fast-forwards `main`; until the owner adds the Repository admin bypass it falls back to PRs.
- Good Practice (3-player) is `draft-3p` 0.5.0 (record 0027); its balance report is a 40-game screening, the full run (decision 0015) is still to do.
- Not checked: Hard on real phones (tester task in `docs/launch/tester-tasks.md`); the lessons on a real phone by touch; `/learn` is not in the static HTML (S108 writes static pages).

## Next session
**S108 — Arrow keys and screen-reader announcements** · Sonnet 5.5 · effort high
Why: next in the plan; S104 to S107 (D105) are now all shipped, so testers can be invited after it.
Start with: `/start-session S108`

## Decisions in effect for the next step
- D105: S104 to S107 shipped before testers. D59: simulations keep the fixed node cap.

## Open questions for the owner
- Approve the lesson texts (`apps/web/src/learn/lessons.ts`); default: they ship as written.
- Text of the Hard notice: "Hard plays at Medium's strength here: this browser cannot think in the background." Default: ships as written.
- D104: in Cloudflare's AI Crawl Control, allow AI assistants that fetch for a person on chess9s.com and chessnines.com; keep training crawlers blocked.
- Optional: Cloudflare's NEL `report-to` header. Add the Repository admin bypass to the `main` ruleset. Delete the old branch `claude/hopeful-feynman-1s0wcg`.
- Pin the feedback post in playtest-feedback; recruit testers (S29) by the `docs/LAUNCH.md` quotas now that S107 has shipped; they follow `docs/launch/tester-tasks.md`.
- Still to approve before S100: the press page contact line and the post drafts' wording.
- Carried over: OpenRouter credits, turn-cycle direction, S74/0020 readings, held-setting rule, Easy Start calls, clock readings, S53 defaults, draw-offer default, flag rule, favicon, Ting Yang art, the "hollow tetrahedral bases" line, larger source PNGs, security.txt renewal before 2027-11-01, D10 vs the pinned Sonnet.

## Notes for Claude
- Read `docs/decisions/LEDGER-SNAPSHOT.md` for decisions; its precedence line says what wins.
- Run all four checks before `ship.sh`: CI on `main` runs after the push. Fix a red `main` forward.
- workerd refuses a number (or string) export from `apps/worker/src/index.ts`; a test checks it.
- Pages that render the app in tests need `beforeAll(preloadPages)`; add new on-demand pages to `ON_DEMAND` (S106 added `Learn`).
- The engine reads no clock: a time limit is the caller's `stop` function (`stopAfter` in `apps/web/src/game/bot.ts`).
