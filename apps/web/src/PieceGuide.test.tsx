import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HOME_PRESETS, listRulesets } from './game/rules';
import { GUIDE_2P, GUIDE_3P, guideBoard, PieceGuide } from './PieceGuide';

const info = (id: string) => listRulesets().find((r) => r.id === id)!;
const reach = (id: string, item: string) => {
  const r = info(id);
  const found = (r.players === 3 ? GUIDE_3P : GUIDE_2P).find((g) => g.id === item)!;
  return guideBoard(found, r).reach;
};

describe('the pieces in the Quick Start Guide', () => {
  it('shows a piece with moves for every item, under every preset', () => {
    for (const id of [...HOME_PRESETS[2], ...HOME_PRESETS[3]]) {
      for (const item of ['head', 'sun-moon', 'tail', 'void']) {
        expect(reach(id, item).length, `${id} ${item}`).toBeGreaterThan(0);
      }
    }
  });

  it("draws each ruleset's own moves", () => {
    // The Tail jumps between the squares of rank 5; the Sun takes one step.
    expect(reach('standard-2p', 'tail')).toEqual(['e5', 'i5']);
    expect(reach('standard-2p', 'sun-moon')).toHaveLength(8);
    // The Standard Queen stops short of the void except over E5; the Easy Start Queen crosses it.
    expect(reach('standard-2p', 'void')).not.toContain('d6');
    expect(reach('standard-2p', 'void')).toContain('f6');
    expect(reach('easy-2p', 'void')).toContain('d6');
    // The 3-player Head goes three squares, the 2-player one as far as the way is clear.
    expect(reach('standard-2p', 'head')).toContain('d9');
    expect(reach('heavy-h3-3p', 'head')).not.toContain('d9');
  });

  it('names who may stand on E5 as the ruleset has it, and lists the squares for a screen reader', () => {
    const html = renderToStaticMarkup(<PieceGuide ruleset={info('standard-2p')} />);
    expect(html).toContain('May stand on E5: ');
    expect(html).toContain('From a5: e5, i5.');
    expect(html.match(/data-guide=/g)).toHaveLength(4);
  });
});
