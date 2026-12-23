import { describe, expect, it } from 'vitest';
import { agreeDraw, newGame, playMove, resign } from '@chess9s/engine';
import { gameStates } from './review';
import { newModel } from './session';
import { createRules, listRulesets, ruleset } from './rules';

describe('the positions of a game, move by move', () => {
  it('starts at the start position and ends with the game as it stands', () => {
    let { game } = newModel();
    const start = game.position;
    const seen = [game.position];
    for (let i = 0; i < 6; i++) {
      game = playMove(game, game.legal[i]!);
      seen.push(game.position);
    }
    const ended = agreeDraw(game);
    const states = gameStates(ended)!;
    expect(states).toHaveLength(7);
    expect(states[0]!.position).toEqual(start);
    expect(states.map((s) => s.position)).toEqual(seen);
    expect(states[6]).toBe(ended);
  });

  it('puts a 3-player resignation in its place', () => {
    const info = listRulesets().find((r) => r.id === 'heavy-h3-3p')!;
    let { game } = newModel(createRules(info.id), info);
    game = playMove(game, game.legal[0]!);
    game = resign(game, 'light');
    game = playMove(game, game.legal[0]!);
    const states = gameStates(game)!;
    expect(states.map((s) => s.seats.light)).toEqual(['active', 'out', 'out']);
  });

  it('is null for a game that began somewhere else', () => {
    const game = newGame(createRules(), ruleset, {
      position: {
        f1: { piece: 'king', side: 'light' },
        d4: { piece: 'rook', side: 'light' },
        f9: { piece: 'king', side: 'dark' },
      },
      turn: 'light',
    });
    const move = game.legal.find((m) => m.from === 'd4')!;
    expect(gameStates(playMove(game, move))).toBeNull();
  });
});
