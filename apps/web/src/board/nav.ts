// Keyboard movement over the board (S108, issue #96): arrow keys go to the neighboring square as
// the board is drawn from the player's seat, and the board is one tab stop (a roving tabindex).
// Display only; no rule is read from here.
import { FILES, SIZE, toScreen, type Rotation } from './view';

export type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

export const ARROW_KEYS: readonly string[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

const STEP: Record<ArrowKey, readonly [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

/** The square drawn in screen cell (col, row) when the board is turned `rotate`. */
export function fromScreen(col: number, row: number, rotate: Rotation): string {
  for (const f of FILES)
    for (let r = 1; r <= SIZE; r++) {
      const at = `${f}${r}`;
      const s = toScreen(at, rotate);
      if (s.col === col && s.row === row) return at;
    }
  throw new Error(`No square is drawn at column ${col}, row ${row}`);
}

/** The square one cell from `at` in the arrow's direction on screen, or null at the board's edge. */
export function arrowTarget(at: string, key: ArrowKey, rotate: Rotation): string | null {
  const { col, row } = toScreen(at, rotate);
  const [dc, dr] = STEP[key];
  const c = col + dc;
  const r = row + dr;
  if (c < 0 || c >= SIZE || r < 0 || r >= SIZE) return null;
  return fromScreen(c, r, rotate);
}

/** The square Tab lands on when it is not where focus last stood: the Center. */
const CENTER = 'e5';

/**
 * The one square of the board in the tab order. Focus keeps the square it last stood on; else the
 * selected piece; else the first piece that can move, reading the board from the top left as the
 * seat sees it; else the Center.
 */
export function rovingSquare(
  marks: { selected?: string | undefined; movable: readonly string[] },
  focused: string | null,
  rotate: Rotation,
): string {
  if (focused) return focused;
  if (marks.selected) return marks.selected;
  const reading = (at: string) => {
    const { col, row } = toScreen(at, rotate);
    return row * SIZE + col;
  };
  const first = [...marks.movable].sort((a, b) => reading(a) - reading(b))[0];
  return first ?? CENTER;
}
