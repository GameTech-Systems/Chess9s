// Regression map, row 1 (S110, audit 30 Nov 2026): castling, promotion, check and checkmate under
// every current ruleset (the six presets and the rest of rules/rulesets/), not only under the
// parameter fixtures of draft-2p. Each ruleset is loaded as the app loads it (`loadRules`), and the
// same four small positions are played under it. What a ruleset changes (castling.enabled,
// pawn.promotion.targets, the King's range) is read from its own data, never written here.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadRules, type RulesFiles } from './data';
import { newGame, playMove, type GameState } from '../game/game';
import { toNotation, type Position } from '../moves/generate';

const rulesDir = new URL('../../../../rules/', import.meta.url).pathname;
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) =>
    statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)],
  );
const files: RulesFiles = Object.fromEntries(
  walk(rulesDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => [relative(rulesDir, f), JSON.parse(readFileSync(f, 'utf8'))]),
);
const data = loadRules(files);
const ids = data.library.current.map((r) => r.id).sort();

const king = (side: string) => ({ piece: 'king', side });
const piece = (p: string, side: string) => ({ piece: p, side });

/** A game from a hand-made position, `light` to move unless said, under the ruleset's own rules. */
function from(id: string, pieces: Position, turn = 'light'): GameState {
  const rules = data.rules(id);
  return newGame(rules, { id, version: data.library.current.find((r) => r.id === id)!.version }, {
    position: pieces,
    turn,
    coastOpen: true,
  });
}
const names = (g: GameState) => g.legal.map(toNotation);

describe.each(ids)('%s', (id) => {
  const rules = data.rules(id);

  it('castling is offered exactly when castling.enabled says so', () => {
    const g = from(id, {
      f1: king('light'),
      b1: piece('rook', 'light'),
      i1: piece('rook', 'light'),
      f9: king('dark'),
    });
    const castles = names(g).filter((n) => n.includes('/'));
    expect(rules.values['castling.enabled'], id).toBeTypeOf('boolean');
    if (rules.values['castling.enabled']) {
      expect(castles).toContain('f1-d1/b1-e1');
      expect(castles).toContain('f1-h1/i1-g1');
      // Castling moves the King two squares and the Rook beside it, and the pieces are where
      // the notation says afterwards.
      const after = playMove(g, g.legal.find((m) => toNotation(m) === 'f1-h1/i1-g1')!);
      expect(after.position.h1).toMatchObject({ piece: 'king', side: 'light' });
      expect(after.position.g1).toMatchObject({ piece: 'rook', side: 'light' });
    } else expect(castles).toEqual([]);
  });

  it('a pawn on its last-but-one rank promotes to exactly the targets the ruleset lists', () => {
    const g = from(id, {
      a1: king('light'),
      i9: king('dark'),
      d8: piece('pawn', 'light'),
    });
    const promos = new Set(
      names(g)
        .filter((n) => n.startsWith('d8-d9='))
        .map((n) => n.split('=')[1]),
    );
    const targets = rules.values['pawn.promotion.targets'];
    expect(Array.isArray(targets), id).toBe(true);
    // 'captured-piece' lists what was lost, and nothing is lost yet: no promotion is offered.
    const listed = (targets as string[]).filter((t) => t !== 'captured-piece');
    expect([...promos].sort()).toEqual([...listed].sort());
    if (listed.length > 0) {
      const move = g.legal.find((m) => toNotation(m) === `d8-d9=${listed[0]}`)!;
      expect(playMove(g, move).position.d9).toMatchObject({ piece: listed[0], side: 'light' });
    }
  });

  it('check: the side in check may only answer it', () => {
    // Dark's rook on e3 attacks the King on e1 along the e-file.
    const g = from(id, {
      e1: king('light'),
      e3: piece('rook', 'dark'),
      g9: king('dark'),
      b2: piece('rook', 'light'),
    });
    expect(g.inCheck).toBe(true);
    expect(names(g)).toContain('b2-e2'); // block
    expect(names(g)).not.toContain('b2-b3'); // anything that leaves the King attacked
  });

  it('checkmate: a back-rank mate ends the game in a win for the mating side', () => {
    // Light's King on e1 is boxed in by its own pawns (and none can be jumped to); dark's rook
    // goes from b8 to b1.
    const pawns = ['d2', 'e2', 'f2', 'c3', 'd3', 'e3', 'f3', 'g3'];
    const g = from(
      id,
      {
        e1: king('light'),
        ...Object.fromEntries(pawns.map((sq) => [sq, piece('pawn', 'light')])),
        b8: piece('rook', 'dark'),
        g9: king('dark'),
      },
      'dark',
    );
    expect(g.result.status).toBe('ongoing');
    const after = playMove(g, g.legal.find((m) => toNotation(m) === 'b8-b1')!);
    expect(after.inCheck).toBe(true);
    expect(after.legal).toEqual([]);
    expect(after.result).toMatchObject({ status: 'win', winner: 'dark', reason: 'checkmate' });
  });
});
