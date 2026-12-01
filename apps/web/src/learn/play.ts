// What a tap does in a lesson: pick up the lesson's piece, put it on a marked square, or get a hint.
// The engine decides every rule: the squares marked are its legal moves for the piece, and the move
// is played by the same session code a game uses. A move that is legal but not the one asked for
// is not played; there is no penalty (S106).
import { click, fromGame, highlights, type Model } from '../game/session';
import type { Highlights } from '../board/view';
import { lessonGame, lessonMoves, type Lesson } from './lessons';

/** What the tap did, for the words beside the board. */
export type Note =
  /** The piece was picked up: its legal moves are marked. */
  | 'select'
  /** The move asked for was played. */
  | 'played'
  /** A legal move, but not the one this lesson asks for: nothing was played. */
  | 'hint'
  /** A square that is not marked: nothing was played. */
  | 'square'
  /** Another piece, or an empty square, tapped before the lesson's piece. */
  | 'piece'
  /** The lesson is already solved. */
  | 'done'
  /** The piece was put down, or nothing happened yet. */
  | 'none';

export interface Step {
  model: Model;
  note: Note;
}

/** A lesson's game, with nothing picked up. */
export const begin = (lesson: Lesson): Step => ({
  model: fromGame(lessonGame(lesson)),
  note: 'none',
});

/** The move asked for has been played. */
export const solved = (model: Model): boolean => model.game.moves.length > 0;

export function tap(lesson: Lesson, model: Model, at: string): Step {
  if (solved(model) || model.game.result.status !== 'ongoing') return { model, note: 'done' };
  const { from, goals } = lesson;
  if (at === from) {
    const next = click(model, at);
    return { model: next, note: next.selected ? 'select' : 'none' };
  }
  if (model.selected !== from) return { model, note: 'piece' };
  if (!lessonMoves(model.game, from).includes(at)) return { model, note: 'square' };
  if (!goals.includes(at)) return { model, note: 'hint' };
  return { model: click(model, at), note: 'played' };
}

/**
 * What the board shows: the picked-up piece's legal moves, the last move and any check, as in a
 * game. The keyboard reaches only the lesson's piece (and, once it is picked up, its marked
 * squares), so a first-time player cannot wander.
 */
export function lessonHighlights(lesson: Lesson, model: Model): Highlights {
  const shown = highlights(model);
  return { ...shown, movable: solved(model) ? [] : [lesson.from] };
}
