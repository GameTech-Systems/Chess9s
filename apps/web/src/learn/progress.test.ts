import { describe, expect, it } from 'vitest';
import type { Store } from '../game/guest';
import { LESSONS } from './lessons';
import { loadProgress, markDone, nextLesson, saveProgress, EMPTY } from './progress';

const memory = (): Store & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
};

describe('lesson progress', () => {
  it('starts empty, at the first lesson', () => {
    expect(loadProgress(memory())).toEqual(EMPTY);
    expect(nextLesson(EMPTY)).toBe(0);
  });

  it('is kept in the browser, and comes back', () => {
    const store = memory();
    saveProgress(store, markDone(EMPTY, LESSONS[0]!.id));
    saveProgress(store, markDone(loadProgress(store), LESSONS[1]!.id));
    expect(loadProgress(store).done).toEqual([LESSONS[0]!.id, LESSONS[1]!.id]);
    expect(nextLesson(loadProgress(store))).toBe(2);
  });

  it('resumes at the first lesson not done, even when an earlier one was skipped', () => {
    const p = markDone(markDone(EMPTY, LESSONS[1]!.id), LESSONS[2]!.id);
    expect(nextLesson(p)).toBe(0);
  });

  it('counts a finished set as finished: resume starts the first lesson again', () => {
    const all = LESSONS.reduce((p, l) => markDone(p, l.id), EMPTY);
    expect(nextLesson(all)).toBe(0);
    expect(all.done).toHaveLength(7);
  });

  it('never repeats a lesson', () => {
    const p = markDone(markDone(EMPTY, LESSONS[0]!.id), LESSONS[0]!.id);
    expect(p.done).toEqual([LESSONS[0]!.id]);
  });

  it('ignores anything in storage that is not its own record', () => {
    for (const bad of [
      '',
      'not json',
      '{"v":2}',
      '{"v":1,"done":"x"}',
      '{"v":1,"done":[5,"nope"]}',
    ]) {
      const store = memory();
      store.setItem('chess9s.learn', bad);
      expect(loadProgress(store).done).toEqual([]);
    }
    const store = memory();
    store.setItem('chess9s.learn', JSON.stringify({ v: 1, done: ['board', 'nope', 'board'] }));
    expect(loadProgress(store).done).toEqual(['board']);
  });

  it('works without storage, and when storage refuses', () => {
    expect(loadProgress(null)).toEqual(EMPTY);
    expect(() => saveProgress(null, EMPTY)).not.toThrow();
    const broken: Store = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {},
    };
    expect(loadProgress(broken)).toEqual(EMPTY);
    expect(() => saveProgress(broken, markDone(EMPTY, 'board'))).not.toThrow();
  });
});
