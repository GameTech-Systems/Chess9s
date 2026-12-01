import { describe, expect, it } from 'vitest';
import { highlights, fromGame } from '../game/session';
import { LESSONS, lessonGame, lessonMoves } from './lessons';
import { begin, lessonHighlights, tap, type Step } from './play';

const lesson = (i: number) => LESSONS[i]!;
const run = (i: number, taps: string[]): Step => {
  let step = begin(lesson(i));
  for (const at of taps) step = tap(lesson(i), step.model, at);
  return step;
};

describe('tapping in a lesson', () => {
  it('selects the lesson piece and marks the engine legal moves for it', () => {
    for (const [i, l] of LESSONS.entries()) {
      const step = run(i, [l.from]);
      expect(step.note).toBe('select');
      const marked = lessonHighlights(l, step.model).targets.map((t) => t.at);
      expect(marked.sort()).toEqual(lessonMoves(lessonGame(l), l.from).sort());
      expect(lessonHighlights(l, step.model).selected).toBe(l.from);
    }
  });

  it('plays the move asked for, and marks the lesson solved, for every lesson', () => {
    for (const [i, l] of LESSONS.entries()) {
      for (const goal of l.goals) {
        const step = run(i, [l.from, goal]);
        expect(step.note, `${l.id} ${goal}`).toBe('played');
        expect(step.model.game.moves).toHaveLength(1);
        expect(step.model.game.moves[0]).toMatchObject({ from: l.from, to: goal });
      }
    }
  });

  it('answers a legal move that is not the one asked for with a hint, and plays nothing', () => {
    const l = lesson(2); // The Dragon Head: b2 is legal, one square.
    const step = run(2, ['a1', 'b2']);
    expect(step.note).toBe('hint');
    expect(step.model.game.moves).toHaveLength(0);
    // The piece stays picked up, so the player tries again at once.
    expect(step.model.selected).toBe(l.from);
  });

  it('answers a square that is not marked with a hint, and plays nothing', () => {
    const step = run(0, ['e2', 'h7']);
    expect(step.note).toBe('square');
    expect(step.model.game.moves).toHaveLength(0);
  });

  it('answers another piece, tapped first, by naming the piece to move', () => {
    const step = run(0, ['d2']);
    expect(step.note).toBe('piece');
    expect(step.model.selected).toBeNull();
    expect(step.model.game.moves).toHaveLength(0);
  });

  it('tapping the picked-up piece again puts it down', () => {
    const step = run(0, ['e2', 'e2']);
    expect(step.model.selected).toBeNull();
  });

  it('plays nothing once the lesson is solved', () => {
    const solved = run(0, ['e2', 'e4']);
    const again = tap(lesson(0), solved.model, 'e4');
    expect(again.note).toBe('done');
    expect(again.model.game.moves).toHaveLength(1);
  });

  it('lets the keyboard reach only the lesson piece and its marked squares', () => {
    const step = begin(lesson(0));
    expect(lessonHighlights(lesson(0), step.model).movable).toEqual(['e2']);
    const picked = run(0, ['e2']);
    expect(lessonHighlights(lesson(0), picked.model).movable).toEqual(['e2']);
    // The engine's own highlights would offer every piece with a move.
    expect(highlights(fromGame(lessonGame(lesson(0)))).movable.length).toBeGreaterThan(1);
  });

  it('ends lesson 7 in checkmate', () => {
    const step = run(6, ['e8', 'e9']);
    expect(step.model.game.result).toMatchObject({ status: 'win', reason: 'checkmate' });
  });
});
