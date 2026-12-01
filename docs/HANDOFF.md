# Handoff

Updated 2026-12-01 by S108 (Sonnet 5.5 · high). `/end-session` rewrites this file; keep it under 40 lines.

## State
- S108 (1 Dec) done: the board is one tab stop (roving tabindex) and arrow keys move between squares as drawn from the seat (`board/nav.ts`, 2- and 3-player boards, gold focus ring). A hidden polite live region (`Announcer.tsx`, texts in `game/announce.ts`) says the piece picked up and its reach, each move (the computer's too), check, checkmate, stone notices, whose turn, the result, undo and New game. The visible status line is no longer `role="status"`, so nothing is read twice. 3,261 tests pass; typecheck, lint, validate:rules, build green.
- Browser scripts now check arrows, the live region and axe (`apps/web/scripts/lib/a11y.mjs`) in e2e-learn, e2e-3p, e2e-offline, e2e-browser and e2e-browser-3p; those and both clock scripts pass. axe found one violation, fixed: the brand link's name now includes the visible ™.
- NVDA and VoiceOver checklist is in `docs/launch/tester-tasks.md`; not yet done on real devices. I50 stays open (Safari and Firefox, a real screen reader). Issue #96 (I46) closed.
- Phase 7. D7 (record 0026): `scripts/claude/ship.sh` fast-forwards `main`; until the owner adds the Repository admin bypass it falls back to PRs.
- Good Practice (3-player) is `draft-3p` 0.5.0 (record 0027); its balance report is a 40-game screening, the full run (decision 0015) is still to do.
- Not checked: Hard on real phones; the lessons on a real phone by touch; `/learn` is not in the static HTML (S109 writes static pages).

## Next session
**S109 — Pages search engines and link previews can read** · Sonnet 5.5 · effort high
Why: next in the plan; S104 to S108 are shipped, so testers can be invited after S109.
Start with: `/start-session S109`

## Decisions in effect for the next step
- D84: listed rulesets only get static pages. D59: simulations keep the fixed node cap.

## Open questions for the owner
- axe-core is MPL-2.0, not on the permissive list, so it is not a dependency: the browser scripts load it from `AXE_CORE` (CLAUDE.md). Default: keep it that way.
- Approve the lesson texts (`apps/web/src/learn/lessons.ts`) and the Hard notice text; default: they ship as written.
- D104: in Cloudflare's AI Crawl Control, allow AI assistants that fetch for a person on chess9s.com and chessnines.com; keep training crawlers blocked.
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
