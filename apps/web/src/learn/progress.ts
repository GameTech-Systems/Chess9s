// Which lessons and puzzles were finished, kept in this browser's local storage (S106). Nothing leaves the
// device. Anything in storage that is not this record is ignored, and a refusal by the browser
// (private window, blocked or full storage) is not an error: the lessons work without it.
import type { Store } from '../game/guest';
import { LESSONS } from './lessons';
import { PUZZLES } from './puzzles';

export interface Progress {
  /** The ids of the finished lessons, in the order they were finished. */
  done: string[];
}

export const EMPTY: Progress = { done: [] };

/** What progress is kept for: its storage key, and the ids it knows. */
export interface Course {
  key: string;
  ids: readonly string[];
}

export const LESSON_COURSE: Course = { key: 'chess9s.learn', ids: LESSONS.map((l) => l.id) };
export const PUZZLE_COURSE: Course = { key: 'chess9s.puzzles', ids: PUZZLES.map((p) => p.id) };

export function loadProgress(store: Store | null, { key, ids }: Course = LESSON_COURSE): Progress {
  const known = (id: unknown): id is string => ids.includes(id as string);
  try {
    const raw = store?.getItem(key);
    if (!raw) return EMPTY;
    const saved = JSON.parse(raw) as { v?: unknown; done?: unknown };
    if (saved.v !== 1 || !Array.isArray(saved.done)) return EMPTY;
    return { done: [...new Set(saved.done.filter(known))] };
  } catch {
    return EMPTY;
  }
}

export function saveProgress(
  store: Store | null,
  progress: Progress,
  { key }: Course = LESSON_COURSE,
): void {
  try {
    store?.setItem(key, JSON.stringify({ v: 1, done: progress.done }));
  } catch {
    // Storage is refused: the lessons still work, they just do not remember.
  }
}

export const markDone = (progress: Progress, id: string): Progress =>
  progress.done.includes(id) ? progress : { done: [...progress.done, id] };

/**
 * The lesson to open: the first one not finished (a skipped one is offered again), or the first
 * when every lesson is finished.
 */
export function nextLesson(progress: Progress, { ids }: Course = LESSON_COURSE): number {
  const at = ids.findIndex((id) => !progress.done.includes(id));
  return at === -1 ? 0 : at;
}
