import { describe, expect, it } from 'vitest';
import { FILES, SIZE, toScreen, type Rotation } from './view';
import { arrowTarget, fromScreen, rovingSquare } from './nav';

const ROTATIONS: Rotation[] = [0, 90, 180, 270];
const ALL = [...FILES].flatMap((f) => Array.from({ length: SIZE }, (_, i) => `${f}${i + 1}`));

describe('fromScreen', () => {
  it('is the inverse of toScreen for every square and every seat view', () => {
    for (const rotate of ROTATIONS)
      for (const at of ALL) {
        const { col, row } = toScreen(at, rotate);
        expect(fromScreen(col, row, rotate)).toBe(at);
      }
  });
});

describe('arrowTarget', () => {
  it('moves one square in the direction drawn, in the standard diagram (rank 9 on top)', () => {
    expect(arrowTarget('e5', 'ArrowUp', 0)).toBe('e6');
    expect(arrowTarget('e5', 'ArrowDown', 0)).toBe('e4');
    expect(arrowTarget('e5', 'ArrowLeft', 0)).toBe('d5');
    expect(arrowTarget('e5', 'ArrowRight', 0)).toBe('f5');
  });

  it('follows the seat: the board turned 90 puts the Coast (file a) on top', () => {
    // Turned 90, file a runs along the top, so Up is toward the Coast, and rank 9 is on the left.
    expect(arrowTarget('e5', 'ArrowUp', 90)).toBe('d5');
    expect(arrowTarget('e5', 'ArrowDown', 90)).toBe('f5');
    expect(arrowTarget('e5', 'ArrowLeft', 90)).toBe('e4');
    expect(arrowTarget('e5', 'ArrowRight', 90)).toBe('e6');
  });

  it('the board turned 180 reverses both directions', () => {
    expect(arrowTarget('e5', 'ArrowUp', 180)).toBe('e4');
    expect(arrowTarget('e5', 'ArrowLeft', 180)).toBe('f5');
  });

  it('the board turned 270 puts the Ting Yang file (i) on top', () => {
    expect(arrowTarget('e5', 'ArrowUp', 270)).toBe('f5');
    expect(arrowTarget('e5', 'ArrowLeft', 270)).toBe('e6');
  });

  it('moves one screen cell for every square, seat and arrow', () => {
    const step = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    } as const;
    for (const rotate of ROTATIONS)
      for (const at of ALL)
        for (const [key, [dc, dr]] of Object.entries(step)) {
          const from = toScreen(at, rotate);
          const to = arrowTarget(at, key as keyof typeof step, rotate);
          const inside = (c: number, r: number) => c >= 0 && c < SIZE && r >= 0 && r < SIZE;
          if (!inside(from.col + dc, from.row + dr)) expect(to).toBeNull();
          else expect(toScreen(to!, rotate)).toEqual({ col: from.col + dc, row: from.row + dr });
        }
  });

  it('stops at the edge of the board (no wrap)', () => {
    expect(arrowTarget('a1', 'ArrowLeft', 0)).toBeNull();
    expect(arrowTarget('a1', 'ArrowDown', 0)).toBeNull();
    expect(arrowTarget('i9', 'ArrowRight', 0)).toBeNull();
    expect(arrowTarget('i9', 'ArrowUp', 0)).toBeNull();
    expect(arrowTarget('a9', 'ArrowUp', 90)).toBeNull();
  });
});

describe('rovingSquare', () => {
  const marks = { movable: ['b2', 'e2'], selected: undefined as string | undefined };

  it('keeps the square focus last stood on', () => {
    expect(rovingSquare(marks, 'c5', 0)).toBe('c5');
  });

  it('else the selected piece', () => {
    expect(rovingSquare({ ...marks, selected: 'e2' }, null, 0)).toBe('e2');
  });

  it('else the first piece that can move, in reading order from the seat', () => {
    // Reading goes along the rows from the top left, as the seat sees them. Upright, b2 and e2 share
    // a row and b2 is further left.
    expect(rovingSquare(marks, null, 0)).toBe('b2');
    // Turned 180, b2 sits at the top right and e2 nearer the middle: e2 reads first.
    expect(rovingSquare(marks, null, 180)).toBe('e2');
  });

  it('else the Center, so the board is always one tab stop', () => {
    expect(rovingSquare({ movable: [], selected: undefined }, null, 0)).toBe('e5');
  });
});
