import { toNotation, type GameState, type GeneratedMove } from '@chess9s/engine';
import { computerMove } from './bot';
import type { BotRequest, BotResponse } from './bot.worker';
import type { Level } from './bots';

/** Asks for the computer's move without blocking the page; `cancel` drops a pending answer. */
export interface BotSearch {
  cancel: () => void;
}

/** Said beside the level where Hard cannot run in the background (S107, D102). */
export const HARD_REDUCED_NOTE =
  "Hard plays at Medium's strength here: this browser cannot think in the background.";

/** A search wanting an answer: from the worker, or on the page's thread if the worker fails. */
interface Pending {
  id: number;
  request: BotRequest;
  game: GameState;
  level: Level | undefined;
  finish: (move: string | undefined | 'sync') => void;
}

let worker: Worker | null | undefined;
let nextId = 0;
/** The one request the worker is working on (it may have been cancelled), and the newest one waiting for it. */
let inFlight: Pending | null = null;
let held: Pending | null = null;

function getWorker(): Worker | null {
  if (worker === undefined) {
    try {
      const made =
        typeof Worker === 'undefined'
          ? null
          : new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' });
      if (made) {
        made.addEventListener('message', (e) => onAnswer(e as MessageEvent<BotResponse>));
        made.addEventListener('error', onFailure);
      }
      worker = made;
    } catch {
      worker = null;
    }
  }
  return worker;
}

/**
 * Starts the computer's worker, so it has loaded by the time a move is wanted: called when a
 * computer game opens or a computer seat is picked (S107). True when the computer will think in
 * the background; false where there is no Web Worker.
 */
export function warmUp(): boolean {
  return getWorker() !== null;
}

/** Whether the computer thinks in the background here (starting the worker if it has not yet). */
export const hasWorker = (): boolean => getWorker() !== null;

/**
 * The level the computer really plays at: Hard plays at Medium's settings where there is no Web
 * Worker, so a slow search cannot freeze the page (D102).
 */
export const effectiveLevel = (level: Level | undefined): Level | undefined =>
  level === 'Hard' && !hasWorker() ? 'Medium' : level;

/** Whether `level` is Hard on a browser that cannot run it, for the notice that says so. */
export const hardReduced = (level: Level | undefined): boolean => level === 'Hard' && !hasWorker();

function send(): void {
  const w = worker;
  if (!w || inFlight || !held) return;
  inFlight = held;
  held = null;
  w.postMessage(inFlight.request);
}

function onAnswer(e: MessageEvent<BotResponse>): void {
  if (!inFlight || e.data.id !== inFlight.id) return;
  const done = inFlight;
  inFlight = null;
  done.finish(e.data.move);
  send();
}

/** The worker failed: every search still wanted goes on the page's thread, and later ones too. */
function onFailure(): void {
  worker = null;
  const wanted = [inFlight, held];
  inFlight = held = null;
  for (const p of wanted) p?.finish('sync');
}

/**
 * Finds the computer's move for `game` and calls `done` with it, at `level`. Uses a Web Worker,
 * one search at a time: a request made while the worker is busy (with one since cancelled, say)
 * waits for it, and only the newest waiting one is sent. Where there is no worker (tests, old
 * browsers) or it fails, it searches on the page's thread instead, and Hard plays at Medium's
 * settings there (D102).
 */
export function searchMove(
  game: GameState,
  done: (move: GeneratedMove | undefined) => void,
  level?: Level,
): BotSearch {
  let live = true;
  const sync = () => {
    if (live) {
      live = false;
      done(computerMove(game, Math.random, undefined, effectiveLevel(level)));
    }
  };
  const w = getWorker();
  if (!w) {
    sync();
    return { cancel: () => (live = false) };
  }
  const pending: Pending = {
    id: nextId++,
    game,
    level,
    request: {
      id: nextId - 1,
      ruleset: { ...game.ruleset, players: game.rules.players },
      moves: game.moves.map((m) => m.notation),
      ...(game.resignations.length > 0 && { resignations: game.resignations }),
      ...(level && { level }),
    },
    finish: (answer) => {
      if (answer === 'sync') return sync();
      if (!live) return;
      live = false;
      done(game.legal.find((m) => toNotation(m) === answer));
    },
  };
  held = pending;
  send();
  return {
    cancel: () => {
      live = false;
      if (held === pending) held = null;
    },
  };
}
