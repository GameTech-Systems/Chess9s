// Old records and share links keep working after a ruleset version changes (S110, audit row 13).
// An archived version is replayed from its lock, so a game record made under it still opens and
// replays to the same position and result, and a share link made from its settings still opens
// the builder with exactly those settings. Versions kept without a lock (draft-3p 0.4.0, decision
// 0027: never a Candidate) do not replay: opening one is refused in plain words, never a crash.
import { playMove, stateKey } from '@chess9s/engine';
import { describe, expect, it } from 'vitest';
import { customFrom, startBuilder } from './custom';
import { openRecord, recordJson } from './record';
import { createRulesFor, customInfo, findRuleset, rulesetValues } from './rules';
import { newModel } from './session';
import { parseShareLink, shareLink } from './share';

const LOCKED = [
  { id: 'draft-3p', version: '0.3.0' },
  { id: 'standard-3p', version: '0.2.0' },
  { id: 'standard-3p', version: '0.1.0' },
  { id: 'easy-3p', version: '0.1.0' },
];

describe.each(LOCKED)('a game record made under $id $version (archived, with a lock)', (ref) => {
  const info = findRuleset(ref.id, ref.version)!;

  it('is found, marked archived, and is not the current version', () => {
    expect(info.archived).toBe(true);
    expect(info.version).toBe(ref.version);
    expect(findRuleset(ref.id)!.version).not.toBe(ref.version);
  });

  it('opens and replays move for move to the same position, under that version', () => {
    let { game } = newModel(createRulesFor(info), info);
    for (let i = 0; i < 40 && game.result.status === 'ongoing'; i++)
      game = playMove(game, game.legal[0]!);
    expect(game.moves.length).toBeGreaterThan(0);
    const text = recordJson(game, '2026-11-01');
    expect(JSON.parse(text).ruleset).toMatchObject(ref);
    const opened = openRecord(text);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.info.version).toBe(ref.version);
    expect(stateKey(opened.game)).toBe(stateKey(game));
    expect(opened.game.result).toEqual(game.result);
  });

  it('a share link made from its settings opens the builder with the same settings', () => {
    const values = rulesetValues(ref.id, ref.version);
    const state = { ...startBuilder(ref.id), name: 'Old', values, players: 3 as const };
    const link = shareLink(state);
    const back = parseShareLink(link.slice(link.indexOf('#')));
    expect(back?.values).toEqual(values);
    expect(back?.players).toBe(3);
    const custom = customInfo(customFrom(back!, 'custom-1'));
    expect(createRulesFor(custom).values).toEqual(createRulesFor(info).values);
  });
});

describe('a record under a version kept without a lock (draft-3p 0.4.0)', () => {
  const kept = findRuleset('draft-3p', '0.4.0')!;

  it('is found as archived, and a record of it is refused in plain words', () => {
    expect(kept.archived).toBe(true);
    const current = findRuleset('draft-3p')!;
    const { game } = newModel(createRulesFor(current), current);
    const text = recordJson(game, '2026-11-01').replace(/"version": "[^"]*"/, '"version": "0.4.0"');
    const opened = openRecord(text);
    expect(opened.ok).toBe(false);
    if (!opened.ok)
      expect(opened.problem).toBe('This game record could not be replayed on its ruleset.');
  });

  it('a record naming a version that is not known at all is refused as unknown', () => {
    const current = findRuleset('draft-3p')!;
    const { game } = newModel(createRulesFor(current), current);
    const text = recordJson(game, '2026-11-01').replace(/"version": "[^"]*"/, '"version": "0.0.1"');
    const opened = openRecord(text);
    expect(opened.ok).toBe(false);
    if (!opened.ok) expect(opened.problem).toMatch(/draft-3p 0\.0\.1.*not known/);
  });
});
