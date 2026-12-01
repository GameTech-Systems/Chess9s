# Launch-readiness audit, 30 Nov 2026

An outside review (GPT, 30 Nov 2026) of the public repo, its docs and issues, and the live sites chess9s.com and chessnines.com, followed the same day by a live check in the project chat. The reviewer could not clone the repo or run the tests: the results it cites (3,076 tests, the browser scripts) are the project's own records.

Its verdict: proceed toward a controlled soft launch, not a broad public launch yet. The engine, rules data, online rooms and offline play look ready to test with real players. The highest-return work is the first game (a guided tutorial), saying plainly that "Balance-tested" means computer self-play, phones, accessibility, and docs that match what ships.

## Findings and where they went

| # | Finding | Priority | Outcome |
| --- | --- | --- | --- |
| 1 | www and http:// don't redirect | P1 | Done (S103; rechecked 30 Nov) |
| 2 | Cloudflare Web Analytics beacon despite the no-analytics policy | P1 | Done: the owner turned it off 30 Nov; no beacon in the page |
| 3 | No outside playtest yet | P1 | S29 (owner), task sheet from S104; D105 |
| 4 | Launch docs describe old gaps; CLAUDE.md calls 3-player "later" | P2 | S104 |
| 5 | Crawlers get a "needs JavaScript" page with no description | P2 | S109 |
| 6 | Arrow keys on the board (#96); screen-reader announcements; manual screen-reader pass | P2 | S108 |
| 7 | A reference is not a tutorial: add a guided first game | High value | S106 |
| 8 | Say what Balance-tested rests on (bot self-play, not human play), above all for 3-player | High value | S105, D100 |
| 9 | Explain 3-player beside the mode choice; make 2-player Standard the first choice | | S105 |
| 10 | Computer on phones: warm-up (#98), a time limit, the main-thread fallback, no double requests; Hard untested on phones | | S107, D101, D102 |
| 11 | A missing rate-limit binding is let through (`within()`); make it a deploy error | Defense in depth | S110, D103 |
| 12 | Unknown paths show the game (#97) | Low | S110 |
| 13 | Regression tests: rulesets, 3-player endings, reconnect, clocks, old records and links, offline update | | S110 |
| 14 | Manifest shortcuts (#99) | Low | Later, unchanged |
| 15 | Found by the chat, not the audit: Cloudflare's managed robots.txt blocks AI assistants as well as AI training crawlers, on chess9s.com and chessnines.com | | D104 (owner) |

Decisions D100 to D105 settle the open points (owner, 1 Dec 2026; D103 left to Claude). Steps S104 to S110 are in `docs/BUILD-PLAN.md`; S104 to S107 ship before testers are invited (D105).

## Live check, 30 Nov 2026 (project chat)

- `http://chess9s.com`, `https://www.chess9s.com` and `http://www.chess9s.com` answer 301 toward `https://chess9s.com/`; `http://www` takes two hops, which is fine.
- The home page has no analytics beacon (the owner turned Web Analytics off) and keeps its CSP.
- The home page HTML has a title and canonical link but no meta description; crawlers see the "needs JavaScript" line (S109).
- Both sites' robots.txt is Cloudflare's managed file: search engines allowed, AI training crawlers blocked, and AI assistants that fetch a page for a person (Claude-User, ChatGPT-User, Perplexity-User, Google-Agent) blocked too. D104 allows the assistants.

## Regression map (S110)

Every row names the tests that hold it. Test titles are quoted as written, so `grep` finds them. Rows marked **new** were written in S110; the rest already existed.

| Area | Test |
| --- | --- |
| Castling, promotion, check and checkmate under each listed ruleset | **New:** `packages/engine/src/rules/per-ruleset.test.ts` plays the same four positions under every current ruleset (the six presets and the rest of `rules/rulesets/`): "castling is offered exactly when castling.enabled says so", "a pawn on its last-but-one rank promotes to exactly the targets the ruleset lists", "check: the side in check may only answer it", "checkmate: a back-rank mate ends the game in a win for the mating side". The parameter-level tests stay: `rules/special-rules.test.ts` (castling), `moves/check.test.ts` (promotion, check), `fixtures/positions/check-mate.json`. |
| 3-player turn order and endings | `packages/engine/src/game/turns.test.ts`: "goes round the seats in order", "skips seats that are out (a captured King’s side in 3-player games)". `game/three.test.ts` runs every case of `fixtures/positions/three-player.json` (the end table). `game/three-games.test.ts`: "heavy-3p: the Dragon is out only once the four are captured and the Tail is in stone", "light-3p: the Tail is never checkmated; it turns to stone only with the Dragon out", "round-trips: saved as JSON and replayed, it gives the same game". Browser: `apps/web/scripts/e2e-3p.mjs`. |
| Reconnecting to a room | `packages/online/src/room.test.ts` "reconnects after a drop with backoff, joining again with the seat token", "does not reconnect when the seat was taken back elsewhere, and says so", "nudge reconnects now instead of waiting out the backoff". `apps/web/src/game/connection.test.ts` "a drop shows reconnecting, then replays the snapshot on the same position". `apps/web/src/game/roomController.test.ts` "plays the 80-move game through restarts and a reconnect, saving every move". `apps/worker/src/room.test.ts` "reconnecting". Browser: `apps/worker/scripts/e2e-browser.mjs` (a reload at move 40). |
| Clocks and running out of time | `packages/engine/src/game/timeout.test.ts` "flag fall", "the seat out of time loses", "is a draw when the other player could not checkmate with what it has left", "runs the seats of a 3-player game in turn, each with its own clock". `packages/engine/src/game/clock.test.ts` "the clock a snapshot brings". `apps/web/src/game/onlineClock.test.ts` "shows a seat that reconnects the time left now". `apps/web/src/GameClock.test.tsx`. Browser: `e2e-clock.mjs`, `e2e-browser-clock.mjs`. |
| Old game records and share links after a ruleset version change | **New:** `apps/web/src/game/oldVersions.test.ts`: for each archived version that has a lock (draft-3p 0.3.0, standard-3p 0.2.0 and 0.1.0, easy-3p 0.1.0) a record opens and replays to the same position and result, and a share link made from its settings opens the builder with the same settings; a record of a version kept without a lock (draft-3p 0.4.0, decision 0027) is refused in plain words, and an unknown version is refused as unknown. Older still: `packages/engine/src/game/three-games.test.ts` "covers every preset at its pre-S68 version, and Standard at its pre-S71 version" replays recorded games under their own versions. |
| Offline reload and an update waiting mid-game | `apps/web/src/offline/updates.test.ts` "a new version that finishes installing is ready, and waits", "a take-over the page did not ask for does not reload it (no reload mid-game)". `apps/web/src/offline/notices.test.tsx` "never during a game, and not before a new version is there", "a game is in progress from its first move (or resignation) until it ends". `apps/web/src/offline/build-sw.test.ts`. Browser: `apps/web/scripts/e2e-offline.mjs` (reload at move 40; an update that waits during a game). |

## Other S110 changes

- **D103.** `scripts/check-bindings.mjs` fails when `ROOM_LIMIT`, `SOCKET_LIMIT` or `INFO_LIMIT` is missing at the top level, in any `env.*`, or in `previews` of `wrangler.jsonc`. It runs first in `pnpm build`, which CI and the deploy run. Test: `scripts/check-bindings.test.ts`.
- **I47 / issue #97.** A path nothing answers shows a "Page not found" page with a link to the game, and puts `<meta name="robots" content="noindex">` in the head while it is shown. The host still answers 200 (the single-page fallback). Tests: `apps/web/src/chrome.test.tsx` "an unknown path is the not-found page".
