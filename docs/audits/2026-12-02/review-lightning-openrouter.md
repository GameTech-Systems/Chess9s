# Outside audit of the S104 to S110 and S99 updates: Nemotron 3.5 Lightning on OpenRouter

Model: `nvidia/nemotron-3.5-lightning:free`, through OpenRouter's free tier, 2 Dec 2026. It read the bundle in `bundle-manifest.md` (public repo files and measured facts only). Kept as it answered; Claude's verification of each finding is in SUMMARY.md.

# Audit of Chess Nines Updates (S104–S110)

**Verdict:** `yes-with-fixes` — The updates are largely ready for a soft launch with real testers, but three high-impact issues must be resolved before testers are invited.

---

## Findings (10 total)

### High severity

| # | Severity | Finding | File(s) | Key hunk/line |
|---|----------|---------|---------|---------------|
| 1 | **High** | **Arrow keys on board cause page scrolling** — The `onKeyDown` handler in `Board.tsx` does not call `e.preventDefault()` for arrow keys. When a tester presses an arrow key on the board, the browser scrolls the page instead of moving focus to the neighboring square. This is a critical accessibility bug that also breaks the roving-tab-stop pattern. | `apps/web/src/board/Board.tsx` | `onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSquareClick(at); } else arrow(e, at); }}` (diff) |
| 2 | **High** | **robots.txt contradicts D104** — The live `robots.txt` disallows `ClaudeBot`, `ChatGPTBot`, `PerplexityBot`, `Google-Extended` etc. (full list in bundle), but D104 (decided 1 Dec 2026) states AI assistants such as `Claude-User`, `ChatGPT-User`, `Perplexity-User`, `Google-Agent` should be allowed. The actual robots.txt blocks them, contradicting the documented decision. | Live `robots.txt` (bundle) / `docs/decisions/LEDGER-SNAPSHOT.md` D104 | Live check shows `User-agent: ClaudeBot` / `Disallow: /` etc.; D104 in ledger snapshot |
| 3 | **High** | **Hard computer level untested on real phones** — The handoff explicitly notes: "Not checked: Hard on real phones; lessons by touch; link previews on real sites; Safari, Firefox, a real screen reader (I50)." With a soft launch imminent, Hard's 3‑second time limit and worker fallback on phones is unvalidated. | Handoff (S99 section) | "Not checked: Hard on real phones" |

### Medium severity

| # | Severity | Finding | File(s) | Key hunk/line |
|---|----------|---------|---------|---------------|
| 4 | **Medium** | **Not‑found page serves `<meta name="robots" content="noindex">` with HTTP 200** — Crawlers that execute JavaScript could see noindex on a 200 response, potentially suppressing the page from indices. The design is intentional (crawlers without JS see the home page), but it is an SEO edge case. | `apps/web/src/App.tsx` (NotFound component) | `<meta name="robots" content="noindex" />` in NotFound; host answers 200 (I47) |
| 5 | **Medium** | **Live site home page lacks meta description in initial HTML** — The live check reports "The home page HTML has a title and canonical link but no meta description." Static pages generated at build time include `HOME_DESCRIPTION`, but the running SPA may not expose it until JS hydrates, creating an inconsistency for crawlers. | Live site / `apps/web/src/static/pages.tsx` | Live check: "no meta description"; static pages inject `HOME_DESCRIPTION` |
| 6 | **Medium** | **`warmUp()` called from three separate locations** — `CreateRoom.tsx`, `Game.tsx`, and `computerSeat.ts.start()` each call `warmUp()` in `useEffect`/`start`. While `getWorker()` caches the worker, multiple effect runs could create timing edges (e.g., worker not fully loaded when first move is wanted). | `apps/web/src/CreateRoom.tsx`, `apps/web/src/Game.tsx`, `apps/web/src/game/computerSeat.ts` | CreateRoom: `useEffect(() => { if (withComputer) warmUp(); }, [withComputer]);`; Game: same pattern; computerSeat: `warmUp(); // The worker loads while the room connects` |
| 7 | **Medium** | **e2e‑offline timing flake** — The handoff acknowledges: "e2e-offline.mjs failed once on 'the first move is announced' and passed on rerun: a timing flake." Not blocking but a known intermittent issue. | Handoff / `apps/web/scripts/e2e-offline.mjs` | Noted in S110 regression map |

### Low severity

| # | Severity | Finding | File(s) | Key hunk/line |
|---|----------|---------|---------|---------------|
| 8 | **Low** | **`learn/progress.ts` localStorage key unversioned beyond v1** — `KEY = 'chess9s.learn'` with only `saved.v !== 1` check. If lesson structure changes, saved progress could be silently ignored (returns `EMPTY`), but lessons still function without persistence. | `apps/web/src/learn/progress.ts` | `const KEY = 'chess9s.learn';`; `if (saved.v !== 1) return EMPTY;` |
| 9 | **Low** | **`check-bindings.mjs` validates only binding names, not values** — Script fails build if `ROOM_LIMIT`, `SOCKET_LIMIT`, or `INFO_LIMIT` is missing, but does not verify the binding values are valid/non‑zero. A present but zero‑value binding would pass. | `scripts/check-bindings.mjs` | `for (const need of REQUIRED) if (!names.has(need)) problems.push(...)` |
| 10 | **Low** | **Learn lesson texts marked "provisional until the owner approves"** — Handoff: "The texts are provisional until the owner approves them (S106 handoff)." No blocker, but texts may need final sign‑off before public exposure. | `apps/web/src/learn/lessons.ts` | Comment at top of file |

---

## 3 things to do first

1. **Fix arrow‑key `preventDefault()` in `Board.tsx`** — Add `e.preventDefault()` before `arrow(e, at)` in the `onKeyDown` handler. This is the highest‑risk bug; it breaks board navigation and accessibility.
2. **Resolve the robots.txt/D104 contradiction** — Either update `robots.txt` to allow the AI assistants named in D104 (`Claude-User`, `ChatGPT-User`, `Perplexity-User`, `Google-Agent`), or add a clear comment explaining why they are blocked despite the decision. The current robots.txt actively harms crawler visibility for the stated assistant policy.
3. **Test Hard level on real phones (or verify worker fallback)** — Validate that the 3‑second time limit and main‑thread fallback work on iOS/Safari and Android/WebView. The handoff flags this as "not checked"; a quick manual test on representative phones before inviting testers will surface show‑stopper issues early.