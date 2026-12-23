import { describe, expect, it } from 'vitest';
import { playMove, toNotation } from '@chess9s/engine';
import { beginPuzzle, matingMoves, PUZZLES, puzzleGame, tapPuzzle } from './puzzles';

describe('the checkmate puzzles', () => {
  it('have distinct ids', () => {
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(PUZZLES.length);
  });

  for (const puzzle of PUZZLES) {
    describe(puzzle.title, () => {
      const game = puzzleGame(puzzle);

      it('is a fair position: light to move, no King in check, no checkmate in one', () => {
        expect(game.result.status).toBe('ongoing');
        expect(game.turn).toBe('light');
        expect(game.inCheck).toBe(false);
        expect(matingMoves(game)).toEqual([]);
      });

      it('has exactly one first move that checkmates next, whatever dark answers', () => {
        const keys = game.legal.filter((m) => {
          const after = playMove(game, m);
          return (
            after.result.status === 'ongoing' &&
            after.legal.every((reply) => matingMoves(playMove(after, reply)).length > 0)
          );
        });
        expect(keys.map(toNotation)).toEqual([puzzle.key]);
      });

      it('can be played through to checkmate, and refuses the wrong moves', () => {
        const [from, to] = puzzle.key.split('-') as [string, string];
        const start = beginPuzzle(puzzle).model;
        const wrong = game.legal.find((m) => toNotation(m) !== puzzle.key && m.piece !== 'pawn')!;
        const tried = tapPuzzle(puzzle, tapPuzzle(puzzle, start, wrong.from).model, wrong.to);
        expect(tried.note).toBe('wrong');
        expect(tried.model.game.moves).toHaveLength(0);

        const picked = tapPuzzle(puzzle, tried.model, from);
        expect(picked.note).toBe('select');
        const first = tapPuzzle(puzzle, picked.model, to);
        expect(first.note).toBe('first');
        expect(first.model.game.moves).toHaveLength(2);
        expect(first.model.game.turn).toBe('light');

        const mate = matingMoves(first.model.game)[0]!;
        const mates = matingMoves(first.model.game).map(toNotation);
        const miss = first.model.game.legal.find((m) => !mates.includes(toNotation(m)))!;
        const missed = tapPuzzle(puzzle, tapPuzzle(puzzle, first.model, miss.from).model, miss.to);
        expect(missed.note).toBe('not-mate');
        const done = tapPuzzle(puzzle, tapPuzzle(puzzle, missed.model, mate.from).model, mate.to);
        expect(done.note).toBe('solved');
        expect(done.model.game.result).toMatchObject({ status: 'win', winner: 'light' });
      });
    });
  }
});
