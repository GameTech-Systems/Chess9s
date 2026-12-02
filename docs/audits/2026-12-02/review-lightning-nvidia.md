# Outside audit of the S104 to S110 and S99 updates: Nemotron 3.5 Lightning on NVIDIA

Model: `nvidia/nemotron-3.5-lightning-30b-a3b`, through NVIDIA's API, 2 Dec 2026. It read the bundle in `bundle-manifest.md` (public repo files and measured facts only). Kept as it answered; Claude's verification of each finding is in SUMMARY.md.

# Audit Report: Chess Nines Updates (S104–S110)

**Verdict:** yes-with-fixes — ship to testers with the fixes below

### High severity (verified in bundle)

| # | Finding | File/Path | Severity |
|---|---------|-----------|----------|
| 1 | `role="status"` removed from game status line `<p>` in Game.tsx (~line 381); screen readers no longer announce turn/check status | `apps/web/src/Game.tsx` | High |
| 2 | `role="status"` removed from 3-player move notices in Game.tsx; screen readers no longer announce King captures/piece-to-stone events | `apps/web/src/Game.tsx` | High |
| 3 | `role="status"` removed from game status line `<p>` in OnlineRoom.tsx (~line 253); same issue for online games | `apps/web/src/OnlineRoom.tsx` | High |
| 4 | `role="status"` removed from 3-player move notices in OnlineRoom.tsx; same for online 3-player games | `apps/web/src/OnlineRoom.tsx` | High |
| 5 | robots.txt blocks AI assistants (ClaudeBot, GPTBot, ClaudeBot, etc.) contradicting decision D104 (1 Dec 2026) which states AI assistants such as Claude-User, ChatGPT-User, Perplexity-User, Google-Agent should be allowed | `live site robots.txt` | High |

### Medium severity (verified in bundle)

| # | Finding | File/Path | Severity |
|---|---------|-----------|----------|
| 6 | 3-player level labeling mismatch: `LEVEL_LABEL_3P.Easy = 'Medium'` but Easy level is the greedy player (S58); `forThreePlayer('Medium')` maps to `Hard`, creating confusion between label and behavior | `apps/web/src/game/bots.ts` | Medium |
| 7 | Lesson progress stored in localStorage via `store?.setItem('chess9s.learn')`; lost if storage cleared/private mode with no user warning | `apps/web/src/learn/progress.ts` | Medium |
| 8 | Board `focused` state in Board.tsx set via `onFocus` but never reset after moves; arrow key focus may stick to previous square | `apps/web/src/board/Board.tsx` | Medium |
| 9 | JSON-LD injected via `fillTemplate` in static/pages.tsx within CSP `script-src 'self'`; needs verification that `<script type="application/ld+json">` isn't blocked or causing CSP violation | `apps/web/src/static/pages.tsx` | Medium |
| 10 | Not-found page has `<meta name="robots" content="noindex">` but host answers 200; noindex only effective for JS-capable crawlers; non-JS crawlers see home page tags | `apps/web/src/App.tsx` | Medium |

### Low severity (verified in bundle)

| # | Finding | File/Path | Severity |
|---|---------|-----------|----------|
| 11 | Worker `inFlight`/`held` mechanism in botClient.ts: race conditions possible with rapid move requests or if worker fails mid-search | `apps/web/src/game/botClient.ts` | Low |
| 12 | Check-dist.mjs new build check for inline scripts/styles in static pages; may cause unexpected build failures if static page generation produces unexpected inline content | `scripts/check-dist.mjs` | Low |
| 13 | RulesPage.tsx `SELF_PLAY_NOTES` fairness data is owner-written and unverified for rulesets without self-play runs | `apps/web/src/RulesPage.tsx` | Low |
| 14 | Learn/lessons.ts: 7 lessons hardcoded to current engine; rule changes could render lessons invalid or impossible | `apps/web/src/learn/lessons.ts` | Low |
| 15 | RulePicker.tsx `ThreePlayerExplainer` board has `onSquareClick` handlers but `aria-hidden="true"` — interactive only with JS, consistent with app design but worth noting | `apps/web/src/RulePicker.tsx` | Low |

### 3 things to do first

1. **Restore `role="status"` on game status lines or verify Announcer LiveRegion fully replaces them** — in `Game.tsx` and `OnlineRoom.tsx`, the removal of `role="status"` from status lines and 3-player move notices risks losing screen-reader announcements of turn/check status. Either restore the attribute or add test coverage confirming the Announcer covers all state changes where the old `role="status"` was relied upon.

2. **Fix robots.txt to align with D104** — the live site's Cloudflare-managed robots.txt blocks AI assistants (ClaudeBot, GPTBot, etc.), contradicting decision D104 (1 Dec 2026) which explicitly allows Claude-User, ChatGPT-User, Perplexity-User, Google-Agent. Either update the Cloudflare setting per D104 or document the exception if the decision has changed.

3. **Clarify 3-player level labeling and add localStorage progress warning** — the `LEVEL_LABEL_3P` maps `Easy` → `'Medium'` while `Easy` is the greedy player, and `forThreePlayer('Medium')` maps to `Hard`; this labeling mismatch should be clarified in UI text. Also, `Learn/progress.ts` silently loses progress if browser storage is cleared/private; add a user-visible warning or persist to a more robust store.