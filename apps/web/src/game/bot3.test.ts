// S58: the computer in 3-player games (decision D59): the greedy player, one or two computer
// seats, the Dragon the usual one, kept with the saved guest game. S62: the Search level.
import { describe, expect, it } from 'vitest';
import { bestMove, greedyMove, playMove, resign, toNotation } from '@chess9s/engine';
import { BOT_NODES, computerMove, computerReply } from './bot';
import {
  LEVELS,
  asLevel,
  canToggleBot,
  followSeat,
  levelOf,
  LEVELS_3P,
  LEVEL_LABEL_3P,
  forThreePlayer,
  toggleBot,
  undoForHuman,
} from './bots';
import { loadGuest, saveGuest, type Store } from './guest';
import { createRules, listRulesets } from './rules';
import { newModel, playFor } from './session';

const info = (id: string) => listRulesets().find((r) => r.id === id)!;
const fresh = (id = 'standard-3p') => newModel(createRules(id), info(id));

const memory = (): Store => {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
};

describe('the 3-player computer move', () => {
  it('is a legal move for the seat to move, the same for the same seed', () => {
    const { game } = fresh();
    const a = computerMove(game, () => 0.3);
    expect(game.legal).toContain(a);
    expect(computerMove(game, () => 0.3)).toBe(a);
  });

  it('plays every seat in turn through a short game', () => {
    let { game } = fresh();
    for (let i = 0; i < 9 && game.result.status === 'ongoing'; i++) {
      game = playMove(game, computerMove(game, Math.random)!);
    }
    expect(game.moves.map((m) => m.side)).toEqual([
      'dark',
      'light',
      'dragon',
      'dark',
      'light',
      'dragon',
      'dark',
      'light',
      'dragon',
    ]);
  });

  it('is what the Web Worker answers with: the moves replay, the reply is legal', () => {
    let { game } = fresh('easy-3p');
    game = playMove(game, game.legal[0]!);
    const ref = { id: 'easy-3p', version: info('easy-3p').version };
    const reply = computerReply(
      ref,
      game.moves.map((m) => m.notation),
      () => 0,
    );
    expect(game.legal.map(toNotation)).toContain(reply);
  });

  it('can be played into the model like a click-made move', () => {
    const model = fresh();
    const next = playFor(model, computerMove(model.game)!);
    expect(next.game.moves).toHaveLength(1);
  });

  it('plays the greedy move at Easy and the search to the level depth at Medium and Hard', () => {
    let { game } = fresh();
    for (let i = 0; i < 3; i++) game = playMove(game, game.legal[0]!);
    expect(computerMove(game, () => 0.4, BOT_NODES, 'Easy')).toBe(
      greedyMove(game, { random: () => 0.4 }),
    );
    const searched = computerMove(game, () => 0.4, BOT_NODES, 'Medium');
    expect(searched).toBe(bestMove(game, { depth: 2, nodes: BOT_NODES, random: () => 0.4 }).move);
    expect(game.legal).toContain(searched);
    const hard = computerMove(game, () => 0.4, BOT_NODES, 'Hard');
    expect(hard).toBe(bestMove(game, { depth: 3, nodes: BOT_NODES, random: () => 0.4 }).move);
  });

  it('plays any legal move at Random, picked by the random source', () => {
    const { game } = fresh();
    expect(computerMove(game, () => 0, undefined, 'Random')).toBe(game.legal[0]);
    expect(computerMove(game, () => 0.9999, undefined, 'Random')).toBe(game.legal.at(-1));
  });

  it('answers at the level asked for in the Web Worker', () => {
    const { game } = fresh();
    const ref = { id: 'standard-3p', version: info('standard-3p').version };
    const reply = computerReply(ref, [], () => 0.4, 200, 'Medium');
    expect(reply).toBe(
      toNotation(bestMove(game, { depth: 2, nodes: 200, random: () => 0.4 }).move!),
    );
  });
});

describe('the computer levels', () => {
  it('are Random, Easy, Medium and Hard, weakest first', () => {
    expect(LEVELS).toEqual(['Random', 'Easy', 'Medium', 'Hard']);
  });

  it('offer three levels in 3-player games, labelled Simple, Medium and Hard (D107)', () => {
    // The stored ids stay Random, Easy (the greedy player) and Hard; Medium (depth 2) is not offered.
    expect(LEVELS_3P).toEqual(['Random', 'Easy', 'Hard']);
    expect(LEVEL_LABEL_3P).toEqual({ Random: 'Simple', Easy: 'Medium', Hard: 'Hard' });
  });

  it('start on the greedy Medium for the Dragon (D59) and on Hard for the Kinged seats (provisional)', () => {
    const { game } = fresh();
    expect(levelOf(game, {}, 'dragon')).toBe('Easy');
    expect(levelOf(game, {}, 'dark')).toBe('Hard');
    expect(levelOf(game, {}, 'light')).toBe('Hard');
  });

  it('read a depth-2 Medium saved for a 3-player seat as Hard, and keep the rest', () => {
    const { game } = fresh();
    expect(forThreePlayer('Random')).toBe('Random');
    expect(forThreePlayer('Easy')).toBe('Easy');
    expect(forThreePlayer('Medium')).toBe('Hard');
    expect(forThreePlayer('Hard')).toBe('Hard');
    expect(levelOf(game, { dragon: 'Medium', dark: 'Easy' }, 'dragon')).toBe('Hard');
    expect(levelOf(game, { dragon: 'Medium', dark: 'Easy' }, 'dark')).toBe('Easy');
  });

  it('are what was chosen for a seat', () => {
    const { game } = fresh();
    expect(levelOf(game, { dragon: 'Hard', dark: 'Random' }, 'dragon')).toBe('Hard');
    expect(levelOf(game, { dragon: 'Hard', dark: 'Random' }, 'dark')).toBe('Random');
  });

  it('read the names earlier versions saved: Greedy is Easy and Search is Medium', () => {
    expect(asLevel('Greedy')).toBe('Easy');
    expect(asLevel('Medium')).toBe('Medium');
    expect(asLevel('Hard')).toBe('Hard');
    expect(asLevel('Expert')).toBeUndefined();
    expect(asLevel(3)).toBeUndefined();
  });
});

describe('choosing the computer seats', () => {
  it('turns a seat on and off', () => {
    expect(toggleBot([], 'dragon')).toEqual(['dragon']);
    expect(toggleBot(['dragon'], 'dark')).toEqual(['dragon', 'dark']);
    expect(toggleBot(['dragon', 'dark'], 'dragon')).toEqual(['dark']);
  });

  it('takes at most two seats, so a person is always playing', () => {
    expect(canToggleBot(['dragon', 'dark'], 'light')).toBe(false);
    expect(toggleBot(['dragon', 'dark'], 'light')).toEqual(['dragon', 'dark']);
    expect(canToggleBot(['dragon', 'dark'], 'dark')).toBe(true);
    expect(canToggleBot([], 'light')).toBe(true);
  });
});

describe('undo against the computer', () => {
  it("takes back the computer seats too, so it is a person's turn again", () => {
    // dark and light play and the computer Dragon replies: undo goes back to light's turn.
    let model = fresh();
    for (let i = 0; i < 3; i++) model = playFor(model, model.game.legal[0]!);
    expect(model.game.moves.map((m) => m.side)).toEqual(['dark', 'light', 'dragon']);
    const back = undoForHuman(model, ['dragon']);
    expect(back.game.turn).toBe('light');
    expect(back.game.moves).toHaveLength(1);
  });

  it("takes back one move when the seat before it is a person's", () => {
    let model = fresh();
    for (let i = 0; i < 2; i++) model = playFor(model, model.game.legal[0]!);
    expect(undoForHuman(model, ['dragon']).game.moves).toHaveLength(1);
  });

  it('stops at the start of the game', () => {
    expect(undoForHuman(fresh(), ['dark']).game.moves).toHaveLength(0);
  });
});

describe('guest play keeps the computer seats', () => {
  it('saves and restores them', () => {
    const { game } = fresh();
    const store = memory();
    saveGuest(store, { game, mode: 'hot-seat', bots: ['dragon'] });
    const loaded = loadGuest(store, game.rules, info('standard-3p'));
    expect(loaded?.bots).toEqual(['dragon']);
  });

  it('saves and restores the levels chosen, and drops unknown seats and levels', () => {
    const { game } = fresh();
    const store = memory();
    saveGuest(store, { game, mode: 'hot-seat', bots: ['dragon'], levels: { dragon: 'Hard' } });
    expect(loadGuest(store, game.rules, info('standard-3p'))?.levels).toEqual({ dragon: 'Hard' });
    const raw = JSON.parse(store.getItem('chess9s.guest')!);
    raw.levels = { dragon: 'Medium', dark: 'Expert', light: 'Greedy', nobody: 'Greedy' };
    store.setItem('chess9s.guest', JSON.stringify(raw));
    expect(loadGuest(store, game.rules, info('standard-3p'))?.levels).toEqual({
      dragon: 'Medium',
      light: 'Easy',
    });
  });

  it('has none when none were saved, and ignores seats the game does not have', () => {
    const { game } = fresh();
    const store = memory();
    saveGuest(store, { game, mode: 'hot-seat' });
    expect(loadGuest(store, game.rules, info('standard-3p'))?.bots ?? []).toEqual([]);
    store.setItem(
      'chess9s.guest',
      JSON.stringify({
        v: 1,
        ruleset: 'standard-3p',
        version: game.ruleset.version,
        mode: 'hot-seat',
        moves: [],
        bots: ['nobody', 'dragon', 'dark', 'light'],
      }),
    );
    expect(loadGuest(store, game.rules, info('standard-3p'))?.bots ?? []).toEqual([]);
  });
});

describe('the board follows the people, not the computer', () => {
  it('turns to the seat to move when a person moves', () => {
    expect(followSeat(fresh().game, ['dragon'])).toBe('dark');
  });

  it('stays on the person who moved last while a computer seat moves', () => {
    let model = fresh();
    for (let i = 0; i < 2; i++) model = playFor(model, model.game.legal[0]!);
    expect(model.game.turn).toBe('dragon');
    expect(followSeat(model.game, ['dragon'])).toBe('light');
  });

  it('starts on the first person to move when the computer moves first', () => {
    expect(followSeat(fresh().game, ['dark', 'light'])).toBe('dragon');
  });
});

describe('the computer after a resignation (S63)', () => {
  it('replays the resignations of the game, so it answers for the game with a seat out', () => {
    const { game } = fresh();
    // The seat to move resigns before it has moved: the turn passes on to the next seat.
    const resigned = resign(game, game.turn);
    expect(resigned.turn).not.toBe(game.turn);
    const ref = { id: 'standard-3p', version: info('standard-3p').version, players: 3 as const };
    const reply = computerReply(ref, [], () => 0, 100, 'Medium', resigned.resignations);
    expect(resigned.legal.map(toNotation)).toContain(reply);
    // Told only the moves, it would answer for the seat that is out.
    expect(game.legal.map(toNotation)).toContain(computerReply(ref, [], () => 0, 100, 'Medium'));
    expect(computerReply(ref, [], () => 0, 100, 'Medium')).not.toBe(reply);
  });

  it('refuses resignations that do not replay', () => {
    const ref = { id: 'standard-3p', version: info('standard-3p').version, players: 3 as const };
    expect(
      computerReply(ref, [], () => 0, 100, 'Medium', [{ side: 'gold', after: 0 }]),
    ).toBeUndefined();
  });
});
