# The computer on phones: timing

2026-12-01 (S107, D101). Pixel 7 width (412 px), Chromium with the CPU throttled to 1x (none), 4x and 6x (Emulation.setCPUThrottlingRate). The computer plays Dark, who moves first, on the default ruleset; a quick Easy reply stands in for the person. Each cell is the time of the computer's first three moves, in milliseconds. Times are from the machine that ran it (a container with no GPU); a real phone is a tester task (docs/launch/tester-tasks.md).

## How long a move takes

Chromium cannot throttle a Web Worker (its DevTools protocol answers "only supported for pages, not workers"), so these run the worker's own code (`computerReply`, with the worker's clock for the Hard limit) on the throttled page thread. The code and the positions are the worker's; only the thread differs.

| Level | No throttle | 4x slower | 6x slower |
| --- | --- | --- | --- |
| Easy | 62 / 31 / 24 (max 62) | 76 / 76 / 77 (max 77) | 275 / 134 / 150 (max 275) |
| Medium | 79 / 72 / 122 (max 122) | 568 / 264 / 502 (max 568) | 1,561 / 509 / 691 (max 1,561) |
| Hard (no limit) | 432 / 747 / 526 (max 747) | 1,912 / 4,056 / 3,335 (max 4,056) | 3,516 / 5,917 / 4,906 (max 5,917) |
| Hard (3 s limit) | 313 / 636 / 505 (max 636) | 1,731 / 3,294 / 3,206 (max 3,294) | 3,045 / 3,159 / 3,083 (max 3,159) |

"Hard (no limit)" is the fixed 20,000-position budget that `pnpm sim` and `pnpm bench` keep (D59); "Hard (3 s limit)" is what the browser plays: at 3,000 ms it stops at its best move so far.

Without the limit, Hard takes more than 3 seconds a move at 4x, so D101 applies: browser play stops Hard at its best move so far after 3 seconds. With it, a move takes a little over 3 seconds at most (the clock is read every 256 positions, and a position finishes before the search stops).

## What the warm-up saves

Time from asking for an Easy move to its answer, in milliseconds (median of 5), with a real worker. Cold: the worker is started when the move is asked for (before S107). Warm: it was started when the game opened and has had 1.5 s to load. The page is throttled; the worker thread is not (see above), so on a phone the saving is larger than shown.

| | No throttle | 4x slower | 6x slower |
| --- | --- | --- | --- |
| Cold | 63 | 67 | 80 |
| Warm | 43 | 52 | 49 |
