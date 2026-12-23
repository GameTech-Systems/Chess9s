// The computer's levels (owner note, 28 Nov 2026), and its seats in a 3-player game (S58,
// decision D59): the Dragon is the usual one, and at most two seats go to the computer so that a
// person is always playing. Levels are playing strength only, not rules:
//   Random  any legal move;
//   Easy    one move ahead (2 players: the search to depth 1; 3 players: the S58 greedy player);
//   Medium  the search to depth 2 (2 players only; a 3-player seat that has it plays Hard);
//   Hard    the search to depth 3 (3 players: played paranoid, S62).
// A 3-player seat offers Random, the greedy player (Easy) and Hard (D106, D107), under those names:
// the same word then means the same kind of player with two or three at the board. There is no
// Medium with three, because two moves ahead stops before the third seat has answered.
// Every search scores a checkmate above any material, the fastest first, and follows captures past
// its depth (quiescence), so from Easy up the computer takes a mate it sees and keeps its pieces
// out of reach of a capture it sees.
import { three, type GameState } from '@chess9s/engine';
import { canUndo, undo, type Model } from './session';

/** The computer's levels, weakest first, for 2- and 3-player games. */
export const LEVELS = ['Random', 'Easy', 'Medium', 'Hard'] as const;
export type Level = (typeof LEVELS)[number];

/**
 * The levels a 3-player computer seat offers (owner, 1 Dec 2026, D107): Random, the greedy player
 * and Hard. Depth 1 and 2 leave the seat before the Dragon lopsided, so they are not offered there.
 * The ids are the stored ones: 'Easy' in a 3-player game is the greedy player (S58).
 */
export const LEVELS_3P = ['Random', 'Easy', 'Hard'] as const;
export type Level3p = (typeof LEVELS_3P)[number];

/** What a 3-player seat's buttons say (owner, 23 Dec 2026: labels may change, levels stay). */
export const LEVEL_LABEL_3P: Record<Level3p, string> = {
  Random: 'Random',
  Easy: 'Easy',
  Hard: 'Hard',
};

/** What each 3-player level does, in plain words, for the game screen. */
export const LEVEL_HELP_3P: Record<Level3p, string> = {
  Random: 'plays any legal move',
  Easy: 'takes the best move it sees now, without looking at replies',
  Hard: 'looks three moves ahead, one for each seat, and is slower',
};

/** What each level does, in plain words, for the game screen. */
export const LEVEL_HELP: Record<Level, string> = {
  Random: 'any legal move',
  Easy: 'looks one move ahead: its own',
  Medium: 'looks two moves ahead: its own and your reply',
  Hard: 'looks three moves ahead: its own, your reply and its next, and is slower',
};

/** Level names kept by earlier versions (S62) and the levels they now are. */
const OLD_LEVELS: Record<string, Level> = { Greedy: 'Easy', Search: 'Medium' };

/** A level, including one an earlier version saved; undefined for anything else. */
export function asLevel(x: unknown): Level | undefined {
  if (LEVELS.includes(x as Level)) return x as Level;
  return typeof x === 'string' ? OLD_LEVELS[x] : undefined;
}

export const isLevel = (x: unknown): boolean => asLevel(x) !== undefined;

/** The 2-player computer's level until one is chosen: the strength it had before levels. */
export const DEFAULT_LEVEL_2P: Level = 'Medium';

/**
 * The 3-player level for `level`: Medium (the depth-2 search) is not offered there, so a game or
 * room saved with it plays as Hard; Random, Easy (the greedy player) and Hard stay as they are.
 */
export function forThreePlayer(level: Level): Level3p {
  return level === 'Medium' ? 'Hard' : level;
}

/**
 * A computer seat's level: as chosen, else the greedy player for the Dragon (owner, D59) and Hard
 * for the others (D107, provisional). Only the levels in LEVELS_3P are ever returned.
 */
export function levelOf(
  game: Pick<GameState, 'rules' | 'order'>,
  levels: Readonly<Record<string, Level>>,
  seat: string,
): Level {
  const chosen = levels[seat];
  if (chosen) return forThreePlayer(chosen);
  return three(game.rules, game.order).dragon === seat ? 'Easy' : 'Hard';
}

/** Most seats the computer may play. */
export const MAX_BOT_SEATS = 2;

export const canToggleBot = (bots: readonly string[], seat: string): boolean =>
  bots.includes(seat) || bots.length < MAX_BOT_SEATS;

/** The seats after `seat` is turned on or off; unchanged when a third would be turned on. */
export function toggleBot(bots: readonly string[], seat: string): string[] {
  if (bots.includes(seat)) return bots.filter((s) => s !== seat);
  return canToggleBot(bots, seat) ? [...bots, seat] : [...bots];
}

/** Take back the last move, and the computer seats' moves before it, to a person's turn. */
export function undoForHuman(model: Model, bots: readonly string[]): Model {
  let back = undo(model);
  while (canUndo(back) && bots.includes(back.game.turn)) back = undo(back);
  return back;
}

/**
 * The seat the board turns to when it follows the turn: the seat to move, or while a computer
 * seat moves, the person who moved last (the first person to move, at the start), so the board
 * does not spin for the computer's moves.
 */
export function followSeat(game: GameState, bots: readonly string[]): string {
  if (!bots.includes(game.turn)) return game.turn;
  for (let i = game.moves.length - 1; i >= 0; i--) {
    const side = game.moves[i]!.side;
    if (!bots.includes(side)) return side;
  }
  return game.order.find((s) => !bots.includes(s)) ?? game.turn;
}
