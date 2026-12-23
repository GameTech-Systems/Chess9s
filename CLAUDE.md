# Chess Nines (Chess9s repo): project memory for Claude Code

@docs/HANDOFF.md

## What this is
Chess Nines is a 9×9 chess variant (custom pieces and special squares). It ships for 2 players and in a 3-player Dragon mode, on one screen, against the computer and in online rooms. Rules are published as data so players can pick rulesets and propose new ones. Gameplay lives at chess9s.com. This repo is public and source-available (PolyForm Shield 1.0.0), never "open source".

## Session protocol
1. **Start** with `/start-session S<n>`. One build-plan step per session, shipped to `main` at the end. The step list is `docs/BUILD-PLAN.md`; read only your step's section.
2. **Model and effort** come from the step (or the owner's pasted ledger brief). If the session runs on something else, give the owner the exact commands (`/model sonnet`, `/effort medium`) at the top of your first reply. Don't switch models mid-session yourself: it drops the prompt cache.
3. **Plan** before any change that touches several files: write the plan in your reply and go ahead without waiting for approval (owner instruction, S11). Don't use plan mode. **Write the failing test first.** Commit after every green task.
4. **End** automatically with `/end-session` when the step is done (no prompt needed). Keep replies brief: facts, plus problems the owner must resolve before the next session. `/end-session`: checks, handoff, log, ship to `main`, CI, and the next-session recommendation with a `ledger-sync` block. If usage is running low, run it early; unfinished work stays on its branch.

## Decisions and defaults
- Owner decisions are made in a private ledger. Public ones reach you through `docs/decisions/LEDGER-SNAPSHOT.md` (every non-private decision as decided; it overrides the defaults table), the owner's brief, the "Decision defaults" table in `docs/BUILD-PLAN.md`, and `docs/decisions/`. Regenerate the snapshot with `scripts/claude/ledger-snapshot.mjs` when the owner says the ledger changed.
- **Defaults, not stalls.** When a step needs an open decision, apply its default, mark it provisional (in the data's `source` or `notes`, or a code comment), list it in the handoff, and keep going.
- **Never invent rules.** You may only choose among options already listed in `rules/parameters.json` or in a decision. New pieces, movement, squares, parameters, or options come from the owner. If none exists, record the question in the handoff and work on the rest of the step.

## Shipping to main
- Claude pushes finished steps straight to `main` (owner decision D7, record 0026); the owner does not review. Work on a `claude/...` branch, then run `scripts/claude/ship.sh`: it fast-forwards `main` to the branch and waits for CI on `main`. If GitHub refuses the push, it opens and merges a PR instead (rebase, D8). It uses the GitHub REST API, because `gh pr` and `gh issue` fail in cloud sessions.
- Before shipping, `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm validate:rules` must all pass locally: CI on `main` runs after the push, not before. If CI on `main` goes red, fix it forward in the same session.
- Never force-push `main`, never rewrite its history, never ship a partial step or failing tests (partial work stays on its branch, `ship.sh --no-merge`).
- Sign off every commit (`git commit -s`). A DCO check runs on every PR and fails without it (decision D22).

## Non-negotiables
- **Rules are data.** Never hardcode a piece rule. Read it from `rules/` and the selected ruleset.
- **Test every parameter** at its default and at each option.
- **Official rulesets are immutable.** Changes ship as a new version.
- **2-player defaults must be fairness-checked** before they are published as a Candidate. Don't change a default without the owner's decision.
- **Public repo hygiene.** No secrets, no personal information (names, emails, addresses), no unreleased art or lore. Never read `.env` or private paths. Don't create art, lore, or characters unless the owner asks; released art lives in `assets/brand/` and stays All Rights Reserved (`assets/README.md`).
- **Dependencies.** Only permissive licenses (MIT, BSD, Apache-2.0, ISC). Never GPL, LGPL, or AGPL. Use the pre-approved list in the step; anything else, note it in the PR and the handoff. List third-party components in NOTICE.
- **Naming.** Product text says "Chess Nines". Chess9s.com is the web address.

## Stack
TypeScript, pnpm workspaces (`packages/engine`, `packages/sim`, `packages/online`, `apps/web`, `apps/worker`), Vite + React static SPA, Vitest. One Cloudflare Worker serves the app and the rooms (`wrangler.jsonc`, decision D50). See `docs/decisions/0002-stack.md`. Hosting: Cloudflare, provisional (`docs/decisions/0003-hosting.md`).

## Commands
Node 22, pnpm 10 (pinned in `package.json`).
- `pnpm install`: install dependencies.
- `pnpm dev`: serve the web app (Vite).
- `pnpm build`: build all workspaces.
- `pnpm test`: Vitest, whole repo.
- `pnpm lint`: ESLint and Prettier check.
- `pnpm typecheck`: `tsc --noEmit` in every workspace.
- `pnpm validate:rules`: Ajv-validate `rules/` against `rules/schema/`.
- `pnpm rules:index`: rewrite `packages/online/src/rules-index.ts` after adding or removing a file in `rules/` (a test fails until you do).
- `pnpm sim [--games n --depths 1,2 --sweep --set id=value --shard K/N --ruleset-file f]`: bot self-play; writes a fairness report to `docs/fairness/` (decision 0008). `--ruleset-file` checks a submitted ruleset file (GOVERNANCE, Submitted rulesets). A 3-player ruleset (`--ruleset standard-3p` or `--players 3`) gets the balance report of decision 0015 instead; `--greedy-dragon` plays the greedy Dragon against searching Kinged players (reported, not scored).
- `pnpm sim:merge <shards> [--with report]`: builds the fairness report from shard files (decision 0009). The `Sim depth 2` workflow runs the shards on GitHub (inputs `depths`, `sweep` and `mode` too, S59).
- `pnpm lock write|add-keys|archive <ruleset id>`: ruleset locks and kept versions (RULES-FRAMEWORK, Locks and kept versions). Never overwrites a lock.
- `pnpm worker:check`: `wrangler deploy --dry-run` (bundles the Worker). `pnpm worker:e2e`: after `pnpm build`, plays a game through `wrangler dev` with two WebSocket clients, then checks the per-address room limit (S95).
- `node apps/worker/scripts/e2e-browser.mjs` (after `pnpm build`): two Chromium contexts play the 80-move game through `wrangler dev` by clicking, with a reload at move 40, at desktop and Pixel 7 width. Needs Playwright (not a repo dependency); `SHOTS=<dir>` saves screenshots.
- `node apps/worker/scripts/e2e-browser-3p.mjs` (after `pnpm build`): three Chromium contexts play a 110-move Good Practice game (re-recorded in S68) through `wrangler dev` in a 3-seat room by clicking (a King is captured, that seat is out and skipped, a reload at the half, the Dragon checkmates), then a room with a computer Dragon played from the creator's browser (a reload, the computer answers, both people resign), at desktop and Pixel 7 width. Needs Playwright (not a repo dependency); `SHOTS=<dir>` saves screenshots.
- `node apps/web/scripts/e2e-3p.mjs` (after `pnpm build`): Chromium plays seven recorded 3-player hot-seat games by clicking (Good Practice: the Dragon takes a King then checkmates the other, and one Kinged player checkmates the other; Easy Start: the Tail checkmated; Heavy-Handed: the Tail to stone with a lost turn, and the Dragon's loss in the duel; Light-Handed: the Dragon out with both Kings in, and its loss in the duel), at desktop and Pixel 7 width. Needs Playwright (not a repo dependency); `SHOTS=<dir>` saves screenshots.
- `node apps/web/scripts/e2e-clock.mjs` (after `pnpm build`): Chromium with a fake clock plays a 2-player game at 3+2 and a 3-player game at 30 seconds per move to a flag fall by clicking, with Pause and a reload, at desktop and Pixel 7 width. Needs Playwright (not a repo dependency); `SHOTS=<dir>` saves screenshots.
- `node apps/web/scripts/e2e-home.mjs` (after `pnpm build`): Chromium starts games from the home page and checks their addresses (Back, Reload), a saved game per ruleset, Undo new game, why a piece cannot move, the Coast opening, safe squares, letters on the pieces, the review of a finished game and one puzzle, with axe, at desktop and Pixel 7 width. Needs Playwright (not a repo dependency); `SHOTS=<dir>` saves screenshots.
- `node apps/web/scripts/e2e-learn.mjs` (after `pnpm build`): Chromium plays the seven lessons of "Learn by playing" (S106) by clicking, online and offline, at desktop and Pixel 7 width: wrong taps get hints, one lesson by keyboard, resume after a reload, a skip, the home-page and Quick Start Guide links, then a game of Standard. Needs Playwright (not a repo dependency); `SHOTS=<dir>` saves screenshots.
- `node apps/web/scripts/e2e-offline.mjs` (after `pnpm build`): serves the built app, visits once, goes offline and plays a 2-player hot-seat game to checkmate (reload at move 40), a computer game to a flag fall and a 3-player game to a result, at desktop and Pixel 7 width; checks the online-only notices, 320/375/430 px and landscape, blocked service workers, cleared site data, and an update that waits during a game (decision 0025). Needs Playwright (not a repo dependency); `SHOTS=<dir>` saves screenshots.
- `node apps/worker/scripts/e2e-browser-clock.mjs` (after `pnpm build`): two Chromium contexts play a 3+2 room through `wrangler dev` by clicking (the preview shows the control, a reload shows the same times), then the server's alarm drops a flag; desktop and Pixel 7 side by side, about three minutes of real time. Needs Playwright (not a repo dependency); `SHOTS=<dir>` saves screenshots.
- `node apps/web/scripts/bench-phone.mjs [--no-write]` (after `pnpm build`): times the computer's first three moves at each level with Chromium's CPU throttled 1x, 4x and 6x at Pixel 7 width, and a worker's cold start against its warm-up; writes `docs/benchmarks/phone-computer.md` (S107). Chromium cannot throttle a worker, so the search runs on the page thread. Needs Playwright (not a repo dependency).
- **axe in the browser scripts (S108).** `e2e-home`, `e2e-learn`, `e2e-3p`, `e2e-offline` and the worker's `e2e-browser` and `e2e-browser-3p` also check the arrow keys, the live region and axe (`apps/web/scripts/lib/a11y.mjs`). axe-core is MPL-2.0, so it is not a dependency: `npm i axe-core` in a scratch directory and run with `AXE_CORE=<dir>/node_modules/axe-core/axe.min.js`.
- `pnpm bench [--depth 2]`: search benchmark: positions per move, moves that hit the cap, same results as the S23 search (decision 0009).

## Where things live
- `docs/HANDOFF.md`: current state and the next session (rewritten every session). `docs/sessions/LOG.md`: one line per session.
- `docs/BUILD-PLAN.md`: every step, its model and effort, done-when checks, and decision defaults.
- `rules/parameters.json`: the variable registry. `rules/rulesets/`: named bundles. `rules/schema/`: JSON Schemas.
- `.claude/rules/`: extra instructions that load only when you touch matching paths (engine, rules data).
- `docs/RULES-FRAMEWORK.md`, `docs/GOVERNANCE.md`, `docs/decisions/`.
