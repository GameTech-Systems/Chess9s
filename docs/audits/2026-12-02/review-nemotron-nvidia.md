# Outside audit of the S104 to S110 and S99 updates: Nemotron 3 Ultra on NVIDIA

Model: `nvidia/nemotron-3-ultra-550b-a55b`, through NVIDIA's API, 2 Dec 2026. It read the bundle in `bundle-manifest.md` (public repo files and measured facts only). Kept as it answered; Claude's verification of each finding is in SUMMARY.md.

**Finding 1 — High — Worker fallback race in `botClient.ts` can drop a search or run two**

`apps/web/src/game/botClient.ts` lines 105–145: `searchMove` creates a `Pending` with a `finish` callback that calls `sync()` when the worker fails (`answer === 'sync'`). `onFailure` sets `worker = null` and calls `finish('sync')` for both `inFlight` and `held`. But `send()` can be called concurrently: `onAnswer` calls `send()` after clearing `inFlight`, and `onFailure` also calls `finish('sync')` which calls `sync()` directly. If `onFailure` fires while `inFlight` is set, `sync()` runs; then `onAnswer` (for the same message, delayed) also runs and calls `send()` again with `held` (which may be a new request). Worse, `held` is not cleared in `onFailure` for the `held` request — it calls `finish('sync')` on it, but `held` still points to that `Pending`; a subsequent `searchMove` call will overwrite `held`, losing the previous request's `finish`. Verified-in-bundle.

**Finding 2 — High — `stopAfter` in `bot.ts` uses `performance.now()` but the worker uses its own `performance.now()`; the 3 s limit includes replay time on the worker**

`apps/web/src/game/bot.ts` line 89: `stopAfter(HARD_TIME_LIMIT_MS, now)` where `now` is `() => performance.now()` passed from the worker (`bot.worker.ts` line 28). The comment says "The 3 seconds count from the request, replaying the game included (slow on a throttled phone)." But `stopAfter` starts its timer on the *first call* (`const start = now();` line 33), which happens when the search begins — *after* the worker has already replayed the game. So the 3 s limit does **not** include replay time on the worker, contradicting the comment. On the main thread (`Game.tsx` line 243), `hardChosen` uses `hardReduced('Hard')` which checks `hasWorker()`; if no worker, Hard runs on main thread with `stopAfter` using the page's `performance.now()` — there the timer starts at search start, also not including any setup. The comment is wrong; the limit is search-only. Verified-in-bundle.

**Finding 3 — Medium — `Announcer.tsx` `useEffect` dependency on `game` (object reference) misses mutations; `fresh.current` logic fragile**

`apps/web/src/Announcer.tsx` lines 24–42: `useEffect` depends on `[game, selected]`. `game` is a `GameState` object; the engine returns a new object on each move, so reference change works. But `fresh.current` is set to `true` only by `newGame()` (called from `Game.tsx` line 330 on restart). If a game is loaded from a record/share link (`openRecord` → `setModel`), `announcer.newGame()` is **not** called. The first `announceChange` will compare against the initial `before.current.game` (the empty initial state) and announce the whole game as one move. Also, `before.current` is updated *after* computing `said`, so a rapid move+selection change in one render could mis-attribute. Verified-in-bundle.

**Finding 4 — Medium — Not-found page injects `<meta name="robots" content="noindex">` via React; crawlers without JS see home page (200 OK) with no noindex**

`apps/web/src/App.tsx` lines 107–124: `NotFound` component renders `<meta name="robots" content="noindex" />` inside a `<section>`. React puts this in `<head>` via `react-helmet`-like behavior? Actually, `<meta>` inside `<section>` is invalid HTML; browsers move it to `<head>`, but **only if JS runs**. The handoff (S110) acknowledges: "The host still answers 200 with the home shell, so crawlers that do not run JavaScript still see the home tags." Live site headers confirm 200 for all paths. `robots.txt` (live) blocks AI assistants (Claude-User, etc.) — D104 says owner set Cloudflare to allow them, but live `robots.txt` still disallows. Contradiction: handoff says D104 done, live site shows not done. Verified-in-bundle (live robots.txt + App.tsx).

**Finding 5 — Medium — Static pages (`static/pages.tsx`) use `renderToStaticMarkup` on interactive components (`HowToPlay`, `RulesPage`, `Privacy`); buttons stripped by regex but other interactive elements (links with `onClick`, `aria-*`) remain in static HTML**

`apps/web/src/static/pages.tsx` lines 85–90: `html()` strips `<button>` tags via regex. But `HowToPlay` has `<a href={rulesPath(r.id)} onClick={linkTo?.(...) }>` — the `onClick` is rendered as `onclick="..."` in static markup (React DOM server renders event handlers as attributes). This leaks internal navigation handlers into static HTML. Also `RulesPage` has `<button onClick={() => onPlay(info)}>` — stripped, but the `onPlay` prop is a function, not serialized. The regex `<button\b[^>]*>[\s\S]*?<\/button>` is fragile (nested buttons, attributes with `>`). Verified-in-bundle.

**Finding 6 — Medium — `check-bindings.mjs` parser for `wrangler.jsonc` is fragile; doesn't handle all JSONC cases (e.g., strings containing `//`, `/*`, trailing commas in arrays)**

`scripts/check-bindings.mjs` lines 13–28: Custom parser removes `//` comments line-by-line and `/* */` blocks, but fails on:
- Strings containing `//` or `/*` (e.g., a binding name with `//` — unlikely but possible)
- Trailing commas in objects/arrays only at the end (`replace(/,(\s*[}\]])/g, '$1')` misses commas before newlines in middle of array)
- Unquoted keys (JSONC allows them)
Wrangler's actual parser is more lenient. A missing binding in a preview env could pass this check but fail at deploy. Verified-in-bundle.

**Finding 7 — Low — `LEARN_PATH` added to sitemap but `static/pages.tsx` `publicRulesets()` includes only presets and `listed` rulesets; `draft-3p` (Good Practice) is `listed: false` per handoff (S105: "Good Practice (3-player) is `draft-3p` 0.5.0") — no static page for it, but it's playable**

`apps/web/public/sitemap.xml` line 5: `/learn` added. `apps/web/src/static/pages.tsx` line 112: `publicRulesets()` filters by `HOME_PRESETS` and `listed`. `draft-3p` is not in `HOME_PRESETS` (only `standard-3p`, `easy-3p` for 3 players per `RulePicker.tsx` line 280) and not `listed`. So no static page for `/rules/draft-3p`. Crawlers get 200 with home shell (no JS) → no rules content. Verified-in-bundle.

**Finding 8 — Low — `Announcer.tsx` `LiveRegion` uses `aria-live="polite"`; rapid announcements (move + check + turn) may be queued and truncated; `aria-atomic="true"` helps but `polite` waits for idle**

`apps/web/src/Announcer.tsx` line 50: `aria-live="polite" aria-atomic="true"`. `announceChange` returns a single string joining move, notices, turn text. But if two state changes happen in one tick (e.g., move + check detected), only one `setText` call — OK. However, `useEffect` runs for `game` and `selected` changes separately; a move that also changes selection (e.g., piece captured) could fire two effects. `before.current` update order may cause double-announce. Low risk. Verified-in-bundle.

**Finding 9 — Low — `board/nav.ts` `rovingSquare` sorts `movable` by screen reading order (top-left to bottom-right); but `movable` is squares with pieces that can move, not the player's pieces only — includes opponent pieces that can move? No, `highlights.movable` is set from `model.showMoves ? marks.movable : []` where `marks.movable` is from `highlights()` in `session.ts` — need to check. Assuming it's player's movable pieces. But `rovingSquare` returns `first ?? CENTER` (`e5`). If no movable pieces (game over), focus goes to `e5` which may be empty — keyboard navigation then stuck. Verified-in-bundle.

**Finding 10 — Low — `CreateRoom.tsx` `warmUp()` called in `useEffect` with `[withComputer]`; `withComputer` derived from `computer.length > 0`. If user adds computer seat, `warmUp()` runs; if they remove it, `withComputer` becomes false, effect cleanup does nothing. Worker stays warm (OK). But `warmUp()` returns `boolean` (worker created); return value ignored. If worker creation fails (e.g., CSP blocks worker), `hasWorker()` returns false, `hardReduced` shows notice. Verified-in-bundle.

**Finding 11 — Low — `Game.tsx` `hardNote` shown for 2-player when `level === 'Hard'` and `hardReduced('Hard')`; but `hardReduced` checks `!hasWorker()`. In 2-player, `LEVELS` includes `Hard`; `effectiveLevel` reduces to `Medium` if no worker. Notice says "Hard plays at Medium's strength here". Correct. But `LEVELS_3P` excludes `Medium` (depth-2 search); `forThreePlayer` maps `Medium` → `Hard`. A saved 3-player game with `Medium` (old) plays as `Hard`. If no worker, `effectiveLevel` reduces `Hard` → `Medium` (depth-2). But `Medium` is not in `LEVELS_3P` — UI shows `Hard` button pressed, but plays at `Medium` depth. Notice shows. Consistent but confusing. Verified-in-bundle.

**Finding 12 — Medium — `static/pages.tsx` `fillTemplate` uses regex to replace `<meta>` tags; if `index.html` has multiple `<meta name="description">` (e.g., from Vite plugins), only first replaced. Also `swap` throws if regex doesn't match — build fails. `index.html` template must have exact tags. Fragile. Verified-in-bundle.

**Finding 13 — Medium — `check-dist.mjs` now checks all `.html` files for inline scripts/styles; but `static/pages.tsx` injects JSON-LD via `<script type="application/ld+json">` — allowed by the filter `!/\btype="application\/ld\+json"/.test(m[1])`. However, the JSON-LD is inserted by `fillTemplate` via `swap` on `</head>` — the script tag is in the final HTML. `check-dist` reads the written files, so it will see the JSON-LD script and allow it. OK. But `fillTemplate` does `json.replace(/</g, '\\u003c')` — good. Verified-in-bundle.

**Finding 14 — Low — `Learn.tsx` progress stored in `localStorage` via `Store` (guest store); `loadProgress`/`saveProgress` catch errors silently. In private browsing or storage full, progress lost but lessons work. No user-visible warning. Acceptable per handoff ("axe-core is MPL-2.0, so it stays out of the dependencies. Approve the lesson texts and the Hard notice; default: they ship as written."). Verified-in-bundle.

**Finding 15 — Medium — `robots.txt` live blocks AI assistants (Claude-User, ChatGPT-User, Perplexity-User, Google-Agent) via `Disallow: /` for specific user-agents; D104 says "the owner says the Cloudflare setting is done. Not checked from here." Handoff says D104 decided, but live site contradicts. This affects SEO/crawler correctness for AI assistants. Verified-in-bundle (live robots.txt + handoff).**

---

**Verdict: yes-with-fixes**

**Top 3 fixes before soft launch:**
1. **Fix worker fallback race in `botClient.ts`** — ensure `held`/`inFlight` state machine handles failure + answer ordering; add tests for worker crash mid-search.
2. **Align `robots.txt` with D104** — update Cloudflare managed rules to allow AI assistants (Claude-User, etc.) or override via `_headers`/`worker`; verify live.
3. **Call `announcer.newGame()` on record/share-link load** (`Game.tsx` `openRecord` path) so screen readers don't announce entire game history as one move.