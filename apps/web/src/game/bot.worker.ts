// Runs the computer's search off the page's thread, so the board stays responsive on a phone.
import type { Resignation } from '@chess9s/engine';
import { computerReply } from './bot';
import type { Level } from './bots';
import type { RulesetInfo } from './rules';

export interface BotRequest {
  id: number;
  /** `players` tells a custom ruleset's overrides which game they are for (S64). */
  ruleset: Pick<RulesetInfo, 'id' | 'version' | 'overrides'> & { players?: 2 | 3 };
  moves: string[];
  /** 3-player games with a resignation in them: where each was made (S63). */
  resignations?: Resignation[];
  /** The level of the side to move (S62; 2-player games too since 28 Nov 2026). */
  level?: Level;
}

export interface BotResponse {
  id: number;
  move: string | undefined;
}

self.onmessage = (e: MessageEvent<BotRequest>) => {
  const { id, ruleset, moves, level, resignations } = e.data;
  const reply: BotResponse = {
    id,
    // Hard stops after 3 seconds at its best move so far (S107, D101): the clock is the worker's.
    move: computerReply(ruleset, moves, Math.random, undefined, level, resignations, () =>
      performance.now(),
    ),
  };
  self.postMessage(reply);
};
