# Handoff

Updated 2026-12-01 by S106 (Sonnet 5.5 · high). `/end-session` rewrites this file; keep it under 40 lines.

## State
- S106 (1 Dec) done: "Learn by playing (about 3 minutes)" at `/learn`: seven lessons on Standard (the board, open the Coast, the Dragon Head, the Sun and Moon, the Queen and the void, the safe square, check and checkmate), offered on the home page and in the Quick Start Guide. Every position, marked square and move comes from the engine (`apps/web/src/learn/`); a legal move that isn't the one asked for gets a hint and is not played; progress is in local storage; the page is its own script, in the precache. 3,206 tests pass; typecheck, lint, validate:rules, build green; `e2e-learn` (new) and `e2e-offline` pass at desktop and Pixel 7 width.
- Lesson texts are provisional until the owner approves them: all are in `apps/web/src/learn/lessons.ts` (title, text, task, hint, after). Lessons 3 and 5 accept several squares (c3 or d4; e6 to e9); lesson 4 asks for the two-step a4.
- Phase 7. Gate 1 is settled (S2, D96 live check, Workers Logs off, D95 security.txt, "about 50%" wording). D7 (record 0026): `scripts/claude/ship.sh` fast-forwards `main`; until the owner adds the Repository admin bypass it falls back to PRs.
- Good Practice (3-player) is `draft-3p` 0.5.0 (record 0027); its balance report is a 40-game screening, the full run (decision 0015) is still to do.
- Not checked: the lessons on a real phone by touch; `/learn` is not in the static HTML (S108 writes static pages for /, /how-to-play, /privacy and rules; add /learn there if wanted). Not changed: `docs/launch/tester-tasks.md` and the press notes don't mention the lessons yet.

## Next session
**S107 — The computer on phones** · Sonnet 5.5 · effort high
Why: last of S104 to S107, which ship before testers are invited (D105); Hard's depth-3 timing on phones is untested.
Start with: `/start-session S107`

## Decisions in effect for the next step
- D105: S104 to S107 ship before testers. D101: measure Hard on phones; over 3 s a move at 4x CPU slowdown, stop at its best move after 3 s in the browser only. D102: Hard without a Web Worker plays at Medium's settings and says so. D59: simulations keep the fixed node cap.

## Open questions for the owner
- Approve the lesson texts (`apps/web/src/learn/lessons.ts`); default: they ship as written.
- D104: in Cloudflare's AI Crawl Control, allow AI assistants that fetch for a person on chess9s.com and chessnines.com; keep training crawlers blocked.
- Optional: Cloudflare's NEL `report-to` header. Add the Repository admin bypass to the `main` ruleset. Delete the old branch `claude/hopeful-feynman-1s0wcg`.
- Pin the feedback post in playtest-feedback; recruit testers (S29) by the `docs/LAUNCH.md` quotas once S107 ships; they follow `docs/launch/tester-tasks.md`.
- Still to approve before S100: the press page contact line and the post drafts' wording.
- Carried over: OpenRouter credits, turn-cycle direction, S74/0020 readings, held-setting rule, Easy Start calls, clock readings, S53 defaults, draw-offer default, flag rule, favicon, Ting Yang art, the "hollow tetrahedral bases" line, larger source PNGs, security.txt renewal before 2027-11-01, D10 vs the pinned Sonnet.

## Notes for Claude
- Read `docs/decisions/LEDGER-SNAPSHOT.md` for decisions; its precedence line says what wins.
- Run all four checks before `ship.sh`: CI on `main` runs after the push. Fix a red `main` forward.
- workerd refuses a number (or string) export from `apps/worker/src/index.ts`; a test checks it.
- Pages that render the app in tests need `beforeAll(preloadPages)`; add new on-demand pages to `ON_DEMAND` (S106 added `Learn`).
