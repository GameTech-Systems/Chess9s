import { describe, expect, it } from 'vitest';
import {
  attackMap,
  findMove,
  legalMoves,
  playMove,
  turnOptionsOf,
  type GameState,
} from '@chess9s/engine';
import { createRules, ruleset } from '../game/rules';
import { LESSONS, lessonGame, lessonMoves, piecesLeft, type Lesson } from './lessons';

const rules = createRules();

const asGame = (l: Lesson): GameState => lessonGame(l);

describe('the seven lessons', () => {
  it('are seven, with distinct ids, in the order of the plan', () => {
    expect(LESSONS).toHaveLength(7);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(7);
    expect(LESSONS.map((l) => l.title)).toEqual([
      'The board',
      'Open the Coast',
      'The Dragon Head',
      'The Sun and the Moon',
      'The Queen and the void',
      'The safe square',
      'Check and checkmate',
    ]);
  });

  it('play Standard (2-player), as the engine plays it', () => {
    const game = asGame(LESSONS[0]!);
    expect(game.ruleset.id).toBe('standard-2p');
    expect(game.ruleset.id).toBe(ruleset.id);
    expect(game.rules.players).toBe(2);
  });

  for (const [i, lesson] of LESSONS.entries()) {
    describe(`lesson ${i + 1}: ${lesson.title}`, () => {
      const game = asGame(lesson);

      it('starts from a position that is legal under Standard, with the learner to move', () => {
        expect(game.result.status).toBe('ongoing');
        expect(game.turn).toBe('light');
        // The engine accepts the position as a start and finds the learner's moves in it.
        expect(game.legal.length).toBeGreaterThan(0);
        // Each side has a King, and the learner's is not in check.
        const kings = Object.values(game.position).filter((p) => p.piece === 'king');
        expect(kings.map((k) => k.side).sort()).toEqual(['dark', 'light']);
        expect(game.inCheck).toBe(false);
        expect(piecesLeft(game)).toBeGreaterThan(0);
      });

      it('has a piece to move and a target move that is legal', () => {
        const piece = game.position[lesson.from];
        // Light's own piece, or the Dragon Tail, which either side may move.
        expect(['light', 'neutral']).toContain(piece?.side);
        expect(lesson.goals.length).toBeGreaterThan(0);
        for (const to of lesson.goals) {
          expect(findMove(game, lesson.from, to), `${lesson.from}-${to}`).toBeDefined();
        }
      });

      it('marks exactly the squares the engine allows that piece', () => {
        // Asked of the engine afresh, with the game's own turn options (the Coast, the Tail).
        const engine = legalMoves(rules, game.position, game.turn, turnOptionsOf(game))
          .filter((m) => m.from === lesson.from)
          .map((m) => m.to);
        expect(lessonMoves(game, lesson.from).sort()).toEqual([...new Set(engine)].sort());
        expect(engine.length).toBeGreaterThan(0);
      });

      it('shows plain words: one or two sentences of text, a task and a hint', () => {
        const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).filter(Boolean);
        expect(sentences(lesson.text).length).toBeLessThanOrEqual(2);
        for (const s of [lesson.text, lesson.task, lesson.hint, lesson.after]) {
          expect(s.length).toBeGreaterThan(10);
          expect(s).not.toMatch(/Ting Yang|candidate|experimental/i);
        }
      });
    });
  }

  it('lesson 1 names the Coast, the void, the Center and the Phoenix Nest', () => {
    const t = LESSONS[0]!.text;
    for (const word of ['Coast', 'void', 'Center', 'Phoenix Nest']) expect(t).toContain(word);
  });

  it('lesson 2: the Tail from a5 to e5 opens the Coast', () => {
    const l = LESSONS[1]!;
    const game = asGame(l);
    expect(game.coastOpen).toBe(false);
    expect(game.position['a5']?.piece).toBe('dragon-tail');
    expect(lessonMoves(game, 'a5')).toEqual(['e5']);
    expect(l.goals).toEqual(['e5']);
    const after = playMove(game, findMove(game, 'a5', 'e5')!);
    expect(after.coastOpen).toBe(true);
  });

  it('lesson 3: the Dragon Head slides on a diagonal, from a1', () => {
    const l = LESSONS[2]!;
    const game = asGame(l);
    expect(game.coastOpen).toBe(true);
    expect(game.position[l.from]?.piece).toBe('light-dragon-head');
    expect(lessonMoves(game, l.from).sort()).toEqual(['b2', 'c3', 'd4']);
    // The goals are a slide of more than one square.
    expect(l.goals.sort()).toEqual(['c3', 'd4']);
  });

  it('lesson 4: the Sun may go two squares straight ahead on its first move', () => {
    const l = LESSONS[3]!;
    const game = asGame(l);
    expect(game.position[l.from]?.piece).toBe('sun');
    expect(game.position[l.from]?.moved).not.toBe(true);
    expect(l.goals).toEqual(['a4']);
    expect(lessonMoves(game, l.from)).toContain('a3');
  });

  it('lesson 5: the Queen crosses the void only over an empty e5', () => {
    const l = LESSONS[4]!;
    const game = asGame(l);
    expect(game.position[l.from]?.piece).toBe('queen');
    const marked = lessonMoves(game, l.from);
    // She never stops on a void square or on e5, and crosses by the E file.
    for (const v of ['b5', 'c5', 'd5', 'e5', 'f5', 'g5', 'h5']) expect(marked).not.toContain(v);
    for (const to of l.goals) {
      expect(marked).toContain(to);
      expect(Number(to[1])).toBeGreaterThan(5);
    }
    expect(game.position['e5']).toBeUndefined();
    // A Dragon on e5 closes that crossing.
    const closed = lessonGame(l, { e5: { side: 'neutral', piece: 'dragon-tail' } });
    expect(lessonMoves(closed, l.from).some((to) => Number(to[1]) > 5)).toBe(false);
  });

  it('lesson 6: the pawn is safe on d6, though the Bishop attacks it', () => {
    const l = LESSONS[5]!;
    const game = asGame(l);
    expect(game.position[l.from]).toMatchObject({ piece: 'pawn', home: 'd2' });
    expect(l.goals).toEqual(['d6']);
    // The Bishop's attack on d6 is real ...
    expect(attackMap(rules, game.position, 'dark')).toContain('d6');
    // ... and the pawn there can't be captured.
    const after = playMove(game, findMove(game, 'd5', 'd6')!);
    expect(after.position['d6']?.piece).toBe('pawn');
    expect(after.legal.filter((m) => m.to === 'd6' || m.captureAt === 'd6')).toEqual([]);
    // The zone is what protects it: a pawn of another file on d6 would be taken.
    const other = lessonGame(
      l,
      { d5: null, d6: { side: 'light', piece: 'pawn', home: 'c2', moved: true } },
      'dark',
    );
    expect(other.legal.filter((m) => (m.captureAt ?? m.to) === 'd6').length).toBeGreaterThan(0);
  });

  it('lesson 7: the target move is checkmate, and the other Rook moves are not', () => {
    const l = LESSONS[6]!;
    const game = asGame(l);
    expect(l.goals).toEqual(['e9']);
    const mate = playMove(game, findMove(game, l.from, 'e9')!);
    expect(mate.result).toMatchObject({ status: 'win', winner: 'light', reason: 'checkmate' });
    for (const to of lessonMoves(game, l.from).filter((t) => t !== 'e9')) {
      const next = playMove(game, findMove(game, l.from, to)!);
      expect(next.result.status, `${l.from}-${to}`).toBe('ongoing');
    }
  });
});
