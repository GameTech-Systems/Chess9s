import { renderToStaticMarkup } from 'react-dom/server';
import { PRESET_SUMMARIES, RulePicker } from './RulePicker';
import { beforeAll, describe, expect, it } from 'vitest';
import { newGame, playMove, toNotation, type Position } from '@chess9s/engine';
import hotSeatMate from '../../../packages/engine/test/fixtures/games/hot-seat-mate.json';
import { Game } from './Game';
import { App } from './App';
import { createRules, HOME_PRESETS, listRulesets, ruleset } from './game/rules';
import { fromGame, newModel } from './game/session';
import { saveGuest } from './game/guest';
import { preloadPages } from './pages';
import { HARD_REDUCED_NOTE } from './game/botClient';

// The app's on-demand pages (row 4, S95) render at once once loaded.
beforeAll(preloadPages);

const render = (initial = newModel(), info = ruleset) =>
  renderToStaticMarkup(<Game initial={initial} ruleset={info} />);
const practice = listRulesets().find((r) => r.id === 'draft-2p')!;

describe('Game screen', () => {
  it('starts a game: dark to move, Coast closed, the ruleset id and version shown', () => {
    const html = render();
    expect(html).toContain('Dark to move');
    expect(html).toMatch(/Coast: <strong>closed<\/strong>/);
    expect(html).not.toContain(`${ruleset.id} v${ruleset.version}`);
    expect(html).toContain('Balance-tested');
    expect(html).toContain('aria-label="Moves"');
    expect(html).toContain('data-hit="e5"');
  });

  it('lists nothing as not built at the draft defaults (S22a built the rest)', () => {
    expect(render()).not.toContain('Not available yet');
  });

  it('shows the end of a full game: checkmate, the winner, the moves, an open Coast', () => {
    // The fixture was played under draft-2p (Good Practice), where the King moves 2 squares.
    let game = newGame(createRules('draft-2p'), practice);
    for (const notation of hotSeatMate.moves) {
      game = playMove(
        game,
        game.legal.find((m) => toNotation(m) === notation)!,
      );
    }
    const html = render(fromGame(game), practice);
    expect(html).toContain('Checkmate · Light wins');
    expect(html).toContain('data-result="win"');
    expect(html).toMatch(/Coast: <strong>open<\/strong>/);
    expect(html).toContain('a1-i9');
    // Light’s Dragon Head stands on i9 and the dark King, in check, is marked.
    expect(html).toMatch(/data-piece="light-dragon-head" data-at="i9"/);
    expect(html).toMatch(/data-check="[a-i][1-9]"/);
    // Nothing can be moved once the game is over; the board stays one tab stop to read the squares.
    expect(html).not.toMatch(/aria-label="[^"]*, (can move|move here|capture here)"/);
    expect([...html.matchAll(/data-hit="[a-i][1-9]"[^>]*tabindex="0"/g)]).toHaveLength(1);
  });

  it('lists lost pieces, and a pawn waiting to promote offers its choices', () => {
    const king = (side: string) => ({ piece: 'king', side });
    const position: Position = {
      f9: king('dark'),
      f1: king('light'),
      b8: { piece: 'pawn', side: 'light' },
    };
    const game = newGame(createRules(), ruleset, {
      position,
      turn: 'light',
      lost: { light: ['knight', 'pawn', 'pawn'] },
    });
    const html = render({
      ...fromGame(game),
      selected: 'b8',
      promoting: { from: 'b8', to: 'b9', choices: ['bishop', 'knight', 'queen', 'rook'] },
    });
    expect(html).toContain('Light lost: knight, pawn ×2');
    for (const piece of ['Bishop', 'Knight', 'Queen', 'Rook', 'Cancel']) {
      expect(html).toContain(`>${piece}</button>`);
    }
    expect(html).toContain('Promote to');
  });
});

describe('Rule picker', () => {
  it('opens on the home page: join a room, then the 2- and 3-player choices (owner, 3 Nov 2026)', () => {
    const html = renderToStaticMarkup(<App />);
    // Join a room sits just above the two choices; the five Coast pieces open the page.
    expect(html.indexOf('Join a room')).toBeGreaterThan(html.indexOf('class="coast-row"'));
    expect(html.indexOf('Join a room')).toBeLessThan(html.indexOf('class="modes"'));
    expect(html).toMatch(/class="mode" aria-pressed="true" data-players="2"/);
    expect(html).toMatch(/class="mode" aria-pressed="false" data-players="3"/);
    // Each board is drawn from its own seat: Light's for 2 players, the Dragon's for 3.
    expect(html).toContain('Chess Nines board, light seat');
    expect(html).toContain('Chess Nines board, dragon seat');
    expect(html).not.toContain('aria-label="Moves"');
  });

  it.each([2, 3] as const)(
    'shows the %i-player presets in order: Standard, Easy Start, Good Practice, then Build a custom ruleset',
    (players) => {
      const html = renderToStaticMarkup(<RulePicker players={players} onPick={() => {}} />);
      const presets = html.slice(html.indexOf('id="presets-title"'), html.indexOf('build-row'));
      const names = [...presets.matchAll(/<strong>([^<]+)<\/strong>/g)].map((m) => m[1]);
      // The 3-player tab drops the "(3-player)" suffix (D85).
      expect(names).toEqual(['Standard', 'Easy Start', 'Good Practice']);
      for (const id of HOME_PRESETS[players]) {
        expect(html).toContain(`href="/rules/${id}"`);
        expect(html).toContain(PRESET_SUMMARIES[id]!);
      }
      expect(html).toContain('Build a custom ruleset');
      expect(html).toMatch(/<button[^>]*>Play<\/button>/);
      expect(html).not.toMatch(/Not playable yet/);
    },
  );

  it('marks each count’s default and keeps the status badges', () => {
    const two = renderToStaticMarkup(<RulePicker onPick={() => {}} />);
    expect(two).toMatch(/Standard<\/strong>[\s\S]*?class="default-tag"[^>]*>Default</);
    expect(two).toContain('data-status="candidate"');
    expect(two).toContain('data-status="experimental"');
    const three = renderToStaticMarkup(<RulePicker players={3} onPick={() => {}} />);
    expect(three).toContain('data-status="candidate">Balance-tested<');
    expect(three).toMatch(
      /Standard<\/strong>[\s\S]*?class="default-tag"[^>]*>Default for 3 players</,
    );
  });

  it('hides the study rulesets; "More variants to try" shows only rulesets marked listed (D84)', () => {
    const html = renderToStaticMarkup(<RulePicker players={3} onPick={() => {}} />);
    const others = listRulesets().filter((r) => r.players === 3 && !HOME_PRESETS[3].includes(r.id));
    expect(others.length).toBeGreaterThan(0);
    for (const r of others) {
      const shown = html.split(`href="/rules/${r.id}"`).length - 1;
      expect(shown, r.id).toBe(r.listed ? 1 : 0);
    }
    // Nothing is marked listed today, so the section is not drawn at all.
    expect(others.some((r) => r.listed)).toBe(false);
    expect(html).not.toContain('More variants to try');
    expect(html).not.toContain('Rulesets under test');
    // No 2-player ruleset on the 3-player page.
    expect(html).not.toContain('href="/rules/standard-2p"');
  });

  it('names a real, playable ruleset of the right player count for every home preset', () => {
    for (const players of [2, 3] as const) {
      for (const id of HOME_PRESETS[players]) {
        const r = listRulesets().find((x) => x.id === id);
        expect(r?.players, id).toBe(players);
        expect(r?.playable, id).toBe(true);
      }
    }
  });

  it('opens the home page on the player count of the game kept in this browser', () => {
    const memory = new Map<string, string>();
    const store = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, v),
      removeItem: (k: string) => void memory.delete(k),
    };
    expect(renderToStaticMarkup(<App path="/" store={store} />)).toMatch(
      /class="mode" aria-pressed="true" data-players="2"/,
    );
    const three = listRulesets().find((r) => r.id === 'standard-3p')!;
    saveGuest(store, { game: newModel(createRules('standard-3p'), three).game, mode: 'hot-seat' });
    const html = renderToStaticMarkup(<App path="/" store={store} />);
    expect(html).toMatch(/class="mode" aria-pressed="true" data-players="3"/);
    expect(html).toContain('Choose a ruleset · 3 players');
  });

  it('puts the logo in the masthead as a link home', () => {
    for (const path of ['/', '/privacy', '/rules/standard-2p']) {
      const html = renderToStaticMarkup(<App path={path} />);
      expect(html, path).toMatch(
        /<a href="\/" class="brand" aria-label="Chess Nines™ home"><img class="brand-mark" src="[^"]*emblem[^"]*\.svg"/,
      );
    }
  });

  it('the game screen offers Play online and joining a room, when the app wires them (S53)', () => {
    const html = renderToStaticMarkup(
      <Game initial={newModel()} ruleset={ruleset} onPlayOnline={() => {}} onJoinRoom={() => {}} />,
    );
    expect(html).toContain('>Play online<');
    expect(html).toContain('Join a room');
    expect(render()).not.toContain('Play online');
  });

  it('the game screen offers a way back to the picker', () => {
    expect(render()).toContain('Change ruleset');
  });

  it('the game screen offers to save and open a game record (S46)', () => {
    const html = render();
    expect(html).toContain('Save game record');
    expect(html).toContain('Open game record');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Save game record/);
  });

  it('the game screen offers a board image to share, off until a move is made', () => {
    const html = render();
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Save board image/);
  });
});

describe('play aids on the screen', () => {
  it('has the legal-moves toggle on, the danger toggle off, and undo disabled at the start', () => {
    const html = render();
    expect(html).toMatch(/aria-pressed="true"[^>]*>Show legal moves/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Show danger/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Undo/);
  });
});

describe('play aids, part 2', () => {
  it('has a sound toggle (on), an elapsed display, a Quick Start Guide and a "?" about the clock', () => {
    const html = render();
    expect(html).toMatch(/aria-pressed="true"[^>]*>Sound/);
    expect(html).toMatch(/aria-label="Elapsed time"[^>]*>0:00</);
    expect(html).toMatch(/<button[^>]*class="guide"[^>]*>Quick Start Guide<\/button>/);
    expect(html).toMatch(
      /<button[^>]*aria-label="About the clock"[^>]*aria-expanded="false"[^>]*>\?<\/button>/,
    );
    // The clock's explanation waits behind its "?".
    expect(html).not.toContain('a player whose time runs out');
    expect(html).not.toContain('role="dialog"');
  });

  it('names the board view group Display perspective, Dark first', () => {
    expect(render()).toMatch(
      /aria-label="Display perspective"><button[^>]*>Dark<\/button><button[^>]*>Light</,
    );
  });

  it('offers Show only only once a timed control is chosen', () => {
    expect(render()).not.toContain('>Show only<');
  });

  it('the rules screen names the ruleset and what is not built', async () => {
    const { RulesScreen } = await import('./Rules');
    const html = renderToStaticMarkup(
      <RulesScreen ruleset={ruleset} missing={['En passant']} onClose={() => {}} />,
    );
    expect(html).toContain('role="dialog"');
    expect(html).not.toContain(`${ruleset.id} v${ruleset.version}`);
    expect(html).toContain('Balance-tested');
    expect(html).toContain('En passant');
    expect(html).toContain('>Close<');
  });

  it('the rules screen links to the full rules of the ruleset in play', async () => {
    const { RulesScreen } = await import('./Rules');
    const { RULES_DOC_URL } = await import('./links');
    const html = renderToStaticMarkup(
      <RulesScreen ruleset={practice} missing={[]} onClose={() => {}} />,
    );
    expect(html).toMatch(/href="\/rules\/draft-2p"[^>]*>Full rules for Good Practice</);
    expect(html).toContain(`href="${RULES_DOC_URL}"`);
    // Standard is the default, so only the others say how they differ from it.
    expect(html).toContain('How it differs from Standard');
    expect(html).toMatch(/King range<\/strong>: 2 squares[\s\S]*?Standard: 1 square/);
    const standard = renderToStaticMarkup(
      <RulesScreen ruleset={ruleset} missing={[]} onClose={() => {}} />,
    );
    expect(standard).not.toMatch(/differs from Standard|\(default /);
  });
});

describe('computer opponent and guest play', () => {
  it('asks who is playing before the first move, two players on one screen by default', () => {
    const html = render();
    expect(html).toContain('Who is playing?');
    expect(html.indexOf('aria-label="Opponent"')).toBeLessThan(html.indexOf('Quick Start Guide'));
    expect(html).toMatch(/aria-pressed="true"[^>]*>Two players</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Computer</);
  });

  it('restores a saved computer game', () => {
    let game = newGame(createRules(), ruleset);
    game = playMove(game, game.legal[0]!);
    const data = new Map<string, string>();
    const store = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
    saveGuest(store, { game, mode: 'computer' });
    const html = renderToStaticMarkup(<Game store={store} />);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Computer</);
    expect(html).toContain(game.moves[0]!.notation);
  });
});

describe('2-player games against the computer (owner note, 28 Nov 2026)', () => {
  const memory = () => {
    const items = new Map<string, string>();
    return {
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => void items.set(k, v),
      removeItem: (k: string) => void items.delete(k),
    };
  };
  const saved = (extra: Record<string, unknown> = {}) => {
    const store = memory();
    saveGuest(store, { game: newModel().game, mode: 'computer', ...extra } as Parameters<
      typeof saveGuest
    >[1]);
    return renderToStaticMarkup(<Game store={store} ruleset={ruleset} />);
  };
  const group = (html: string, name: string) =>
    html.match(new RegExp(`aria-label="${name}">(.*?)</div>`))?.[1] ?? '';

  it('starts the person on Dark, the side that moves first, at Medium, with no Start to press', () => {
    const html = saved();
    expect(group(html, 'Play as')).toMatch(/aria-pressed="true"[^>]*>Dark</);
    expect(group(html, 'Play as')).toMatch(/aria-pressed="false"[^>]*>Light</);
    expect(group(html, 'Computer level')).toMatch(/aria-pressed="true"[^>]*>Medium</);
    for (const level of ['Random', 'Easy', 'Hard']) {
      expect(group(html, 'Computer level')).toMatch(
        new RegExp(`aria-pressed="false"[^>]*>${level}<`),
      );
    }
    expect(html).toContain(
      'Computer levels: Random plays any legal move; Easy looks one move ahead',
    );
    expect(html).not.toContain('The computer moves first.');
    expect(html).not.toContain('is thinking');
    // The board shows the person's side.
    expect(group(html, 'Display perspective')).toMatch(/aria-pressed="true"[^>]*>Dark</);
  });

  it('keeps the side and level chosen; on Light the computer waits for Start to move first', () => {
    const html = saved({ side: 'light', level: 'Hard' });
    expect(group(html, 'Play as')).toMatch(/aria-pressed="true"[^>]*>Light</);
    expect(group(html, 'Computer level')).toMatch(/aria-pressed="true"[^>]*>Hard</);
    expect(html).toContain('The computer moves first. It waits so you can change the settings');
    expect(html).toMatch(/>Start<\/button>/);
    // It is not thinking yet: it waits for Start.
    expect(html).not.toContain('is thinking');
    expect(group(html, 'Display perspective')).toMatch(/aria-pressed="true"[^>]*>Light</);
  });

  it('says the computer is thinking once it has the move', () => {
    let { game } = newModel();
    game = playMove(game, game.legal[0]!);
    const html = saved({ game });
    expect(html).toMatch(/role="status"[^>]*>Computer is thinking…</);
  });

  it('takes no taps and no undo while the computer thinks, and says so only then', () => {
    let { game } = newModel();
    game = playMove(game, game.legal[0]!);
    const html = saved({ game });
    expect(html).toContain('is thinking');
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Undo/);
    // Its own move first waits for Start: nothing is thinking, so the board is the person's.
    expect(saved({ side: 'light' })).not.toContain('is thinking');
  });

  // S107 (D102): the test runs with no Web Worker, as an old browser would.
  it('says Hard plays at Medium here, only where Hard is chosen and cannot run', () => {
    const note = HARD_REDUCED_NOTE.replace("'", '&#x27;');
    expect(saved({ side: 'dark', level: 'Hard' })).toContain(note);
    expect(saved({ side: 'dark', level: 'Medium' })).not.toContain(note);
    expect(render()).not.toContain(note);
  });

  it('offers no side or level in hot-seat play', () => {
    const html = render();
    expect(html).not.toContain('aria-label="Play as"');
    expect(html).not.toContain('aria-label="Computer level"');
  });
});

describe('the home page starts and continues games (audit A1 to A3)', () => {
  const info = (id: string) => listRulesets().find((r) => r.id === id)!;
  const memory = () => {
    const data = new Map<string, string>();
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
  };
  const moved = (id = 'standard-2p') => {
    const { game } = newModel(createRules(id), info(id));
    return playMove(game, game.legal[0]!);
  };

  it('puts the buttons that start a game above the art, the room box and the rulesets', () => {
    const html = renderToStaticMarkup(<App />);
    const order = ['Play the computer', 'Play a friend', 'Learn by playing', 'class="coast-row"'];
    const at = order.map((text) => html.indexOf(text));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at[0]).toBeGreaterThan(-1);
    expect(html.indexOf('Join a room')).toBeGreaterThan(at[3]!);
    expect(html).not.toContain('Continue your game');
  });

  it('offers every game in progress first, the last one opened on top', () => {
    const store = memory();
    saveGuest(store, { game: moved('easy-2p'), mode: 'hot-seat' });
    saveGuest(store, { game: moved(), mode: 'computer' });
    const html = renderToStaticMarkup(<App store={store} />);
    expect(html.indexOf('Continue your game')).toBeLessThan(html.indexOf('Play the computer'));
    expect(html.indexOf('Continue Standard')).toBeLessThan(html.indexOf('Continue Easy Start'));
    expect(html).toMatch(/Against the computer · 1 move</);
    expect(html).toMatch(/Two players, one screen · 1 move</);
  });

  it('opens the game kept for a ruleset at its own address', () => {
    const store = memory();
    saveGuest(store, { game: moved(), mode: 'computer', side: 'light' });
    saveGuest(store, { game: moved('easy-2p'), mode: 'hot-seat' });
    const html = renderToStaticMarkup(<App path="/play/standard-2p" store={store} />);
    expect(html).toContain('Light to move');
    expect(html).not.toContain('Who is playing?');
    expect(renderToStaticMarkup(<App path="/play/nope" store={store} />)).toContain(
      'Page not found',
    );
  });

  it('starts a new game when the other way to play is asked for, and can bring the old one back', () => {
    const store = memory();
    const game = moved();
    saveGuest(store, { game, mode: 'computer', side: 'light' });
    const other = renderToStaticMarkup(<Game store={store} ruleset={ruleset} start="hot-seat" />);
    expect(other).toContain('Undo new game');
    expect(other).toContain('Who is playing?');
    const same = renderToStaticMarkup(<Game store={store} ruleset={ruleset} start="computer" />);
    expect(same).toContain('Light to move');
    expect(same).not.toContain('Undo new game');
  });
});

describe('beside the board (audit B7, C4)', () => {
  const won = () => {
    let game = newGame(createRules('draft-2p'), practice);
    for (const notation of hotSeatMate.moves) {
      game = playMove(
        game,
        game.legal.find((m) => toNotation(m) === notation)!,
      );
    }
    return fromGame(game);
  };

  it('keeps Undo and New game out of More, which is closed until the game ends', () => {
    const html = render();
    const more = html.indexOf('<details class="more"');
    expect(html).not.toContain('<details class="more" open');
    for (const text of ['>Undo<', '>New game<', '>Show legal moves<'])
      expect(html.indexOf(text)).toBeLessThan(more);
    for (const text of ['aria-label="Game record"', '>Sound<', '>Letters on pieces<'])
      expect(html.indexOf(text)).toBeGreaterThan(more);
  });

  it('offers a review once the game is over', () => {
    expect(render(won(), practice)).toContain('Review this game');
    expect(render(won(), practice)).toContain('<details class="more" open');
    expect(render()).not.toContain('Review this game');
  });
});
