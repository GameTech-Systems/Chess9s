// "Learn by playing" (S106): the page, the offers to open it, and the words beside the board. What a
// tap does is in learn/play.test.ts; the browser script apps/web/scripts/e2e-learn.mjs plays every
// lesson by clicking.
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { App, canonicalOf, pageOf, titleOf } from './App';
import { feedback, pieceLabel } from './Learn';
import { RulesScreen } from './Rules';
import { LEARN_OFFER, LEARN_PATH } from './links';
import { findRuleset } from './game/rules';
import type { Store } from './game/guest';
import { LESSONS } from './learn/lessons';
import type { Note } from './learn/play';
import { markDone, saveProgress, EMPTY } from './learn/progress';
import { preloadPages } from './pages';

beforeAll(preloadPages);

const memory = (): Store => {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
};

describe('the Learn page', () => {
  it('is at /learn, with its own title, subtitle and canonical address', () => {
    expect(LEARN_PATH).toBe('/learn');
    expect(pageOf('/learn')).toBe('learn');
    expect(pageOf('/learn/')).toBe('learn');
    expect(titleOf('learn')).toBe('Learn by playing · Chess Nines');
    expect(canonicalOf('/learn/')).toBe('https://chess9s.com/learn');
    expect(renderToStaticMarkup(<App path="/learn" />)).toContain('Learn by playing');
  });

  it('opens at lesson 1, with the board, the words, a way to skip and the skip link', () => {
    const html = renderToStaticMarkup(<App path="/learn" store={memory()} />);
    expect(html).toContain('Lesson 1 of 7');
    expect(html).toContain('The board');
    for (const word of ['Coast', 'void', 'Center', 'Phoenix Nest']) expect(html).toContain(word);
    expect(html).toContain('Make a first move: the pawn on e2 goes to e4.');
    expect(html).toContain('Show me');
    expect(html).toContain('Skip this lesson');
    expect(html).toContain('Skip to the board');
    expect(html).toContain('<svg');
  });

  it('lists the seven lessons, each reachable, the finished ones marked', () => {
    const store = memory();
    saveProgress(store, markDone(markDone(EMPTY, LESSONS[0]!.id), LESSONS[2]!.id));
    const html = renderToStaticMarkup(<App path="/learn" store={store} />);
    expect(html.match(/class="lesson-step"/g)).toHaveLength(7);
    expect(html.match(/data-done=""/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Lesson 1, The board, done"');
    expect(html).toContain('aria-label="Lesson 2, Open the Coast"');
    // Lesson 2 was not done: resume there, not at the lesson after the last one done.
    expect(html).toContain('Lesson 2 of 7');
    expect(html).toContain('aria-current="step"');
  });

  it('resumes at the first lesson not done', () => {
    const store = memory();
    saveProgress(
      store,
      LESSONS.slice(0, 3).reduce((p, l) => markDone(p, l.id), EMPTY),
    );
    const html = renderToStaticMarkup(<App path="/learn" store={store} />);
    expect(html).toContain('Lesson 4 of 7');
    expect(html).toContain('The Sun and the Moon');
  });

  it('works without storage', () => {
    expect(renderToStaticMarkup(<App path="/learn" store={null} />)).toContain('Lesson 1 of 7');
  });

  it('leaves the other pages and their footer links as they were', () => {
    const footer = renderToStaticMarkup(<App path="/learn" />).split('<footer')[1] ?? '';
    expect(footer).toContain('Back to the game');
    expect(footer).toContain('href="/how-to-play"');
  });
});

describe('the offers to learn', () => {
  it('the home page offers it, as a link to /learn', () => {
    const html = renderToStaticMarkup(<App path="/" />);
    expect(LEARN_OFFER).toBe('Learn by playing (about 3 minutes)');
    expect(html).toMatch(
      /<a href="\/learn" data-learn-offer="">Learn by playing \(about 3 minutes\)<\/a>/,
    );
  });

  it('the Quick Start Guide offers it; a rules screen opened elsewhere does not', () => {
    const standard = findRuleset('standard-2p')!;
    const guide = renderToStaticMarkup(
      <RulesScreen
        heading="Quick Start Guide"
        learn
        ruleset={standard}
        missing={[]}
        onClose={() => {}}
      />,
    );
    expect(guide).toContain('href="/learn"');
    expect(guide).toContain(LEARN_OFFER);
    const plain = renderToStaticMarkup(
      <RulesScreen ruleset={standard} missing={[]} onClose={() => {}} />,
    );
    expect(plain).not.toContain('data-learn-offer');
  });
});

describe('the words beside the board', () => {
  it('say the task, then the hint, the result, or what to tap, in plain words', () => {
    const notes: Note[] = ['none', 'select', 'hint', 'square', 'piece', 'played', 'done'];
    for (const lesson of LESSONS) {
      for (const note of notes) {
        const text = feedback(lesson, note, '');
        expect(text.length, `${lesson.id} ${note}`).toBeGreaterThan(10);
        // Plain words: no project shorthand (D85).
        expect(text).not.toMatch(/\b[DIS]\d{2,3}\b|provisional|decision \d{4}/i);
      }
      expect(feedback(lesson, 'none', '')).toBe(lesson.task);
      expect(feedback(lesson, 'hint', '')).toBe(lesson.hint);
      expect(feedback(lesson, 'played', '')).toBe(lesson.after);
    }
  });

  it('name the piece to start with', () => {
    expect(feedback(LESSONS[1]!, 'piece', '')).toContain('Dragon Tail on a5');
    expect(feedback(LESSONS[2]!, 'piece', '')).toContain('Dragon Head on a1');
    expect(feedback(LESSONS[0]!, 'piece', '')).toContain('Pawn on e2');
  });

  it('add how the game ended after the last lesson', () => {
    expect(feedback(LESSONS[6]!, 'played', 'Checkmate · Light wins')).toContain(
      'Checkmate · Light wins',
    );
    expect(pieceLabel('light-dragon-head')).toBe('Dragon Head');
    expect(pieceLabel('dragon-tail')).toBe('Dragon Tail');
  });
});
