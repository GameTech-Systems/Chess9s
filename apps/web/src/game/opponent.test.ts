import { describe, expect, it } from 'vitest';
import { opponentLine } from './opponent';

describe('who a local game is against', () => {
  it('names the computer and its level, or says the players share the screen', () => {
    expect(opponentLine({ players: 2, mode: 'computer', level: 'Medium' })).toBe(
      'Against the computer · Medium',
    );
    expect(opponentLine({ players: 2, mode: 'computer' })).toBe('Against the computer');
    expect(opponentLine({ players: 2, mode: 'hot-seat', level: 'Hard' })).toBe(
      'Two players, one screen',
    );
  });

  it('names the seats the computer plays in a 3-player game', () => {
    expect(opponentLine({ players: 3, mode: 'hot-seat' })).toBe('Three players, one screen');
    expect(
      opponentLine({
        players: 3,
        mode: 'hot-seat',
        bots: [{ seat: 'dark', level: 'Hard' }, { seat: 'dragon' }],
      }),
    ).toBe('Three players · the computer plays Dark (Hard) and Dragon');
  });
});
