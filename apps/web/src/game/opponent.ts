// Who a local game is against, in one line: the page's subtitle, and the home page's list of games
// to continue.
import { LEVEL_LABEL_3P, forThreePlayer, type Level } from './bots';
import type { Mode } from './guest';

const title = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

export interface Opponents {
  players: 2 | 3;
  mode: Mode;
  /** 2-player games against the computer: its level, when known. */
  level?: Level | undefined;
  /** 3-player games: the seats the computer plays, each with its level when known. */
  bots?: { seat: string; level?: Level | undefined }[];
}

export function opponentLine({ players, mode, level, bots = [] }: Opponents): string {
  if (players === 2) {
    if (mode === 'hot-seat') return 'Two players, one screen';
    return level ? `Against the computer · ${level}` : 'Against the computer';
  }
  if (bots.length === 0) return 'Three players, one screen';
  const seats = bots.map(
    (b) => title(b.seat) + (b.level ? ` (${LEVEL_LABEL_3P[forThreePlayer(b.level)]})` : ''),
  );
  return `Three players · the computer plays ${seats.join(' and ')}`;
}
