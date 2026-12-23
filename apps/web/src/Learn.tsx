import { useEffect, useRef, useState } from 'react';
import { Board } from './board/Board';
import { boardData, pieceLetters } from './board/data';
import { statusLine } from './game/session';
import type { Store } from './game/guest';
import { PUZZLES_PATH } from './links';
import { LESSONS, lessonGame, type Lesson } from './learn/lessons';
import { begin, lessonHighlights, solved, tap, type Note, type Step } from './learn/play';
import { loadProgress, markDone, nextLesson, saveProgress, type Progress } from './learn/progress';

/** "light-dragon-head" is read as "Dragon Head": the side is the board's to show. */
export function pieceLabel(id: string): string {
  return id
    .replace(/^(light|dark)-/, '')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** The words beside the board after a tap. Plain words (D85); the lesson's own text where it has some. */
export function feedback(lesson: Lesson, note: Note, over: string): string {
  switch (note) {
    case 'none':
      return lesson.task;
    case 'select':
      return `The marked squares are the legal moves. ${lesson.task}`;
    case 'hint':
      return lesson.hint;
    case 'square':
      return 'That square is not marked. Tap a marked square, or tap the piece again to put it down.';
    case 'piece':
      return `Start with the piece for this lesson: tap the ${pieceLabel(lessonGame(lesson).position[lesson.from]!.piece)} on ${lesson.from}.`;
    case 'played':
    case 'done':
      return over ? `${lesson.after} ${over}` : lesson.after;
  }
}

/** One lesson: the board, the words and the buttons. Remounted for each lesson, so it starts fresh. */
function LessonView({
  lesson,
  index,
  done,
  onSolved,
  onNext,
}: {
  lesson: Lesson;
  index: number;
  done: boolean;
  onSolved: () => void;
  onNext: () => void;
}) {
  const [step, setStep] = useState<Step>(() => begin(lesson));
  const { model, note } = step;
  const isSolved = solved(model);
  const next = useRef<HTMLButtonElement>(null);
  const reported = useRef(false);
  const last = index === LESSONS.length - 1;
  const over = model.game.result.status === 'ongoing' ? '' : statusLine(model.game);

  useEffect(() => {
    if (!isSolved || reported.current) return;
    reported.current = true;
    onSolved();
    next.current?.focus();
  }, [isSolved, onSolved]);

  const restart = () => {
    reported.current = false;
    setStep(begin(lesson));
  };
  const showMe = () => setStep({ model: { ...model, selected: lesson.from }, note: 'select' });

  return (
    <div className="table learn" data-lesson={lesson.id}>
      <div className="table-board">
        <Board
          board={boardData}
          pieceLetters={pieceLetters}
          seat="light"
          players={2}
          position={model.game.position}
          highlights={lessonHighlights(lesson, model)}
          onSquareClick={(at) => setStep((s) => tap(lesson, s.model, at))}
          target
        />
      </div>

      <aside className="panel">
        <section className="lesson-card" aria-labelledby="lesson-title">
          <p className="facts small" data-lesson-count="">
            Lesson {index + 1} of {LESSONS.length}
            {done && ' · done'}
          </p>
          <h2 id="lesson-title" tabIndex={-1}>
            {lesson.title}
          </h2>
          <p data-lesson-text="">{lesson.text}</p>
          <p
            className="status"
            role="status"
            data-note={note}
            data-solved={isSolved ? '' : undefined}
            {...(over && { 'data-result': model.game.result.status })}
          >
            {feedback(lesson, note, over)}
          </p>
          {isSolved && (
            <button ref={next} type="button" className="again play" onClick={onNext}>
              {last ? 'Finish' : 'Next lesson'}
            </button>
          )}
        </section>

        <div className="lesson-actions">
          {!isSolved && (
            <button type="button" className="again" onClick={showMe}>
              Show me
            </button>
          )}
          {isSolved && (
            <button type="button" className="again" onClick={restart}>
              Try it again
            </button>
          )}
          {!isSolved && (
            <button type="button" className="again" onClick={onNext} data-skip="">
              Skip this lesson
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

/**
 * "Learn by playing" (S106): seven short lessons on Standard (2-player). Optional: progress is kept
 * in this browser, any lesson can be skipped or opened from the list, and it all works offline.
 */
export function Learn({
  store = null,
  linkTo,
  onPlay,
}: {
  store?: Store | null;
  /** In-app navigation for the link back to the home page. */
  linkTo?: (to: string) => (e: React.MouseEvent) => void;
  /** Start a Standard game. */
  onPlay: () => void;
}) {
  const [progress, setProgress] = useState<Progress>(() => loadProgress(store));
  const [index, setIndex] = useState(() => nextLesson(loadProgress(store)));
  const heading = useRef<HTMLElement | null>(null);
  const first = useRef(true);
  const finished = index >= LESSONS.length;

  useEffect(() => {
    // After the first lesson is shown, a change of lesson puts the reader at its heading.
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current = document.getElementById(finished ? 'learn-done-title' : 'lesson-title');
    heading.current?.focus();
  }, [index, finished]);

  const solvedNow = (id: string) => {
    setProgress((p) => {
      const next = markDone(p, id);
      saveProgress(store, next);
      return next;
    });
  };
  const lesson = LESSONS[index];

  return (
    <section className="learn-page" aria-label="Learn by playing">
      <nav className="lesson-steps" aria-label="Lessons">
        <ol>
          {LESSONS.map((l, i) => (
            <li key={l.id}>
              <button
                type="button"
                className="lesson-step"
                aria-current={i === index ? 'step' : undefined}
                data-done={progress.done.includes(l.id) ? '' : undefined}
                aria-label={`Lesson ${i + 1}, ${l.title}${progress.done.includes(l.id) ? ', done' : ''}`}
                onClick={() => setIndex(i)}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {lesson ? (
        <LessonView
          key={lesson.id}
          lesson={lesson}
          index={index}
          done={progress.done.includes(lesson.id)}
          onSolved={() => solvedNow(lesson.id)}
          onNext={() => setIndex(index + 1)}
        />
      ) : (
        <div className="lesson-finish" data-finished="">
          <h2 id="learn-done-title" tabIndex={-1}>
            {progress.done.length === LESSONS.length
              ? 'You know the basics'
              : 'That is the end of the lessons'}
          </h2>
          <p>
            Pieces move on marked squares, the Coast opens with the Dragon Tail, and the game ends
            in checkmate. The Standard game is next.
          </p>
          <div className="lesson-actions">
            <button type="button" className="again play" onClick={onPlay} data-start-game="">
              Play a game of Standard
            </button>
            <button type="button" className="again" onClick={() => setIndex(0)}>
              Start the lessons again
            </button>
            <a href={PUZZLES_PATH} onClick={linkTo?.(PUZZLES_PATH)}>
              Try the checkmate puzzles
            </a>
            <a href="/" onClick={linkTo?.('/')}>
              Back to the home page
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
