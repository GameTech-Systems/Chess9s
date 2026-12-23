// Guest play: each ruleset's game in progress is kept in the browser (no account). Only the ruleset id and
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

/**
 * The game last opened is kept under KEY. When a game on another ruleset takes that place, the one
 * there moves to its own key, `chess9s.guest.<ruleset id>`, so each ruleset keeps its game.
 */
const KEY = 'chess9s.guest';
const keyOf = (id: string) => `${KEY}.${id}`;

/** A stored game's fields, or null for anything that is not one. */
function parsed(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const saved: unknown = JSON.parse(raw);
    return typeof saved === 'object' && saved !== null && !Array.isArray(saved)
      ? (saved as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Where this ruleset's game is kept, and its text; null when it has none. */
function slotOf(store: Store, id: string): { key: string; raw: string } | null {
  for (const key of [KEY, keyOf(id)]) {
    const raw = store.getItem(key);
    if (raw && parsed(raw)?.ruleset === id) return { key, raw };
  }
  return null;
}

/** `now` is when the clock is read for the save, in the same units the clock runs on. */
export function saveGuest(
  store: Store,
  { game, mode, bots, levels, side, level, timed }: Guest,
  now = Date.now(),
): void {
  try {
    const { id, version, overrides } = game.ruleset;
    const moves = game.moves.map((m) => m.notation);
    // Another ruleset's game steps aside; one with nothing played is not worth keeping.
    const there = store.getItem(KEY);
    const other = parsed(there);
    if (there && typeof other?.ruleset === 'string' && other.ruleset !== id && begun(other)) {
      store.setItem(keyOf(other.ruleset), there);
    }
    store.removeItem(keyOf(id));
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
        // For the home page's list of games to continue, which does not replay the moves.
        ...(game.result.status !== 'ongoing' && { over: true }),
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

const begun = (saved: Record<string, unknown>): boolean =>
  [saved.moves, saved.resignations].some((list) => Array.isArray(list) && list.length > 0);

/** The ruleset id of the game last opened in this browser, or null: the home page opens on its player count. */
export function savedRulesetId(store: Store | null | undefined): string | null {
  try {
    const id = parsed(store?.getItem(KEY) ?? null)?.ruleset;
    return typeof id === 'string' ? id : null;
  } catch {
    return null;
  }
}

/** A game in progress, as the home page offers it. */
export interface Unfinished<R> {
  ruleset: R;
  moves: number;
  mode: Mode;
  /** 3-player games: the seats the computer plays. */
  bots: string[];
}

/** The games in progress kept for these rulesets (their exact version and overrides), the last opened first. */
export function unfinishedGames<R extends Pick<RulesetInfo, 'id' | 'version' | 'overrides'>>(
  store: Store | null | undefined,
  rulesets: readonly R[],
): Unfinished<R>[] {
  const latest = savedRulesetId(store);
  const found: Unfinished<R>[] = [];
  try {
    for (const ruleset of rulesets) {
      const saved = store && parsed(slotOf(store, ruleset.id)?.raw ?? null);
      if (!saved || !fits(saved, ruleset) || saved.over === true || saved.result !== undefined)
        continue;
      if (!begun(saved)) continue;
      found.push({
        ruleset,
        moves: (saved.moves as unknown[]).length,
        mode: saved.mode as Mode,
        bots: Array.isArray(saved.bots) ? saved.bots.filter((b) => typeof b === 'string') : [],
      });
    }
  } catch {
    // Storage blocked: nothing to continue.
  }
  return found.sort((a, b) => Number(b.ruleset.id === latest) - Number(a.ruleset.id === latest));
}

/** A stored game of this exact ruleset version and overrides. */
const fits = (
  saved: Record<string, unknown>,
  info: Pick<RulesetInfo, 'id' | 'version' | 'overrides'>,
): boolean =>
  saved.v === 1 &&
  saved.ruleset === info.id &&
  saved.version === info.version &&
  same(saved.overrides ?? null, info.overrides ?? null) &&
  (saved.mode === 'hot-seat' || saved.mode === 'computer') &&
  Array.isArray(saved.moves);

/** Forget the game kept for this ruleset; without an id, the game last opened. */
export function clearGuest(store: Store, id?: string): void {
  try {
    const key = id === undefined ? KEY : slotOf(store, id)?.key;
    if (key) store.removeItem(key);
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
    const saved = parsed(slotOf(store, info.id)?.raw ?? null);
    if (!saved || !fits(saved, info)) return null;
    // 3-player resignations (S67): each made after so many moves, replayed in its place.
    const resigned = (saved.resignations ?? []) as Resignation[];
    if (!Array.isArray(resigned)) return null;
    let { game } = newModel(rules, info);
    game = replayResignations(game, resigned);
    for (const notation of saved.moves as string[]) {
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
      mode: saved.mode as Mode,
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
