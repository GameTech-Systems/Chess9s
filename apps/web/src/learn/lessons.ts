// "Learn by playing" (S106): seven short lessons on Standard (2-player). A lesson is a position, a
// line or two of text and the move the player makes. No rule lives here: every position is played
// by the engine, the squares marked are the engine's legal moves for the lesson's piece, and a
// move counts only if the engine allows it. The texts are provisional until the owner approves
// them (S106 handoff).
import { newGame, startPosition, type GameState, type Position } from '@chess9s/engine';
import { createRules, ruleset } from '../game/rules';

/** A piece placed on a lesson's board. */
export interface Spot {
  side: 'light' | 'dark' | 'neutral';
  piece: string;
  /** The square it started on: a pawn's ring color, and the pawn-safe zone it keeps to. */
  home?: string;
  moved?: boolean;
}

export interface Lesson {
  id: string;
  title: string;
  /** What the board shows: one or two sentences. */
  text: string;
  /** What to do, as an instruction. */
  task: string;
  /** Shown after a move that is legal but not the one asked for, or a square that is not marked. */
  hint: string;
  /** Shown after the move is made. */
  after: string;
  /** `start` is the Standard start position; `bare` an empty board. `pieces` then changes it. */
  base: 'start' | 'bare';
  /** Squares to change from `base`: a piece to put there, or null to take one away. */
  pieces?: Record<string, Spot | null>;
  /** The Coast is open in this position (the Tail has already been to e5). */
  coastOpen: boolean;
  /** The square of the piece to move. */
  from: string;
  /** The squares that count as the move asked for. */
  goals: string[];
}

const TAIL: Spot = { side: 'neutral', piece: 'dragon-tail' };
const light = (piece: string, home?: string): Spot => ({
  side: 'light',
  piece,
  ...(home && { home }),
  moved: true,
});
const dark = (piece: string, home?: string): Spot => ({
  side: 'dark',
  piece,
  ...(home && { home }),
  moved: true,
});

export const LESSONS: Lesson[] = [
  {
    id: 'board',
    title: 'The board',
    text: 'The blue file on the left is the Coast. The gray row across the middle is the void, e5 is the Center and i5 is the Phoenix Nest.',
    task: 'Make a first move: the pawn on e2 goes to e4.',
    hint: 'Tap the pawn on e2, then the marked square e4.',
    after: 'That is every move in the game: tap a piece, then tap a marked square.',
    base: 'start',
    coastOpen: false,
    from: 'e2',
    goals: ['e4'],
  },
  {
    id: 'coast',
    title: 'Open the Coast',
    text: 'The pieces on the Coast cannot move until the Coast is open. The Dragon Tail on a5 belongs to neither side, and it opens the Coast.',
    task: 'Move the Dragon Tail from a5 to the Center, e5.',
    hint: 'The Tail has one move here. Tap it, then tap e5.',
    after: 'The Coast is open for the rest of the game, and your Dragon Head and Sun can move.',
    base: 'start',
    coastOpen: false,
    from: 'a5',
    goals: ['e5'],
  },
  {
    id: 'dragon-head',
    title: 'The Dragon Head',
    text: 'Each side has a Dragon Head on the Coast. It slides any distance in a straight line, in any direction, and stops at the first piece in its way.',
    task: 'Slide the Dragon Head from a1 along the diagonal to c3 or d4.',
    hint: 'Any marked square is a legal move. For this lesson, slide at least two squares: c3 or d4.',
    after: 'The Head crossed the board in one move. It is your longest-reaching piece.',
    base: 'start',
    pieces: { a5: null, b2: null, e5: TAIL, b4: { ...light('pawn', 'b2') } },
    coastOpen: true,
    from: 'a1',
    goals: ['c3', 'd4'],
  },
  {
    id: 'sun-moon',
    title: 'The Sun and the Moon',
    text: 'Light has the Sun, and dark has the Moon. They step one square in any direction, or two squares straight ahead on their first move.',
    task: 'Move the Sun from a2 two squares straight ahead, to a4.',
    hint: 'The other marked squares are legal too. For this lesson, take the two-step: a4.',
    after: 'Two squares on the first move, one square after that.',
    base: 'start',
    pieces: { a5: null, b2: null, e5: TAIL, b4: { ...light('pawn', 'b2') } },
    coastOpen: true,
    from: 'a2',
    goals: ['a4'],
  },
  {
    id: 'queen',
    title: 'The Queen and the void',
    text: 'The Queen can never stop on or cross the gray void. She crosses at a5, at i5 or straight over e5, and only when that square is empty.',
    task: 'Cross the void: move the Queen up the E file, past e5.',
    hint: 'Tap the Queen, then a marked square on the far side of the gray row, e6 or higher.',
    after: 'She passed over e5 without stopping. A Dragon standing there would have blocked her.',
    base: 'bare',
    pieces: { f1: light('king'), e4: light('queen'), f9: dark('king'), a5: TAIL },
    coastOpen: true,
    from: 'e4',
    goals: ['e6', 'e7', 'e8', 'e9'],
  },
  {
    id: 'safe-square',
    title: 'The safe square',
    text: "A pawn's ring shows the color of the file it started on. Its safe square is the colored square in its own file, across the void: there it cannot be captured.",
    task: 'Move the yellow pawn from d5 to its safe square d6, even though the dark Bishop attacks it.',
    hint: 'Only one move is marked for this pawn: d6.',
    after:
      'The Bishop attacks d6, but it cannot take a pawn on its own safe square. The shield shows that.',
    base: 'bare',
    pieces: {
      f1: light('king'),
      d5: light('pawn', 'd2'),
      f9: dark('king'),
      g9: dark('bishop'),
      a5: TAIL,
    },
    coastOpen: true,
    from: 'd5',
    goals: ['d6'],
  },
  {
    id: 'checkmate',
    title: 'Check and checkmate',
    text: 'A King that is attacked is in check, and must get out of it. If it cannot, that is checkmate, and the game is won.',
    task: 'Checkmate the dark King on i9: find the Rook move that attacks it with no way out.',
    hint: "Look at rank 9: the King's own pawns block its other squares. Which Rook move gives check along it?",
    after: 'The dark King is attacked and has nowhere to go.',
    base: 'bare',
    pieces: {
      f1: light('king'),
      e8: light('rook'),
      i9: dark('king'),
      h8: dark('pawn', 'h8'),
      i8: dark('pawn', 'i8'),
      a5: TAIL,
    },
    coastOpen: true,
    from: 'e8',
    goals: ['e9'],
  },
];

/** The position of a lesson, with any extra changes (tests ask "what if"). */
export function lessonPosition(lesson: Lesson, extra: Record<string, Spot | null> = {}): Position {
  const rules = createRules();
  const position: Position = lesson.base === 'start' ? startPosition(rules.board, 2) : {};
  for (const [at, spot] of Object.entries({ ...lesson.pieces, ...extra })) {
    if (spot === null) delete position[at];
    else position[at] = { ...spot } as Position[string];
  }
  return position;
}

/** The game of a lesson: Standard, the learner (light) to move unless `turn` says otherwise. */
export function lessonGame(
  lesson: Lesson,
  extra: Record<string, Spot | null> = {},
  turn = 'light',
): GameState {
  const { id, version } = ruleset;
  return newGame(
    createRules(),
    { id, version },
    { position: lessonPosition(lesson, extra), turn, coastOpen: lesson.coastOpen },
  );
}

/** The squares a piece may move to now, as the engine says (the squares the board marks). */
export function lessonMoves(game: GameState, from: string): string[] {
  return [...new Set(game.legal.filter((m) => m.from === from).map((m) => m.to))];
}

/** How many pieces stand on the lesson's board. */
export const piecesLeft = (game: GameState): number => Object.keys(game.position).length;
