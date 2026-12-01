import {
  bestMove,
  greedyMove,
  playMove,
  replayResignations,
  toNotation,
  type GameState,
  type Resignation,
  type GeneratedMove,
} from '@chess9s/engine';
import type { Level } from './bots';
import { createRulesFor, findRuleset, type RulesetInfo } from './rules';
import { newModel } from './session';

/** Positions the computer plays out per move at Easy: well under a second in a desktop browser. */
export const BOT_NODES = 800;

/**
 * How deep each searching level looks, in plies, and the most positions it plays out per move.
 * A depth the budget cuts short is dropped for the one before it (search.ts), so a phone never
 * waits long; the budgets let Medium and Hard finish their depth in almost every position
 * (docs/benchmarks).
 */
export const LEVEL_SEARCH: Record<Exclude<Level, 'Random'>, { depth: number; nodes: number }> = {
  Easy: { depth: 1, nodes: BOT_NODES },
  Medium: { depth: 2, nodes: 4_000 },
  Hard: { depth: 3, nodes: 20_000 },
};

/** Longest Hard thinks in the browser, in milliseconds (S107, D101); it then plays its best move so far. */
export const HARD_TIME_LIMIT_MS = 3_000;

/**
 * A `stop` function for the search (engine `SearchOptions.stop`) that turns true once `ms` have
 * passed on `now`, and stays true. It reads the clock only on the first call and every `every`th
 * call after, because the search asks before each position it plays out.
 */
export function stopAfter(ms: number, now: () => number, every = 256): () => boolean {
  const start = now();
  let calls = 0;
  let over = false;
  return () => {
    if (over) return true;
    if (++calls % every === 0) over = now() - start > ms;
    return over;
  };
}

/**
 * The computer's move at `level` (owner note, 28 Nov 2026): Random picks any legal move; the others
 * use the engine's search (negamax with alpha-beta over the selected ruleset, paranoid in 3-player
 * games, S62) to the level's depth, except Easy in 3-player games, which is the greedy player
 * (S58). Equally good moves are picked at random; `random` returns [0, 1). `nodes`, when given,
 * replaces the level's budget. `stop`, when given, ends the search early with its best move so
 * far (the browser's time limit on Hard); simulations and benchmarks leave it out, so their
 * results stay repeatable (D59, D101).
 */
export function computerMove(
  game: GameState,
  random: () => number = Math.random,
  nodes?: number,
  level: Level = 'Medium',
  stop?: () => boolean,
): GeneratedMove | undefined {
  if (game.result.status !== 'ongoing' || game.legal.length === 0) return undefined;
  if (level === 'Random') {
    return game.legal[Math.min(game.legal.length - 1, Math.floor(random() * game.legal.length))];
  }
  if (game.rules.players === 3 && level === 'Easy') return greedyMove(game, { random });
  const { depth, nodes: budget } = LEVEL_SEARCH[level];
  return bestMove(game, { depth, nodes: nodes ?? budget, random, ...(stop && { stop }) }).move;
}

/**
 * The computer's reply from a ruleset reference and the moves played so far (notations), as the Web
 * Worker gets them: a game state does not travel between threads, so the worker replays the moves
 * itself, and any resignations of a 3-player game (S63) where they were made. A custom ruleset
 * arrives with its overrides; a bundled one is found by id. Undefined when the ruleset is unknown,
 * a move or resignation does not replay, or the game has no move. Given a clock (`now`, in
 * milliseconds), Hard stops after HARD_TIME_LIMIT_MS at its best move so far (D101); the other
 * levels never read it.
 */
export function computerReply(
  ref: Pick<RulesetInfo, 'id' | 'version' | 'overrides'> & { players?: 2 | 3 },
  notations: string[],
  random: () => number = Math.random,
  nodes: number | undefined = undefined,
  level: Level = 'Medium',
  resignations: readonly Resignation[] = [],
  now?: () => number,
): string | undefined {
  const info = ref.overrides ? { ...ref, name: ref.id } : findRuleset(ref.id, ref.version);
  if (!info) return undefined;
  // The 3 seconds count from the request, replaying the game included (slow on a throttled phone).
  const stop = now && level === 'Hard' ? stopAfter(HARD_TIME_LIMIT_MS, now) : undefined;
  try {
    let { game } = newModel(createRulesFor(info), info);
    game = replayResignations(game, resignations);
    for (const notation of notations) {
      const move = game.legal.find((m) => toNotation(m) === notation);
      if (!move) return undefined;
      game = playMove(game, move);
      game = replayResignations(game, resignations);
    }
    if (game.resignations.length !== resignations.length) return undefined;
    const move = computerMove(game, random, nodes, level, stop);
    return move && toNotation(move);
  } catch {
    return undefined;
  }
}
