// Pure view logic for the board renderer: seat rotation, edge labels, square
// colors and the tetrahedron on the Center square. Display only; no rule is
// read from here. Board data: rules/boards/standard-9x9.json.
import type { Board, Side, Square } from '@chess9s/engine';

export type Rotation = 0 | 90 | 180 | 270;

export const FILES = 'abcdefghi';
export const SIZE = 9;

/** The golden ratio. */
export const PHI = (1 + Math.sqrt(5)) / 2;

const BLACK = '#000000';
const WHITE = '#ffffff';

/** What the board shows besides the pieces in a game. */
export interface Highlights {
  /** The selected piece's square. */
  selected?: string;
  /** Squares the selected piece may move to; `capture` marks those holding a piece to take. */
  targets: { at: string; capture: boolean }[];
  /** The squares of the last move, from and to. */
  lastMove?: [string, string];
  /**
   * Squares recent moves left, drawn with a faint X: the last move's in a 2-player game, the last
   * two moves' in a 3-player game (owner note, 28 Nov 2026). A piece that has moved onto one is
   * drawn over the X, whose arms are long enough to show around it.
   */
  vacated?: string[];
  /** Squares of the Kings in check. */
  check: string[];
  /** Squares of the side to move's pieces that the other side attacks (play aid). */
  danger?: string[];
  /** 3-player play aid: Kings a Dragon piece attacks without check (the Dragon may capture them). */
  exposed?: string[];
  /** The squares where the picked-up pawn could not be captured (its safe zone). */
  safe?: string[];
  /** Squares of the pawns standing where they cannot be captured. */
  sheltered?: string[];
  /** The Coast has just opened: its squares are lit for a moment. */
  coastOpened?: boolean;
  /** Squares of the pieces that have a legal move. */
  movable: string[];
}

/** File index 0 to 8 and rank 1 to 9 from a square name such as "e5". */
export function parseSquare(at: string): { file: number; rank: number } {
  const m = /^([a-i])([1-9])$/.exec(at);
  if (!m) throw new Error(`Not a square on the 9x9 board: ${at}`);
  return { file: FILES.indexOf(m[1]!), rank: Number(m[2]) };
}

/** A seat's clockwise turn of the standard diagram; no view means the standard diagram. */
export function viewRotation(side: Side | undefined): Rotation {
  return side?.view?.rotate ?? 0;
}

/**
 * Screen cell (col, row; 0,0 is top left) of a square. The standard diagram
 * has rank 9 on top and the Coast (file a) on the left; `rotate` turns it
 * clockwise.
 */
export function toScreen(at: string, rotate: Rotation): { col: number; row: number } {
  const { file, rank } = parseSquare(at);
  const x = file;
  const y = SIZE - rank;
  const max = SIZE - 1;
  switch (rotate) {
    case 0:
      return { col: x, row: y };
    case 90:
      return { col: max - y, row: x };
    case 180:
      return { col: max - x, row: max - y };
    case 270:
      return { col: y, row: max - x };
  }
}

/**
 * Coordinate labels along the bottom edge (left to right) and the left edge
 * (top to bottom). Files run along the bottom when the board is upright or
 * turned 180; turned 90 or 270 they run up the left edge instead.
 */
export function edgeLabels(rotate: Rotation): { bottom: string[]; left: string[] } {
  const at = (col: number, row: number): { file: string; rank: string } => {
    for (const f of FILES)
      for (let r = 1; r <= SIZE; r++) {
        const s = toScreen(`${f}${r}`, rotate);
        if (s.col === col && s.row === row) return { file: f, rank: String(r) };
      }
    throw new Error('unreachable');
  };
  const filesOnBottom = rotate === 0 || rotate === 180;
  const pick = (cell: { file: string; rank: string }, wantFile: boolean) =>
    wantFile ? cell.file : cell.rank;
  return {
    bottom: Array.from({ length: SIZE }, (_, c) => pick(at(c, SIZE - 1), filesOnBottom)),
    left: Array.from({ length: SIZE }, (_, r) => pick(at(0, r), !filesOnBottom)),
  };
}

/** The square's own color if the board data gives one, else the chessboard checker (b1 black). */
export function squareFill(square: Square): string {
  if (square.color) return square.color;
  const { file, rank } = parseSquare(square.at);
  return (file + rank) % 2 === 0 ? BLACK : WHITE;
}

/**
 * Hue anchors that turn an RGB hue (degrees) into its place on the painter's red-yellow-blue
 * wheel and back, so the opposite of red is green, of blue is orange, of yellow is purple.
 */
const RGB_HUES = [0, 60, 120, 240, 360];
const RYB_HUES = [0, 120, 180, 240, 360];

function warp(h: number, from: number[], to: number[]): number {
  for (let i = 1; i < from.length; i++) {
    if (h <= from[i]!) {
      const t = (h - from[i - 1]!) / (from[i]! - from[i - 1]!);
      return to[i - 1]! + t * (to[i]! - to[i - 1]!);
    }
  }
  return h;
}

const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** Relative luminance of "#rrggbb" (WCAG), 0 to 1. */
const luminance = (rgb: number[]) =>
  0.2126 * channel(rgb[0]!) + 0.7152 * channel(rgb[1]!) + 0.0722 * channel(rgb[2]!);

function hslToRgb(h: number, s: number, l: number): number[] {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

const toHex = (rgb: number[]) =>
  `#${rgb
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/**
 * The color of a mark drawn on a square of color `fill` (display only): the opposite of the
 * square, so it shows on any of them. Greys and black and white turn to light or dark, and any
 * other color to its opposite on the painter's wheel (red and green, blue and orange, yellow and
 * purple), in whichever of a light or a dark shade stands out more.
 */
export function markInk(fill: string): string {
  const rgb = [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16) / 255);
  const [r, g, b] = rgb as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const lum = luminance(rgb);
  const contrast = (ink: number[]) => {
    const [hi, lo] = [luminance(ink), lum].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };
  if (s < 0.1) {
    // Grey: white on the darker shades, black on the lighter ones (where each stands out more).
    return lum > 0.18 ? BLACK : WHITE;
  }
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const ryb = warp(h * 60, RGB_HUES, RYB_HUES);
  const hue = warp((ryb + 180) % 360, RYB_HUES, RGB_HUES);
  const sat = Math.max(s, 0.6);
  const light = hslToRgb(hue, sat, 0.85);
  const dark = hslToRgb(hue, sat, 0.15);
  return toHex(contrast(light) >= contrast(dark) ? light : dark);
}

/**
 * A pawn's identifying color, drawn as a ring on its token so a player can see which colored
 * square is its safe zone. It is the color of its own side's colored square in the file it
 * started on (B2 red for light's B pawn, B8 pink for dark's), and none for the E- and I-file
 * pawns, which have no safe zone: a ring would send a player looking for one. `home` is the square the
 * pawn started on: a pawn that captures onto another file keeps its color. Display only.
 */
export function pawnColor(
  board: Board,
  side: string,
  home: string | undefined,
): { name: string; color: string } | undefined {
  const file = home?.[0];
  if (!file) return undefined;
  const own = board.squares.find(
    (sq) => sq.at[0] === file && sq.side === side && sq.types.includes('safe-zone'),
  );
  return own?.color ? { name: own.label ?? own.at, color: own.color } : undefined;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * The tetrahedron drawn on the Center square, seen from above (decision D36;
 * a symbol, not a rule). Its base is three corners of a cube, so equilateral.
 * One base side is parallel to the Coast column and the opposite vertex
 * points at Ting Yang, which is +x in the standard diagram. The apex stands
 * over the middle of the base. Coordinates are relative to the square's
 * center, `cell` is the square's side.
 *
 * Provisional: the owner asked for a size that is "Phi significant"; the base
 * side is phi/2 of the square (about 0.81), which keeps the shape inside it.
 */
export function tetrahedron(cell: number): { base: [Point, Point, Point]; apex: Point } {
  const side = (PHI / 2) * cell;
  const height = (side * Math.sqrt(3)) / 2;
  const left = -height / 3;
  return {
    base: [
      { x: left, y: -side / 2 },
      { x: left, y: side / 2 },
      { x: (2 * height) / 3, y: 0 },
    ],
    apex: { x: 0, y: 0 },
  };
}
