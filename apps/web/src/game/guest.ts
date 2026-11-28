// Guest play: the game in progress is kept in the browser (no account). Only the ruleset id and
// version (and a custom ruleset's full overrides), the mode and the moves are stored; a load replays them through the engine, so a saved
// game can never hold an illegal position.
import {
  endedBy,
  playMove,
  replayResignations,
  toNotation,
  type GameResult,
  type GameState,
  type MoveRules,
  type Resignation,
} from '@chess9s/engine';
import { MAX_BOT_SEATS, asLevel, type Level } from './bots';
import { newModel } from './session';
import { same, type RulesetInfo } from './rules';
import { timedFromSaved, timedToSaved, type Timed } from './timed';

export type Mode = 'hot-seat' | 'computer';

/** The part of `Storage` used here. */
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Guest {
  game: GameState;
  mode: Mode;
  /** 3-player games: the seats the computer plays (S58); none or absent for hot-seat. */
  bots?: string[];
  /** 3-player games: a level chosen for a computer seat (S62); seats without one play the default. */
  levels?: Record<string, Level>;
  /** 2-player games against the computer: the side the person plays (owner note, 28 Nov 2026). */
  side?: string;
  /** 2-player games against the computer: its level. */
  level?: Level;
  /** The clock, when a time control was chosen (S65); it comes back paused. */
  timed?: Timed;
}

const KEY = 'chess9s.guest';

/** `now` is when the clock is read for the save, in the same units the clock runs on. */
export function saveGuest(
  store: Store,
  { game, mode, bots, levels, side, level, timed }: Guest,
  now = Date.now(),
): void {
  try {
    const { id, version, overrides } = game.ruleset;
    const moves = game.moves.map((m) => m.notation);
    store.setItem(
      KEY,
      JSON.stringify({
        v: 1,
        ruleset: id,
        version,
        ...(overrides && { overrides }),
        mode,
        ...(bots && bots.length > 0 && { bots }),
        ...(levels && Object.keys(levels).length > 0 && { levels }),
        ...(side && { side }),
        ...(level && { level }),
        moves,
        ...(game.resignations.length > 0 && { resignations: game.resignations }),
        ...(timed && { timed: timedToSaved(timed, now) }),
        // Running out of time in a 2-player game is not a move: the result is kept as it is.
        ...(endedByTime(game) && { result: game.result }),
      }),
    );
  } catch {
    // Storage blocked or full: the game goes on, just not kept.
  }
}

const endedByTime = ({ result, rules }: GameState): boolean =>
  rules.players === 2 &&
  ((result.status === 'win' && result.reason === 'timeout') ||
    (result.status === 'draw' && result.reason === 'timeout-insufficient-material'));

/** The ruleset id of the game kept in this browser, or null: the home page opens on its player count. */
export function savedRulesetId(store: Store | null | undefined): string | null {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Record<string, unknown>;
    return typeof saved.ruleset === 'string' ? saved.ruleset : null;
  } catch {
    return null;
  }
}

export function clearGuest(store: Store): void {
  try {
    store.removeItem(KEY);
  } catch {
    // Nothing to do.
  }
}

/**
 * The saved game for this exact ruleset version (and, for a custom ruleset, these exact
 * overrides), or null when none or it does not replay.
 */
export function loadGuest(
  store: Store,
  rules: MoveRules,
  info: Pick<RulesetInfo, 'id' | 'version' | 'overrides'>,
): Guest | null {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Record<string, unknown>;
    if (
      saved.v !== 1 ||
      saved.ruleset !== info.id ||
      saved.version !== info.version ||
      !same(saved.overrides ?? null, info.overrides ?? null) ||
      (saved.mode !== 'hot-seat' && saved.mode !== 'computer') ||
      !Array.isArray(saved.moves)
    ) {
      return null;
    }
    // 3-player resignations (S67): each made after so many moves, replayed in its place.
    const resigned = (saved.resignations ?? []) as Resignation[];
    if (!Array.isArray(resigned)) return null;
    let { game } = newModel(rules, info);
    game = replayResignations(game, resigned);
    for (const notation of saved.moves) {
      const move = game.legal.find((m) => toNotation(m) === notation);
      if (!move) return null;
      game = replayResignations(playMove(game, move), resigned);
    }
    if (!same(resigned, game.resignations)) return null;
    if (saved.result !== undefined) {
      const ended = endedBy(game, saved.result as GameResult);
      if (!ended) return null;
      game = ended;
    }
    // The computer's seats: seats of this game, at most two, and only in 3-player games.
    const seats = Array.isArray(saved.bots) ? (saved.bots as unknown[]) : [];
    const bots =
      rules.players === 3 &&
      seats.length <= MAX_BOT_SEATS &&
      seats.every((s) => typeof s === 'string' && game.order.includes(s))
        ? (seats as string[])
        : [];
    // Their levels: known levels for seats of this game; anything else is dropped.
    // Greedy and Search, as earlier versions saved them, come back as Easy and Medium.
    const levels: Record<string, Level> = {};
    if (rules.players === 3 && typeof saved.levels === 'object' && saved.levels !== null) {
      for (const [seat, saved3] of Object.entries(saved.levels as Record<string, unknown>)) {
        const level = asLevel(saved3);
        if (game.order.includes(seat) && level) levels[seat] = level;
      }
    }
    // A 2-player game's side and level against the computer: a side of this game, a known level.
    const side =
      rules.players === 2 && typeof saved.side === 'string' && game.order.includes(saved.side)
        ? saved.side
        : undefined;
    const level = rules.players === 2 ? asLevel(saved.level) : undefined;
    // A clock that does not fit the game is dropped; the game is kept.
    const timed = saved.timed === undefined ? null : timedFromSaved(saved.timed, game);
    return {
      game,
      mode: saved.mode,
      ...(bots.length > 0 && { bots }),
      ...(Object.keys(levels).length > 0 && { levels }),
      ...(side && { side }),
      ...(level && { level }),
      ...(timed && { timed }),
    };
  } catch {
    return null;
  }
}
