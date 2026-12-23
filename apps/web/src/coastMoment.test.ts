import { describe, expect, it } from 'vitest';
import { coastJustOpened } from './coastMoment';
import { click, newModel, undo } from './game/session';

describe('the moment the Coast opens', () => {
  it('is the Tail landing on e5, and not an undo, another move or a game opened later on', () => {
    const start = newModel();
    const opened = click(click(start, 'a5'), 'e5');
    expect(opened.game.coastOpen).toBe(true);
    expect(coastJustOpened(start.game, opened.game)).toBe(true);
    expect(coastJustOpened(opened.game, undo(opened).game)).toBe(false);
    const next = click(click(opened, 'e2'), 'e4');
    expect(coastJustOpened(opened.game, next.game)).toBe(false);
    expect(coastJustOpened(start.game, next.game)).toBe(false);
  });
});
