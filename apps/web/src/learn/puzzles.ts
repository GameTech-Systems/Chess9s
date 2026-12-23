// Checkmate puzzles on Standard (2-player): light plays and wins by checkmate on the second move,
// whatever dark answers. As with the lessons, no rule lives here: the engine plays every move, and
// the tests have it prove that each puzzle has one first move and no quicker checkmate. The
// positions were found by a search with the engine; the texts are provisional until the owner
// approves them.
import {
  newGame,
  playMove,
  toNotation,
  type GameState,
  type GeneratedMove,
  type Position,
} from '@chess9s/engine';
import { createRules, ruleset } from '../game/rules';
import { click, fromGame, playFor, type Model } from '../game/session';

export interface Puzzle {
  id: string;
  title: string;
  hint: string;
  /** Light's first move, as from and to squares: "f2-f8". */
  key: string;
  light: Record<string, string>;
  dark: Record<string, string>;
  /** Where the Dragon Tail stands. */
  tail: string;
}

export const PUZZLES: Puzzle[] = [
  {
    id: 'rook-and-head',
    title: 'The Head stands guard',
    hint: 'The Dragon Head already covers the squares beside the King. Which check leaves dark one answer?',
    key: 'f2-f8',
    light: { d2: 'king', h6: 'light-dragon-head', f2: 'rook' },
    dark: { g8: 'king', i6: 'pawn', g6: 'pawn', h3: 'knight' },
    tail: 'e5',
  },
  {
    id: 'long-diagonal',
    title: 'Across the board',
    hint: 'The Dragon Head slides as far as the way is clear, void and all. Look along its diagonals.',
    key: 'd1-i6',
    light: { g2: 'king', d1: 'light-dragon-head', d4: 'rook' },
    dark: { i8: 'king', h8: 'pawn', g6: 'pawn', c9: 'knight' },
    tail: 'a5',
  },
  {
    id: 'over-the-center',
    title: 'Over the Center',
    hint: 'The Queen may cross the void over an empty E5. No check is needed yet: cut the King off first.',
    key: 'c3-g7',
    light: { d2: 'king', c3: 'queen', g6: 'knight' },
    dark: { f9: 'king', d6: 'pawn', e8: 'pawn', d1: 'bishop' },
    tail: 'i5',
  },
  {
    id: 'one-step',
    title: 'One small step',
    hint: 'The Dragon Head holds the rank. The Sun needs one quiet step to get close enough.',
    key: 'g6-g7',
    light: { g1: 'king', g6: 'sun', c8: 'light-dragon-head' },
    dark: { f9: 'king', h7: 'pawn', g8: 'pawn' },
    tail: 'e5',
  },
  {
    id: 'back-to-the-coast',
    title: 'Back to the Coast',
    hint: 'A Dragon Head may return to the Coast once it is open. Attack the King from that side.',
    key: 'i7-a7',
    light: { g1: 'king', i7: 'light-dragon-head', h8: 'rook' },
    dark: { b9: 'king', d6: 'pawn', c8: 'pawn', b1: 'knight' },
    tail: 'e5',
  },
];

/** The game a puzzle starts from: light to move, the Coast open. */
export function puzzleGame({ light, dark, tail }: Puzzle): GameState {
  const position: Position = { [tail]: { side: 'neutral', piece: 'dragon-tail', moved: true } };
  for (const [side, pieces] of Object.entries({ light, dark })) {
    for (const [at, piece] of Object.entries(pieces)) {
      const home = piece === 'pawn' && { home: `${at[0]}${side === 'light' ? 2 : 8}` };
      position[at] = { side, piece, moved: true, ...home };
    }
  }
  const { id, version } = ruleset;
  return newGame(createRules(), { id, version }, { position, turn: 'light', coastOpen: true });
}

/** The moves that checkmate at once. */
export const matingMoves = (game: GameState): GeneratedMove[] =>
  game.legal.filter((m) => {
    const { result } = playMove(game, m);
    return result.status === 'win' && result.winner === game.turn;
  });

/** What a tap did, for the words beside the board. */
export type PuzzleNote =
  | 'none'
  | 'select'
  /** The first move was found, and dark has answered. */
  | 'first'
  /** A legal move that lets the King get away: nothing was played. */
  | 'wrong'
  /** After the first move, a move that is not checkmate: nothing was played. */
  | 'not-mate'
  | 'solved';

export interface PuzzleStep {
  model: Model;
  note: PuzzleNote;
}

export const beginPuzzle = (puzzle: Puzzle): PuzzleStep => ({
  model: fromGame(puzzleGame(puzzle)),
  note: 'none',
});

/** Dark's answer: a King move when there is one, else the first legal move. */
const answer = (game: GameState): GeneratedMove =>
  game.legal.find((m) => m.piece === 'king') ?? game.legal[0]!;

export function tapPuzzle(puzzle: Puzzle, model: Model, at: string): PuzzleStep {
  if (model.game.result.status !== 'ongoing') return { model, note: 'solved' };
  const begun = model.game.moves.length > 0;
  const next = click(model, at);
  if (next.game === model.game) {
    return { model: next, note: next.selected ? 'select' : begun ? 'first' : 'none' };
  }
  const back = { ...model, selected: null };
  if (begun) {
    return next.game.result.status === 'win'
      ? { model: next, note: 'solved' }
      : { model: back, note: 'not-mate' };
  }
  const played = next.game.moves.at(-1)!;
  if (`${played.from}-${played.to}` !== puzzle.key) return { model: back, note: 'wrong' };
  return { model: playFor(next, answer(next.game)), note: 'first' };
}

/** Dark's last move, in notation, once it has answered. */
export const answerPlayed = (model: Model): string | undefined =>
  model.game.moves[1] && toNotation(model.game.moves[1]);
