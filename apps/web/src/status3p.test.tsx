import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { statusLabel, statusMeaning } from './game/rules';
import { RulePicker, THREE_PLAYER_WINS } from './RulePicker';
import { App } from './App';
import { preloadPages } from './pages';
import { boardData } from './board/data';

beforeAll(preloadPages);

describe('status meanings (D100)', () => {
  it('keeps the short labels and adds the agreed line', () => {
    expect(statusLabel('candidate')).toBe('Balance-tested');
    expect(statusMeaning('candidate')).toBe(
      'Computer self-play found the sides even. Human playtests come next.',
    );
    expect(statusMeaning('experimental')).toBe('Still being tested. It may change.');
    expect(statusMeaning('official')).toBe('Adopted after public discussion.');
  });
  it('shows a meaning beside every ruleset card in the picker', () => {
    for (const players of [2, 3] as const) {
      const html = renderToStaticMarkup(<RulePicker players={players} onPick={() => {}} />);
      expect(html).toContain('data-status-meaning');
      expect(html).toMatch(/Computer self-play found the sides even|Still being tested/);
    }
  });
  it('shows it on the rules page and How to play', () => {
    expect(renderToStaticMarkup(<App path="/rules/standard-2p" />)).toContain(
      'data-status-meaning',
    );
    expect(renderToStaticMarkup(<App path="/how-to-play" />)).toContain('data-status-meaning');
  });
});

describe('picker first choice and 3-player explainer', () => {
  it('marks 2-player Standard as the place to start', () => {
    const html = renderToStaticMarkup(<RulePicker players={2} onPick={() => {}} />);
    expect(html).toContain('data-start-here');
    expect(html.indexOf('Start here')).toBeLessThan(html.indexOf('Easy Start'));
  });
  it('explains the three seats, the turn order and how each side wins', () => {
    const html = renderToStaticMarkup(<RulePicker players={3} onPick={() => {}} />);
    expect(html).toContain('data-explainer="3p"');
    expect(html).toContain('Dark</strong> sits at the far side');
    expect(html).toContain('Light</strong> sits at the near side');
    expect(html).toContain('Dragon</strong> sits on the Coast side');
    expect(html).toContain('dark, light, Dragon');
    expect(THREE_PLAYER_WINS).toHaveLength(3);
    expect(html).toContain('Chess Nines board');
  });
  it('is not shown on the 2-player tab', () => {
    expect(renderToStaticMarkup(<RulePicker players={2} onPick={() => {}} />)).not.toContain(
      'data-explainer',
    );
  });
});

describe('the Phoenix Nest (I54)', () => {
  it('renames the square for players and keeps the data id', () => {
    const labels = JSON.stringify(boardData);
    expect(labels).not.toContain('Ting Yang');
    expect(labels).toContain('Phoenix Nest');
    expect(labels).toContain('"ting-yang"');
    const rules = readFileSync(new URL('../../../docs/RULES.md', import.meta.url), 'utf8');
    expect(rules).not.toContain('Ting Yang');
    expect(rules).toContain('Phoenix Nest');
  });
});

describe('the 3-player explainer board stays in its box (I55)', () => {
  it('resets the global .board size so it cannot overflow the 9rem wrapper', () => {
    const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
    const rule = /\.explainer-board \.board\s*\{([^}]*)\}/.exec(css);
    expect(rule, 'a ".explainer-board .board" rule').not.toBeNull();
    const body = rule![1]!;
    expect(body).toMatch(/width:\s*100%/);
    expect(body).toMatch(/min-width:\s*0/);
    expect(body).toMatch(/max-width:\s*none/);
  });
});

describe("the explainer's line for the last King matches the rulesets", () => {
  const defeat = (id: string) => {
    const file = JSON.parse(
      readFileSync(new URL(`../../../rules/rulesets/${id}.json`, import.meta.url), 'utf8'),
    ) as { overrides?: Record<string, unknown>; settings?: Record<string, unknown> };
    return (file.overrides ?? file.settings ?? {})['dragon.3p.defeat'] ?? 'tail-or-pieces-in-duel';
  };
  const line = THREE_PLAYER_WINS.find((w) => w.side === 'The last King')!.line;

  it('says both are needed, as Standard (3-player) and Good Practice have it', () => {
    expect(defeat('heavy-h3-3p')).toBe('pieces-and-tail');
    expect(defeat('draft-3p')).toBe('pieces-and-tail');
    expect(line).toMatch(
      /capturing both Dragon Heads, the Sun and the Moon,? and checkmating the Tail/,
    );
    expect(line).not.toMatch(/\bor\b(?! the)/);
  });

  it('says either is enough only for Easy Start, which keeps the default', () => {
    expect(defeat('easy-3p')).toBe('tail-or-pieces-in-duel');
    expect(line).toMatch(/Easy Start[^.]*either/i);
  });
});

describe('how the computer found the sides, on the Standard (3-player) page only (D106)', () => {
  const page = (id: string) => renderToStaticMarkup(<App path={`/rules/${id}`} />);

  it('gives the results of the full depth-3 run, as the report has them', () => {
    const html = page('heavy-h3-3p');
    expect(html).toContain('data-self-play=""');
    expect(html).toContain('How the computer found the sides');
    expect(html).toContain('2,076 games');
    expect(html).toContain('Dark 31.0%, Light 32.2% and Dragon 36.8%');
    expect(html).toContain('28–38%');
    const report = readFileSync(
      new URL('../../../docs/fairness/heavy-h3-3p.depth3-full.md', import.meta.url),
      'utf8',
    );
    expect(report).toContain('31.0% (29.1–33.0%)');
    expect(report).toContain('32.2% (30.2–34.2%)');
    expect(report).toContain('36.8% (34.8–38.9%)');
    expect(report).toContain('2076');
  });

  it('is on no other rules page: the other rulesets have no full run', () => {
    for (const id of ['standard-2p', 'draft-3p', 'easy-3p', 'standard-3p', 'light-3p']) {
      expect(page(id), id).not.toContain('data-self-play');
    }
  });
});
