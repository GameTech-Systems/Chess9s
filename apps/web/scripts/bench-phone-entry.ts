// Bundled by bench-phone.mjs and loaded into the page: the computer's search, as the worker runs it.
import { computerReply, HARD_TIME_LIMIT_MS } from '../src/game/bot';
import { ruleset } from '../src/game/rules';

Object.assign(window, {
  bench: { computerReply, HARD_TIME_LIMIT_MS, ref: { id: ruleset.id, version: ruleset.version } },
});
