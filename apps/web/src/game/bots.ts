// The computer's levels (owner note, 28 Nov 2026), and its seats in a 3-player game (S58,
// decision D59): the Dragon is the usual one, and at most two seats go to the computer so that a
// person is always playing. Levels are playing strength only, not rules:
//   Random  any legal move;
//   Easy    one move ahead (2 players only; 3-player seats read it as Random);
//   Medium  the search to depth 2 (2 players only; 3-player seats read it as Hard);
//   Hard    the search to depth 3 (3 players: played paranoid, S62).
// A 3-player seat offers only Random and Hard (D106, D107).
// Every search scores a checkmate above any material, the fastest first, and follows captures past
// its depth (quiescence), so from Easy up the computer takes a mate it sees and keeps its pieces
// out of reach of a capture it sees.
import { three, type GameState } from '@chess9s/engine';
import { canUndo, undo, type Model } from './session';

/** The computer's levels, weakest first, for 2- and 3-player games. */
export const LEVELS = ['Random', 'Easy', 'Medium', 'Hard'] as const;
export type Level = (typeof LEVELS)[number];

/**
 * The levels a 3-player computer seat offers (owner, 1 Dec 2026, D106 and D107): Random and Hard.
 * Depth 1 and 2 leave the seat before the Dragon lopsided, so they are not offered there.
 */
export const LEVELS_3P = ['Random', 'Hard'] as const;

/** What each level does, in plain words, for the game screen. */
export const LEVEL_HELP: Record<Level, string> = {
  Random: 'any legal move',
  Easy: 'looks one move ahead',
  Medium: 'looks two moves ahead',
  Hard: 'looks three moves ahead and is slower',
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
 * The 3-player level nearest to `level`: Easy plays as Random and Medium as Hard, for a game or
 * room saved before 3-player seats offered only Random and Hard.
 */
export function forThreePlayer(level: Level): (typeof LEVELS_3P)[number] {
  return level === 'Random' || level === 'Easy' ? 'Random' : 'Hard';
}

/**
 * A computer seat's level: as chosen, else Random for the Dragon and Hard for the others (D107,
 * provisional: the nearest to the earlier Easy and Medium). Only Random and Hard are ever returned.
 */
export function levelOf(
  game: Pick<GameState, 'rules' | 'order'>,
  levels: Readonly<Record<string, Level>>,
  seat: string,
): Level {
  const chosen = levels[seat];
  if (chosen) return forThreePlayer(chosen);
  return three(game.rules, game.order).dragon === seat ? 'Random' : 'Hard';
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
