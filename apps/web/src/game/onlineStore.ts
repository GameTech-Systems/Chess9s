// Online play keeps one thing in the browser: for each room the player sits in, the seat and its
// secret token, so a reload or a drop can take the seat back (S53). Nothing else: no name, no
// address. An entry is removed when the room ends or expires (the server says so), and any entry
// older than a room can live is removed from storage by the next read. A load checks every entry's shape.
import { MAX_COMPUTER_SEATS, isRoomCode, isSeatToken } from '@chess9s/online/protocol';
import { asLevel, type Level } from './bots';
import type { Store } from './guest';

export const ONLINE_KEY = 'chess9s.online';
/** D53: a room is deleted after 7 days with no move at the latest; keep an entry a day longer. */
const KEEP_MS = 8 * 86_400_000;
const SIDE = /^[a-z][a-z0-9-]{0,31}$/;

export interface SavedSeat {
  seat: string;
  token: string;
  /** 3-seat rooms the player made with computer seats: those seats' tokens, by side (S63). */
  computer?: Record<string, string>;
  /** The level the player chose for each of those seats (owner note, 28 Nov 2026); kept here only. */
  levels?: Record<string, Level>;
}
interface Entry extends SavedSeat {
  /** When the seat was taken or last saved (ms since the epoch). */
  at: number;
}

/** The computer seats' tokens of an entry: a few sides with tokens, none of them the player's own. */
function computerTokens(value: unknown, own: string): Record<string, string> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const entries = Object.entries(value);
  const fine =
    entries.length >= 1 &&
    entries.length <= MAX_COMPUTER_SEATS &&
    entries.every(([side, token]) => SIDE.test(side) && side !== own && isSeatToken(token));
  return fine ? (value as Record<string, string>) : undefined;
}

/** The levels of an entry's computer seats: known levels for seats it has tokens for. */
function computerLevels(
  value: unknown,
  computer: Record<string, string> | undefined,
): Record<string, Level> | undefined {
  if (!computer || typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }
  const out: Record<string, Level> = {};
  for (const [side, saved] of Object.entries(value)) {
    const level = asLevel(saved);
    if (side in computer && level) out[side] = level;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Every well-formed, unexpired entry, by room code. Anything else in the key is dropped, and
 * written out of the browser at once (K3, S95), so the privacy page's "removed" holds without
 * waiting for the next save.
 */
function read(store: Store | null, now: number): Record<string, Entry> {
  if (!store) return {};
  let text: string | null;
  try {
    text = store.getItem(ONLINE_KEY);
  } catch {
    return {};
  }
  if (text === null) return {};
  const out = entries(text, now);
  if (out === null) write(store, {});
  else if (JSON.stringify({ v: 1, rooms: out }) !== text) write(store, out);
  return out ?? {};
}

/** The good entries of the key's text, or null when the text is not this version's record. */
function entries(text: string, now: number): Record<string, Entry> | null {
  let saved: unknown;
  try {
    saved = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof saved !== 'object' || saved === null) return null;
  const { v, rooms } = saved as { v?: unknown; rooms?: unknown };
  if (v !== 1 || typeof rooms !== 'object' || rooms === null) return null;
  const out: Record<string, Entry> = {};
  for (const [code, e] of Object.entries(rooms)) {
    const { seat, token, at, computer, levels } = (e ?? {}) as Partial<Entry> & {
      computer?: unknown;
      levels?: unknown;
    };
    if (
      isRoomCode(code) &&
      typeof seat === 'string' &&
      SIDE.test(seat) &&
      isSeatToken(token) &&
      typeof at === 'number' &&
      now - at < KEEP_MS
    ) {
      const kept = computerTokens(computer, seat);
      const chosen = computerLevels(levels, kept);
      out[code] = {
        seat,
        token,
        ...(kept && { computer: kept }),
        ...(chosen && { levels: chosen }),
        at,
      };
    }
  }
  return out;
}

function write(store: Store | null, rooms: Record<string, Entry>): void {
  if (!store) return;
  try {
    if (Object.keys(rooms).length === 0) store.removeItem(ONLINE_KEY);
    else store.setItem(ONLINE_KEY, JSON.stringify({ v: 1, rooms }));
  } catch {
    // Storage blocked or full: the game goes on, just not kept across a reload.
  }
}

/** The seat this browser holds in a room, or null. */
export function loadSeat(store: Store | null, code: string, now = Date.now()): SavedSeat | null {
  const e = read(store, now)[code];
  return e
    ? {
        seat: e.seat,
        token: e.token,
        ...(e.computer && { computer: e.computer }),
        ...(e.levels && { levels: e.levels }),
      }
    : null;
}

export function saveSeat(
  store: Store | null,
  code: string,
  seat: SavedSeat,
  now = Date.now(),
): void {
  write(store, {
    ...read(store, now),
    [code]: {
      seat: seat.seat,
      token: seat.token,
      ...(seat.computer && { computer: seat.computer }),
      ...(seat.computer && seat.levels && { levels: seat.levels }),
      at: now,
    },
  });
}

/** The room ended or expired: its entry goes. */
export function forgetSeat(store: Store | null, code: string, now = Date.now()): void {
  const rooms = read(store, now);
  delete rooms[code];
  write(store, rooms);
}
