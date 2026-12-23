import { useEffect, useRef, useState } from 'react';
import { Board } from './board/Board';
import { boardData, pieceLetters } from './board/data';
import type { Store } from './game/guest';
import { highlights } from './game/session';
import { loadProgress, markDone, nextLesson, PUZZLE_COURSE, saveProgress } from './learn/progress';
import {
  answerPlayed,
  beginPuzzle,
  PUZZLES,
  tapPuzzle,
  type Puzzle,
  type PuzzleNote,
} from './learn/puzzles';

/** The words beside the board after a tap. `answer` is dark's move, once it has made one. */
export function puzzleFeedback(note: PuzzleNote, answer: string | undefined): string {
  switch (note) {
    case 'none':
      return 'Light moves first and checkmates on the second move, whatever dark answers.';
    case 'select':
      return answer
        ? `Dark answered ${answer}. Which marked square is checkmate?`
        : 'The marked squares are the legal moves.';
    case 'first':
      return `That is the move. Dark answered ${answer}. Now find the checkmate.`;
    case 'wrong':
      return 'The dark King gets away after that move. Try another.';
    case 'not-mate':
      return 'That is not checkmate. Look again: there is one from here.';
    case 'solved':
      return 'Checkmate. Light wins.';
  }
}

function PuzzleView({
  puzzle,
  index,
  done,
  onSolved,
  onNext,
}: {
  puzzle: Puzzle;
  index: number;
  done: boolean;
  onSolved: () => void;
  onNext: () => void;
}) {
  const [{ model, note }, setStep] = useState(() => beginPuzzle(puzzle));
  const [hint, setHint] = useState(false);
  const next = useRef<HTMLButtonElement>(null);
  const solved = note === 'solved';
  useEffect(() => {
    if (!solved) return;
    onSolved();
    next.current?.focus();
  }, [solved]);

  return (
    <div className="table learn" data-puzzle={puzzle.id}>
      <div className="table-board">
        <Board
          board={boardData}
          pieceLetters={pieceLetters}
          seat="light"
          players={2}
          position={model.game.position}
          highlights={highlights(model)}
          onSquareClick={(at) => setStep((s) => tapPuzzle(puzzle, s.model, at))}
          target
        />
      </div>
      <aside className="panel">
        <section className="lesson-card" aria-labelledby="lesson-title">
          <p className="facts small">
            Puzzle {index + 1} of {PUZZLES.length} · checkmate in two
            {done && ' · done'}
          </p>
          <h2 id="lesson-title" tabIndex={-1}>
            {puzzle.title}
          </h2>
          <p
            className="status"
            role="status"
            data-note={note}
            data-solved={solved ? '' : undefined}
          >
            {puzzleFeedback(note, answerPlayed(model))}
          </p>
          {hint && !solved && <p data-hint="">{puzzle.hint}</p>}
          {solved && (
            <button ref={next} type="button" className="again play" onClick={onNext}>
              {index === PUZZLES.length - 1 ? 'Back to the first puzzle' : 'Next puzzle'}
            </button>
          )}
        </section>
        <div className="lesson-actions">
          {!solved && !hint && model.game.moves.length === 0 && (
            <button type="button" className="again" onClick={() => setHint(true)}>
              Hint
            </button>
          )}
          {model.game.moves.length > 0 && (
            <button type="button" className="again" onClick={() => setStep(beginPuzzle(puzzle))}>
              Start again
            </button>
          )}
          {!solved && (
            <button type="button" className="again" onClick={onNext}>
              Skip this puzzle
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

/** Checkmate puzzles on Standard (2-player), played on the board like the lessons. */
export function Puzzles({
  store = null,
  linkTo,
}: {
  store?: Store | null;
  /** In-app navigation for the link back to the home page. */
  linkTo?: (to: string) => (e: React.MouseEvent) => void;
}) {
  const [progress, setProgress] = useState(() => loadProgress(store, PUZZLE_COURSE));
  const [index, setIndex] = useState(() => nextLesson(progress, PUZZLE_COURSE));
  const first = useRef(true);
  useEffect(() => {
    // After the first puzzle is shown, a change of puzzle puts the reader at its heading.
    if (first.current) first.current = false;
    else document.getElementById('lesson-title')?.focus();
  }, [index]);
  const puzzle = PUZZLES[index]!;
  return (
    <section className="learn-page" aria-label="Checkmate puzzles">
      <nav className="lesson-steps" aria-label="Puzzles">
        <ol>
          {PUZZLES.map((p, i) => {
            const done = progress.done.includes(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className="lesson-step"
                  aria-current={i === index ? 'step' : undefined}
                  data-done={done ? '' : undefined}
                  aria-label={`Puzzle ${i + 1}, ${p.title}${done ? ', done' : ''}`}
                  onClick={() => setIndex(i)}
                >
                  {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <PuzzleView
        key={puzzle.id}
        puzzle={puzzle}
        index={index}
        done={progress.done.includes(puzzle.id)}
        onSolved={() => {
          const next = markDone(progress, puzzle.id);
          setProgress(next);
          saveProgress(store, next, PUZZLE_COURSE);
        }}
        onNext={() => setIndex((index + 1) % PUZZLES.length)}
      />
      <p>
        <a href="/" onClick={linkTo?.('/')}>
          Back to the home page
        </a>
      </p>
    </section>
  );
}
