// What a screen reader is told during a game (S108, issue #50): the piece picked up, each move
// (the computer's too), check, checkmate, whose turn it is and the result, in plain words. Read
// from the game state; no rule is decided here.
import type { GameState, PlayedMove } from '@chess9s/engine';
import { statusLine } from './session';
import { noticeLines } from './threeText';

const title = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);
/** "dragon-head" as "Dragon Head". */
const name = (piece: string) => piece.split('-').map(title).join(' ');
/** "Light Dragon Head", said once: a piece named after its side does not repeat it. */
const named = (side: string, piece: string) =>
  name(piece.startsWith(`${side}-`) ? piece : `${side}-${piece}`);
/** "dragon-head" as "dragon head", inside a sentence. */
const plain = (piece: string) => piece.replace(/-/g, ' ');

/** "Light Knight on c1 picked up. It can reach 2 squares." `reach` is null when the move aid is off. */
export function pickedUpText(
  piece: { side: string; piece: string },
  at: string,
  reach: number | null,
): string {
  const head = `${named(piece.side, piece.piece)} on ${at} picked up.`;
  if (reach === null) return head;
  return `${head} It can reach ${reach} ${reach === 1 ? 'square' : 'squares'}.`;
}

/** A move as a short phrase: "Dark Knight c8 to d6", "..., capturing pawn", "..., promoting to queen". */
export function moveText(
  m: Pick<PlayedMove, 'side' | 'piece' | 'from' | 'to' | 'capture' | 'promotion' | 'castle'>,
): string {
  return [
    `${named(m.side, m.piece)} ${m.from} to ${m.to}`,
    m.capture !== undefined && `capturing ${plain(m.capture)}`,
    m.promotion !== undefined && `promoting to ${plain(m.promotion)}`,
    m.castle !== undefined && 'castling',
  ]
    .filter((part): part is string => part !== false)
    .join(', ');
}

/**
 * Whose move it is, and check; or how the game ended: "Dark to move. In check.", "Checkmate. Light
 * wins.". `me` is the seat of the person listening in an online game, which hears "Your move."
 */
export function turnText(game: GameState, me?: string): string {
  const parts = statusLine(game)
    .split(' · ')
    .map((part) => `${title(part)}.`);
  if (me !== undefined && game.result.status === 'ongoing' && game.turn === me) {
    parts.push('Your move.');
  }
  return parts.join(' ');
}

/** The notices a 3-player move leaves (a King taken, a piece turned to stone); 2-player games have none. */
const notices = (game: GameState): string[] => (game.rules.players === 3 ? noticeLines(game) : []);

/** The start of a new game. */
export const newGameText = (game: GameState, me?: string): string =>
  `New game. ${turnText(game, me)}`;

/**
 * What to say when the game changes from `prev` to `next`: the move just played with what it did
 * (a King taken, a piece turned to stone) and whose turn it is next; a move taken back; or a
 * resignation, an agreed draw or a flag that ends or moves the game on. Empty when nothing changed.
 */
export function announceChange(prev: GameState, next: GameState, me?: string): string {
  if (prev === next) return '';
  const before = prev.moves.length;
  const after = next.moves.length;
  if (after > before) {
    const last = next.moves[after - 1]!;
    return [`${moveText(last)}.`, ...notices(next), turnText(next, me)].join(' ');
  }
  if (after < before) {
    const taken = before - after;
    const what = taken === 1 ? 'Move taken back.' : `${taken} moves taken back.`;
    return `${what} ${turnText(next, me)}`;
  }
  if (
    prev.result.status !== next.result.status ||
    prev.turn !== next.turn ||
    JSON.stringify(prev.seats) !== JSON.stringify(next.seats)
  ) {
    return [...notices(next), turnText(next, me)].join(' ');
  }
  return '';
}
