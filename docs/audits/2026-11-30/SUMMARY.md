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

## Regression map (filled in by S110)

| Area | Test |
| --- | --- |
| Castling, promotion, check and checkmate under each listed ruleset | |
| 3-player turn order and endings | |
| Reconnecting to a room | |
| Clocks and running out of time | |
| Old game records and share links after a ruleset version change | |
| Offline reload and an update waiting mid-game | |
