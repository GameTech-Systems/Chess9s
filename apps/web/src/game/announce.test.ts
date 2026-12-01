import { describe, expect, it } from 'vitest';
import { newGame, playMove, toNotation, type GameState } from '@chess9s/engine';
import hotSeatMate from '../../../../packages/engine/test/fixtures/games/hot-seat-mate.json';
import { createRules, listRulesets } from './rules';
import { announceChange, moveText, newGameText, pickedUpText, turnText } from './announce';

const practice = listRulesets().find((r) => r.id === 'draft-2p')!;
const start = () => newGame(createRules('draft-2p'), practice);
const play = (game: GameState, notation: string) =>
  playMove(
    game,
    game.legal.find((m) => toNotation(m) === notation)!,
  );

describe('pickedUpText', () => {
  it('names the piece, its square and how many squares it can reach', () => {
    expect(pickedUpText({ side: 'light', piece: 'knight' }, 'c1', 2)).toBe(
      'Light Knight on c1 picked up. It can reach 2 squares.',
    );
  });

  it('says "1 square" in the singular and names a two-word piece', () => {
    expect(pickedUpText({ side: 'dark', piece: 'dragon-head' }, 'e9', 1)).toBe(
      'Dark Dragon Head on e9 picked up. It can reach 1 square.',
    );
  });

  it('leaves the count out when the move aid is off', () => {
    expect(pickedUpText({ side: 'light', piece: 'pawn' }, 'b2', null)).toBe(
      'Light Pawn on b2 picked up.',
    );
  });
});

describe('moveText', () => {
  it('reads "Dark Knight c8 to d6"', () => {
    expect(moveText({ side: 'dark', piece: 'knight', from: 'c8', to: 'd6' })).toBe(
      'Dark Knight c8 to d6',
    );
  });

  it('says what a capture took and what a pawn became', () => {
    expect(
      moveText({
        side: 'light',
        piece: 'pawn',
        from: 'c8',
        to: 'd9',
        capture: 'rook',
        promotion: 'queen',
      }),
    ).toBe('Light Pawn c8 to d9, capturing rook, promoting to queen');
  });

  it('says a castling move', () => {
    expect(
      moveText({
        side: 'light',
        piece: 'king',
        from: 'e1',
        to: 'c1',
        castle: { from: 'a1', to: 'd1' },
      }),
    ).toBe('Light King e1 to c1, castling');
  });
});

describe('turnText', () => {
  it('says whose move it is', () => {
    expect(turnText(start())).toBe('Dark to move.');
  });

  it('adds "Your move" for the seat that is to move, when told which seat is the viewer', () => {
    expect(turnText(start(), 'dark')).toBe('Dark to move. Your move.');
    expect(turnText(start(), 'light')).toBe('Dark to move.');
  });

  it('says check, checkmate and the winner', () => {
    let game = start();
    for (const notation of hotSeatMate.moves.slice(0, -1)) game = play(game, notation);
    expect(turnText(game)).not.toMatch(/wins/);
    game = play(game, hotSeatMate.moves.at(-1)!);
    expect(turnText(game)).toBe('Checkmate. Light wins.');
  });
});

describe('announceChange', () => {
  it('says nothing when nothing changed', () => {
    const game = start();
    expect(announceChange(game, game)).toBe('');
  });

  it('announces a move and whose turn is next', () => {
    const before = start();
    const after = playMove(before, before.legal[0]!);
    const m = after.moves.at(-1)!;
    expect(announceChange(before, after)).toBe(`${moveText(m)}. ${turnText(after)}`);
  });

  it('announces the checkmating move and the result', () => {
    let game = start();
    for (const notation of hotSeatMate.moves.slice(0, -1)) game = play(game, notation);
    const mate = play(game, hotSeatMate.moves.at(-1)!);
    const text = announceChange(game, mate);
    expect(text).toMatch(/^Light .* to .*\. Checkmate\. Light wins\.$/);
  });

  it('says a move, or several, were taken back', () => {
    const before = start();
    const after = playMove(before, before.legal[0]!);
    expect(announceChange(after, before)).toBe('Move taken back. Dark to move.');
    const later = playMove(after, after.legal[0]!);
    expect(announceChange(later, before)).toBe('2 moves taken back. Dark to move.');
  });

  it('says a new game', () => {
    expect(newGameText(start())).toBe('New game. Dark to move.');
  });

  it('reads out what a move did besides moving, in a 3-player game', () => {
    const three = newGame(
      createRules('draft-3p'),
      listRulesets().find((r) => r.id === 'draft-3p')!,
    );
    const moved = playMove(three, three.legal[0]!);
    const text = announceChange(three, moved);
    expect(text).toMatch(/ to [a-i][1-9]\.( .*)? \w+ to move\.$/);
  });

  it('says a resignation or an ended game that was not a move', () => {
    const before = start();
    const over = {
      ...before,
      result: { status: 'win', winner: 'light', loser: 'dark', reason: 'resignation' },
    } as GameState;
    expect(announceChange(before, over)).toBe('Resignation. Light wins.');
  });
});
