# Outside audit of the updates since 30 Nov, 2 Dec 2026

Scope: S104 to S110 and S99 (the tutorial, board arrow keys and announcements, 3-player computer levels, phone computer-player limits, static pages, not-found page, binding check, regression tests), as shipped to `main` and as live on chess9s.com.

## What was run
| Reading | How | Result |
|---|---|---|
| Nemotron 3 Ultra | OpenRouter free tier | `review-nemotron-openrouter.md`: 15 findings, "yes-with-fixes" |
| Nemotron 3 Ultra | NVIDIA API, third attempt | `review-nemotron-nvidia.md`: 15 findings, "yes-with-fixes" |
| Nemotron 3.5 Lightning | NVIDIA API and OpenRouter free tier | `review-lightning-nvidia.md`, `review-lightning-openrouter.md`: 15 and 10 findings. Both ran out of tokens at 8,000 (all spent on reasoning) and were rerun at 30,000 |
| Not obtained | Kimi K3.1 Pro (NVIDIA, 529), Mistral Large 4 and GLM 5.3 Flash (NVIDIA, 502), Gemma 4 31B (OpenRouter free, 429) | Four attempts each for Kimi, Gemma and the first Nemotron run; one for Mistral and GLM. Upstream capacity, not the prompt |
| Claude's check | Each finding read against the code at `HEAD` and the live site | Below |

## Result
**No finding held up as a new defect.** Every model said "yes-with-fixes"; checked against the code and the live site, the fixes they named are either already known, already decided, or wrong. Of about 55 findings across the four reviews, the ones that came up more than once:

| Finding (models) | Verified | Outcome |
|---|---|---|
| `robots.txt` blocks Claude-User, ChatGPT-User and the other assistants, against D104 (all four; one called it High) | **No.** The live file names none of Claude-User, ChatGPT-User, Perplexity-User, Google-Agent, OAI-SearchBot. It disallows only training and bulk crawlers (ClaudeBot, GPTBot, CCBot, Google-Extended and so on), as D104 leaves them. The models quoted lines that are not in the file | D104 is in effect on the live site. This closes the handoff line "not checked from here" |
| An unknown path answers 200, and `noindex` is set only by JavaScript (all four) | Yes | Already the handoff's open question (I47 follow-up). Default stays: leave as is |
| Hard computer level and the real screen reader are untested on real devices (one) | Yes, it is in the handoff | Already listed under "Not checked" and for S29 |
| JSON-LD is blocked by `script-src 'self'` (two) | **No.** A `type="application/ld+json"` block is data, not executed, so the script policy does not apply; `check-dist` allows it on purpose | None |
| Hard on the page's thread has no time limit (one) | **No.** Without a worker, Hard plays at Medium's settings (D102, `effectiveLevel`), and the notice says so | None |
| The 3 s limit leaves out replay time, against its comment (one) | **No.** `stopAfter` is created in `computerReply` before the replay | None |
| Arrow keys scroll the page: no `preventDefault` (one, High) | **No.** `arrow()` calls `e.preventDefault()` (`Board.tsx` line 140) | None |
| `role="status"` was dropped, so status is no longer announced (one, High) | **No.** It was replaced on purpose by one `LiveRegion` fed by `useAnnouncer` (S108); the live region repeats the visible notices, and the browser scripts find status text with `p.status` and `.notice` | None |
| Opening a record file announces the whole game as one move (one) | **No.** Opening one remounts `Game` (`key` includes the record), so the announcer starts fresh | None |
| `onclick` leaks into the static pages; no static page for `draft-3p`; wrangler parser mishandles `\\"` (several) | **No.** `renderToStaticMarkup` writes no handlers; `/rules/draft-3p` is in the sitemap; the parser skips an escaped pair correctly | None |
| Worker `inFlight`/`held` race on failure (three) | **No.** `onFailure` finishes both and clears them; a late answer finds `inFlight` null and is ignored | None |
| No meta description on the home page (one) | **No.** The live home page has one | None |

Left as low notes, not defects: `Learn` progress lives only in the browser's storage and is lost silently when storage is cleared or blocked (the lessons still work; a feature, not a fault); the lesson texts await the owner's approval (already in the handoff); `check-bindings` checks that the three bindings exist, not their values (their limits are set where the bindings are, and the Worker's own tests cover what they do).

## Reading the reviews
The two Nemotron 3 Ultra runs were the more careful. Both models were given a diff and not the whole repo, and several findings came from reading a hunk without the file around it (the replay comment, the fallback, the announcer's remount). Treat "Verified-in-bundle" on any of them as a claim to check, not a result. The one thing every reviewer agreed on, the robots.txt contradiction, was the one a single `curl | grep` shows to be wrong.

## What the owner needs
Nothing new. The decisions and gaps they restate are already in `docs/HANDOFF.md`. Soft launch can go ahead on this audit's evidence.
