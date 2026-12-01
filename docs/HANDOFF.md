# Handoff

Updated 2026-12-01 by S105 (Sonnet 5.5 · medium). `/end-session` rewrites this file; keep it under 40 lines.

## State
- S105 (1 Dec) done: D100 meanings beside every status label (picker, rules pages, How to play, room card, game footer; `statusMeaning` in `game/rules.ts`); a "Start here" tag on 2-player Standard; a 3-player explainer (board from the light seat, seats, turn order, three win lines) on the 3-player picker tab; Ting Yang is the Phoenix Nest in the board labels and RULES.md (data id `ting-yang` kept). 3,107 tests pass; `e2e-3p` passes (desktop and Pixel 7); lint, typecheck, validate:rules, build green. Not changed: code comments and test fixture names that still say Ting Yang. Not checked in a browser: how the explainer looks (the seat names are in text beside the board, not drawn on it).
- Phase 7. Gate 1 is settled: S2 confirmed by the owner; D96 checked on chess9s.com (the bindings answer 429 after 60 room-info requests from one address) and the dashboard rate-limit rule is in place; Workers Logs is off; D95 lists GameTypeBrand@gmail.com in `security.txt` and SECURITY.md; the owner approved the "about 50%" wording.
- D7 changed (record 0026): `scripts/claude/ship.sh` now fast-forwards `main` and waits for CI there; if GitHub refuses the push it falls back to a PR. Until the owner adds Repository admin to the `main` ruleset's bypass list, pushes fall back to PRs.
- The footer Feedback link and the post drafts point at the playtest-feedback Discussions category.
- Good Practice (3-player) is now `draft-3p` 0.5.0: Standard plus a 2-square King (record 0027; 0.4.0 archived). Its balance report is a 40-game screening only; the full run (decision 0015) is still to do.
- Launch audit (23 Nov, `docs/audits/2026-11-23/`): Good Practice is Standard plus a 2-square King for 2 and 3 players, in the data and on the live site; three stale RULES.md lines fixed. Live site: `www` answers 404, `http://` doesn't redirect, and Cloudflare injects a Web Analytics beacon (blocked by the CSP): new owner step S103.
- S104 (30 Nov): an outside audit folded in (`docs/audits/2026-11-30/SUMMARY.md`): S103 checked live and done; steps S104 to S110 and decisions D99 to D105 added to the plan (D100 to D105 decided 1 Dec, D103 by Claude at the owner's request) and rows added by hand to `LEDGER-SNAPSHOT.md` (regenerate when convenient); LAUNCH.md "Where we are" rewritten with a status table; CLAUDE.md, README and press notes brought up to date; `docs/launch/tester-tasks.md` for S29.
- Typecheck, lint, validate:rules and build are green; 3,076 tests pass (23 Nov); `e2e-3p`, `e2e-browser-3p` and `e2e-offline` pass.

- 28 Nov, owner notes (direct): computer levels Random/Easy/Medium/Hard in 2- and 3-player games, 2-player side choice with side swap on New game and a Start for the computer's opening move, Quick Start Guide button, clock "?" for Show only, X marks on vacated squares, clearer Coast wording. `e2e-3p.mjs` was updated for the new names and passes (28 Nov, desktop and Pixel 7); Hard's depth-3 timing on phones is untested. Part 2: computer-seat levels in online rooms (create screen, kept in this browser), a thinking notice, clearer Start wording.

## Next session
**S106 — A guided first game** · Sonnet 5.5 · effort high
Why: next of S105 to S107, which ship before testers are invited (D105); lesson texts go to the owner for approval.
Start with: `/start-session S106`

## Decisions in effect for the next step
- D105: S104 to S107 ship before testers. I54: Phoenix Nest in player-facing text (lesson 1 names it). D85: plain words only.

## Open questions for the owner
- D104: in Cloudflare's AI Crawl Control, allow AI assistants that fetch for a person on chess9s.com and chessnines.com; keep training crawlers blocked.
- Optional: Cloudflare's NEL `report-to` header (network error reports to Cloudflare, no cookie).
- Add the Repository admin bypass to the `main` ruleset (Settings → Rules → Rulesets → main → Bypass list → Always allow).
- Delete the old branch `claude/hopeful-feynman-1s0wcg` (the Branches page, trash icon).
- Pin the feedback post in playtest-feedback; recruit testers (S29) by the `docs/LAUNCH.md` quotas once S105 to S107 ship; they follow `docs/launch/tester-tasks.md`.
- Still to approve before S100: the press page contact line and the post drafts' wording.
- Carried over: OpenRouter credits, turn-cycle direction, S74/0020 readings, held-setting rule, Easy Start calls, clock readings, S53 defaults, draw-offer default, flag rule, favicon, Ting Yang art, the "hollow tetrahedral bases" line, larger source PNGs, security.txt renewal before 2027-11-01, D10 vs the pinned Sonnet.

## Notes for Claude
- Read `docs/decisions/LEDGER-SNAPSHOT.md` for decisions; its precedence line says what wins.
- Run all four checks before `ship.sh`: CI on `main` runs after the push. Fix a red `main` forward.
- workerd refuses a number (or string) export from `apps/worker/src/index.ts`; a test checks it.
- Pages that render the app in tests need `beforeAll(preloadPages)`; add new on-demand pages to `ON_DEMAND`.
