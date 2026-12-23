import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { boardData, pieceLetters } from './data';
import { markInk } from './view';
import { PieceStyleContext } from '../pieceStyle';

const render = (props: Partial<Parameters<typeof Board>[0]> = {}) =>
  renderToStaticMarkup(<Board board={boardData} pieceLetters={pieceLetters} {...props} />);
const count = (html: string, needle: RegExp) => (html.match(needle) ?? []).length;

describe('Board', () => {
  it("rings each pawn with its starting file's color, and names the color", () => {
    const html = render();
    const ring = (at: string) =>
      new RegExp(
        `data-piece="pawn" data-at="${at}"[^>]*>[\\s\\S]*?data-pawn-ring="([^"]+)" stroke="(#[0-9a-f]{6})"`,
      ).exec(html);
    expect(ring('b2')?.slice(1)).toEqual(['Red', '#ff000e']);
    expect(ring('b8')?.slice(1)).toEqual(['Pink', '#f440ad']);
    expect(html).toMatch(/aria-label="b2, red pawn, light"|<title>b2 · red pawn<\/title>/);
    expect(count(html, /data-pawn-ring="/g)).toBe(12);
  });

  it('keeps the ring of the file a pawn started on after it changes file', () => {
    const html = render({
      position: {
        d3: { piece: 'pawn', side: 'light', home: 'c2', moved: true },
        f1: { piece: 'king', side: 'light', home: 'f1' },
        f9: { piece: 'king', side: 'dark', home: 'f9' },
      },
    });
    expect(html).toMatch(/data-at="d3"[^>]*>[\s\S]*?data-pawn-ring="Orange"/);
  });

  it('draws no ring on the E- and I-file pawns or on other pieces', () => {
    const html = render();
    expect(html).not.toMatch(/data-at="e2"[^>]*>(?:(?!<\/g>)[\s\S])*data-pawn-ring/);
    expect(html).not.toMatch(/data-at="i2"[^>]*>(?:(?!<\/g>)[\s\S])*data-pawn-ring/);
    expect(html).not.toMatch(/data-piece="queen"[^>]*>(?:(?!<\/g>)[\s\S])*data-pawn-ring/);
  });

  it('draws 81 squares', () => {
    expect(count(render(), /data-square="/g)).toBe(81);
  });

  it('places every start-position piece: 37 in a 2-player game (18 + 18 + the Tail)', () => {
    expect(count(render({ players: 2 }), /data-piece="/g)).toBe(37);
  });

  it('places the 3-player start position from the data', () => {
    const three = boardData.setups.find((s) => s.players === 3)!;
    const expected = Object.values(three.pieces).reduce((n, p) => n + Object.keys(p).length, 0);
    expect(count(render({ players: 3 }), /data-piece="/g)).toBe(expected);
  });

  it('draws every piece as a picture, and none as a letter', () => {
    for (const players of [2, 3] as const) {
      const html = render({ players });
      const pieces = count(html, /data-piece="/g);
      expect(count(html, /data-picture="/g)).toBe(pieces);
      expect(html).toMatch(/data-picture="sun">[\s\S]*?<image href="[^"]*sun-1x[^"]*"/);
    }
  });

  it('marks the safe square of a picked-up pawn, and a pawn that cannot be captured, with a shield', () => {
    const html = render({
      onSquareClick: () => {},
      highlights: { targets: [], check: [], movable: [], safe: ['d6'], sheltered: ['b2'] },
    });
    expect(html).toMatch(/data-safe="d6">[\s\S]*?data-shield/);
    expect(html).toMatch(/data-hit="d6"[^>]*aria-label="d6, safe square"/);
    expect(html).toMatch(/aria-label="b2, red pawn, light, cannot be captured"/);
    expect(count(html, /data-shield/g)).toBe(2);
    expect(render()).not.toContain('data-shield');
  });

  it('lights the nine Coast squares when the Coast has just opened', () => {
    const html = render({
      highlights: { targets: [], check: [], movable: [], coastOpened: true },
    });
    const lit = /data-coast-opened=""[^>]*>([\s\S]*?)<\/g>/.exec(html)![1]!;
    expect(count(lit, /<rect/g)).toBe(9);
    expect(render()).not.toContain('data-coast-opened');
  });

  it('puts each piece on its square with its letter from the piece data, when letters are chosen', () => {
    const html = renderToStaticMarkup(
      <PieceStyleContext value={{ style: 'letters', setStyle: () => {} }}>
        <Board board={boardData} pieceLetters={pieceLetters} />
      </PieceStyleContext>,
    );
    expect(html).not.toContain('data-picture');
    expect(html).toMatch(/data-piece="king" data-at="f1"[^>]*>[\s\S]*?>K</);
    expect(html).toMatch(/data-piece="light-dragon-head" data-at="a1"[^>]*>[\s\S]*?>LH</);
  });

  it('draws every special square type from the board data', () => {
    const html = render();
    for (const t of boardData.squareTypes) {
      expect(html, `square type ${t.id}`).toContain(`data-type-${t.id}=""`);
    }
  });

  it('separates the nine Coast squares with 8 identical lines, square to the b file, at every seat view (owner, 29 Nov 2026)', () => {
    const MARGIN = 64;
    const CELL = 100;
    for (const side of boardData.sides) {
      const html = render({ seat: side.id });
      const bars = [
        ...html.matchAll(
          /data-coast-line="" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g,
        ),
      ].map((m) => m.slice(1).map(Number) as [number, number, number, number]);
      expect(bars, `${side.id} seat`).toHaveLength(8);
      const rot = side.view?.rotate ?? 0;
      const horizontal = rot === 0 || rot === 180; // a horizontal bar crosses a vertical Coast file
      const centers = new Set<number>();
      for (const [x, y, w, h] of bars) {
        // Identical: 3 thick, the full width of a Coast square, the same way round everywhere.
        expect([w, h]).toEqual(horizontal ? [CELL, 3] : [3, CELL]);
        // Centered on a boundary between squares: the thin side straddles a grid line, and the
        // long side starts at a square's edge, so it lines up with the b file beside it.
        const across = horizontal ? y + h / 2 : x + w / 2;
        const along = horizontal ? x : y;
        expect((across - MARGIN) % CELL, `${side.id} bar at ${x},${y}`).toBe(0);
        expect(along - MARGIN, `${side.id} bar at ${x},${y}`).toSatisfy(
          (v: number) => v >= 0 && v % CELL === 0,
        );
        centers.add(across);
      }
      expect(centers.size, `${side.id} seat: 8 different boundaries`).toBe(8);
    }
  });

  it('draws the tetrahedron on e5 and the phoenix emblem on i5, not an arrow', () => {
    const html = render();
    expect(html).toContain('data-tetrahedron');
    expect(html).toContain('data-ting-yang');
    expect(html).toMatch(/data-ting-yang=""[^>]*>\s*<image href="[^"]*emblem[^"]*\.svg"/);
    expect(html).not.toContain('data-arrow');
  });

  it('turns the I5 phoenix to open away from the Center, in 2- and 3-player games (owner, 3 Nov 2026)', () => {
    // Drawn wings up, turned 90 degrees clockwise: seen from e5 it is upright and symmetric.
    expect(render({ players: 2 })).toContain('data-ting-yang-turn="90"');
    expect(render({ players: 3 })).toContain('data-ting-yang-turn="90"');
  });

  it('keeps i5 a white square under the emblem', () => {
    expect(render()).toMatch(
      /data-square="i5"[^>]*>(<title>[^<]*<\/title>)?<rect[^>]*fill="#ffffff"/,
    );
  });

  it('moves squares with the seat view: a1 is bottom left for light, top right for dark, bottom right for Dragon', () => {
    const cell = (html: string, at: string) =>
      new RegExp(`data-square="${at}" data-col="(\\d)" data-row="(\\d)"`)
        .exec(html)!
        .slice(1)
        .map(Number);
    expect(cell(render({ seat: 'light' }), 'a1')).toEqual([0, 8]);
    expect(cell(render({ seat: 'dark' }), 'a1')).toEqual([8, 0]);
    expect(cell(render({ seat: 'dragon' }), 'a1')).toEqual([8, 8]);
  });

  it('labels the board for screen readers and gives each square an accessible name', () => {
    const html = render();
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Chess Nines board, light seat"');
    expect(html).toMatch(/<title>e5 · Center/);
  });

  describe('in a game', () => {
    const position = {
      f1: { piece: 'king', side: 'light' },
      f9: { piece: 'king', side: 'dark' },
      a5: { piece: 'dragon-tail', side: 'neutral' },
    };
    const highlights = {
      selected: 'f1',
      targets: [
        { at: 'f2', capture: false },
        { at: 'g2', capture: true },
      ],
      lastMove: ['b8', 'b6'] as [string, string],
      vacated: ['b8', 'c8'],
      check: ['f9'],
      movable: ['f1', 'a5'],
    };

    it('draws the given position instead of the start position', () => {
      const html = render({ position });
      expect(count(html, /data-piece="/g)).toBe(3);
      expect(html).toMatch(/data-piece="dragon-tail" data-at="a5" data-side="neutral"/);
    });

    it('marks the selected square, move targets, captures, the last move and a King in check', () => {
      const html = render({ position, highlights });
      expect(html).toMatch(/data-selected="f1"/);
      expect(html).toMatch(/data-target="f2"/);
      expect(html).toMatch(/data-target="g2" data-capture=""/);
      // A faint X on each square recent moves left, the newest a little stronger.
      expect(html).toMatch(/data-vacated="b8"[^>]*stroke-opacity="0.42"/);
      expect(html).toMatch(/data-vacated="c8"[^>]*stroke-opacity="0.26"/);
      // Each X is the opposite of its square: b8 is pink (a green X), c8 is black (a white X).
      expect(html).toMatch(new RegExp(`data-vacated="b8"[^>]*stroke="${markInk('#f440ad')}"`));
      expect(markInk('#f440ad')).not.toBe('#f440ad');
      expect(html).toMatch(/data-vacated="c8"[^>]*stroke="#ffffff"/);
      expect(html).toMatch(/data-last-move="b8"/);
      expect(html).toMatch(/data-last-move="b6"/);
      expect(html).toMatch(/data-check="f9"/);
    });

    it('draws the X before the pieces, with arms that reach past a token standing on it', () => {
      const html = render({
        position: { b8: { piece: 'pawn', side: 'dark', home: 'b8' }, ...position },
        highlights: { ...highlights, vacated: ['b8'] },
      });
      expect(html.indexOf('data-vacated="b8"')).toBeLessThan(html.indexOf('data-piece="pawn"'));
      const d = /data-vacated="b8" d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/.exec(html)!;
      const [x1, y1, x2, y2] = d.slice(1).map(Number) as [number, number, number, number];
      // From one tip to the opposite tip, half the way is the arm; the token's edge is 37 + 1.5.
      expect(Math.hypot(x2 - x1, y2 - y1) / 2).toBeGreaterThan(37 + 1.5 + 8);
      expect(Math.abs(x2 - x1) / 2).toBeLessThan(50 - 3);
    });

    it('draws no marks without highlights', () => {
      const html = render({ position });
      for (const mark of ['data-selected', 'data-target', 'data-last-move', 'data-check']) {
        expect(html).not.toContain(mark);
      }
    });

    it('is clickable only when given a click handler: one hit area per square', () => {
      expect(render({ position })).not.toContain('data-hit');
      const html = render({ position, highlights, onSquareClick: () => {} });
      expect(count(html, /data-hit="/g)).toBe(81);
      // The board is one tab stop (S108): arrow keys move between the squares.
      expect(count(html, /data-hit="[a-i][1-9]"[^>]*tabindex="0"/g)).toBe(1);
      expect(html).not.toContain('role="img"');
      expect(html).toContain('role="group"');
    });

    it('names a hit area by its square and piece', () => {
      const html = render({ position, onSquareClick: () => {} });
      expect(html).toMatch(/data-hit="f1"[^>]*aria-label="f1, king, light"/);
      expect(html).toMatch(/data-hit="e4"[^>]*aria-label="e4"/);
    });
  });

  describe('3-player games (S57)', () => {
    const position = {
      f1: { piece: 'king', side: 'light', home: 'f1' },
      f9: { piece: 'king', side: 'dark', home: 'f9' },
      c4: { piece: 'rook', side: 'dark', stone: true as const },
      g4: { piece: 'dragon-tail', side: 'dragon', stone: true as const },
      h8: { piece: 'sun', side: 'dragon' },
    };

    it('draws a stone as stone: marked and named, whichever side it was', () => {
      const html = render({ position, players: 3 });
      expect(html).toMatch(/data-piece="rook" data-at="c4" data-side="dark" data-stone=""/);
      expect(html).toMatch(
        /data-piece="dragon-tail" data-at="g4" data-side="dragon" data-stone=""/,
      );
      expect(html).not.toMatch(/data-piece="king" data-at="f1"[^>]*data-stone/);
      expect(html).not.toMatch(/data-piece="sun" data-at="h8"[^>]*data-stone/);
      expect(count(html, /data-stone=""/g)).toBe(2);
      expect(html).toContain('<title>c4 · rook, stone</title>');
    });

    it('names a stone in the hit area, and a stone has no moves to offer', () => {
      const html = render({ position, players: 3, onSquareClick: () => {} });
      expect(html).toMatch(/data-hit="c4"[^>]*aria-label="c4, rook, stone"/);
      expect(html).toMatch(/data-hit="h8"[^>]*aria-label="h8, sun, dragon"/);
    });

    it("turns to the Dragon seat: its view is the data's own", () => {
      const html = render({ position, players: 3, seat: 'dragon' });
      expect(html).toContain('Chess Nines board, dragon seat');
      expect(html).toMatch(/data-square="a1"[^>]*data-col="8" data-row="8"/);
    });

    it('marks a King a Dragon piece attacks without check', () => {
      const html = render({
        position,
        players: 3,
        highlights: { targets: [], check: [], movable: [], exposed: ['f1'] },
      });
      expect(html).toMatch(/data-exposed="f1"/);
      expect(render({ position, players: 3 })).not.toContain('data-exposed');
    });
  });
  describe('keyboard', () => {
    const play = { onSquareClick: () => {} };
    const stops = (html: string) => [
      ...html.matchAll(/data-hit="([a-i][1-9])"[^>]*tabindex="(-?\d)"/g),
    ];

    it('is one tab stop: exactly one square has tabindex 0', () => {
      const html = render({
        ...play,
        highlights: { targets: [{ at: 'e3', capture: false }], check: [], movable: ['b2', 'e2'] },
      });
      const all = stops(html);
      expect(all).toHaveLength(81);
      expect(all.filter((m) => m[2] === '0').map((m) => m[1])).toEqual(['b2']);
    });

    it('puts the one tab stop on the selected piece', () => {
      const html = render({
        ...play,
        highlights: {
          selected: 'e2',
          targets: [{ at: 'e3', capture: false }],
          check: [],
          movable: ['b2', 'e2'],
        },
      });
      expect(
        stops(html)
          .filter((m) => m[2] === '0')
          .map((m) => m[1]),
      ).toEqual(['e2']);
    });

    it('is still one tab stop when no piece can move', () => {
      const html = render({ ...play, highlights: { targets: [], check: [], movable: [] } });
      expect(
        stops(html)
          .filter((m) => m[2] === '0')
          .map((m) => m[1]),
      ).toEqual(['e5']);
    });

    it('says in each square what it offers: selected, a move, a capture, or a piece that can move', () => {
      const html = render({
        ...play,
        highlights: {
          selected: 'e2',
          targets: [
            { at: 'e3', capture: false },
            { at: 'e8', capture: true },
          ],
          check: [],
          movable: ['b2', 'e2'],
        },
      });
      expect(html).toMatch(/data-hit="e2"[^>]*aria-label="e2, pawn, light, selected"/);
      expect(html).toMatch(/data-hit="e3"[^>]*aria-label="e3, move here"/);
      expect(html).toMatch(/data-hit="e8"[^>]*aria-label="e8, pawn, dark, capture here"/);
      expect(html).toMatch(/data-hit="b2"[^>]*aria-label="b2, red pawn, light, can move"/);
      expect(html).toMatch(/data-hit="b3"[^>]*aria-label="b3"/);
    });

    it('describes the arrow keys for a board that can be played, and not for a picture', () => {
      expect(render(play)).toMatch(/<desc id="[^"]*-help">[^<]*arrow keys/i);
      expect(render(play)).toMatch(/aria-describedby="[^"]*-help"/);
      expect(render()).not.toContain('arrow keys');
    });
  });
});
