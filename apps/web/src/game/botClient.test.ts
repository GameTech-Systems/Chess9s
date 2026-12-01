// S107: the computer on phones. The worker starts when a computer game opens (warm-up), only one
// search is ever with it (a cancelled one finishes unseen, the newest request waits its turn),
// and where there is no Web Worker, Hard plays at Medium's settings and says so (D102).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toNotation, type GameState } from '@chess9s/engine';
import { newModel } from './session';

vi.mock('./bot', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./bot')>();
  return { ...actual, computerMove: vi.fn(actual.computerMove) };
});

class FakeWorker extends EventTarget {
  static all: FakeWorker[] = [];
  posted: { id: number; level?: string }[] = [];
  constructor() {
    super();
    FakeWorker.all.push(this);
  }
  postMessage(m: { id: number; level?: string }) {
    this.posted.push(m);
  }
  answer(id: number, move: string | undefined) {
    this.dispatchEvent(new MessageEvent('message', { data: { id, move } }));
  }
  fail() {
    this.dispatchEvent(new Event('error'));
  }
}

type Client = typeof import('./botClient');
let client: Client;
let game: GameState;

beforeEach(async () => {
  FakeWorker.all = [];
  vi.resetModules();
  vi.stubGlobal('Worker', FakeWorker);
  client = await import('./botClient');
  game = newModel().game;
});
afterEach(() => vi.unstubAllGlobals());

const first = () => toNotation(game.legal[0]!);

describe('the warm-up', () => {
  it('starts the worker once, before any move is asked for', () => {
    expect(FakeWorker.all).toHaveLength(0);
    expect(client.warmUp()).toBe(true);
    client.warmUp();
    expect(FakeWorker.all).toHaveLength(1);
    expect(FakeWorker.all[0]!.posted).toHaveLength(0);
    client.searchMove(game, () => {});
    expect(FakeWorker.all).toHaveLength(1);
  });

  it('says there is no worker where there is none', () => {
    vi.stubGlobal('Worker', undefined);
    expect(client.warmUp()).toBe(false);
    expect(client.hasWorker()).toBe(false);
  });
});

describe('one request at a time', () => {
  it('holds a new request while the worker is busy and sends only the newest', () => {
    const done = vi.fn();
    const a = client.searchMove(game, () => {}, 'Medium');
    const w = FakeWorker.all[0]!;
    expect(w.posted).toHaveLength(1);
    a.cancel();
    client.searchMove(game, () => {}, 'Easy').cancel();
    client.searchMove(game, done, 'Hard');
    // The first is still being worked on: nothing else is sent.
    expect(w.posted).toHaveLength(1);
    w.answer(w.posted[0]!.id, first());
    // Its answer is dropped, and the newest request (not the cancelled Easy one) goes out.
    expect(done).not.toHaveBeenCalled();
    expect(w.posted).toHaveLength(2);
    expect(w.posted[1]!.level).toBe('Hard');
    w.answer(w.posted[1]!.id, first());
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(game.legal[0]);
  });

  it('answers a request that was not held at once', () => {
    const done = vi.fn();
    client.searchMove(game, done);
    const w = FakeWorker.all[0]!;
    w.answer(w.posted[0]!.id, first());
    expect(done).toHaveBeenCalledWith(game.legal[0]);
    client.searchMove(game, done);
    expect(w.posted).toHaveLength(2);
  });

  it('ignores an answer nobody asked for', () => {
    const done = vi.fn();
    client.searchMove(game, done);
    const w = FakeWorker.all[0]!;
    w.answer(999, first());
    expect(done).not.toHaveBeenCalled();
  });

  it('plays on the page when the worker fails, for the search it held and the one waiting', () => {
    const one = vi.fn();
    const two = vi.fn();
    client.searchMove(game, one, 'Easy');
    client.searchMove(game, two, 'Easy');
    FakeWorker.all[0]!.fail();
    expect(one).toHaveBeenCalledTimes(1);
    expect(two).toHaveBeenCalledTimes(1);
    expect(game.legal).toContain(one.mock.calls[0]![0]);
    expect(client.hasWorker()).toBe(false);
  });
});

describe('Hard with no Web Worker (D102)', () => {
  beforeEach(() => vi.stubGlobal('Worker', undefined));

  it('plays at Medium and says so', async () => {
    const { computerMove } = await import('./bot');
    client.searchMove(game, () => {}, 'Hard');
    expect(computerMove).toHaveBeenLastCalledWith(game, expect.anything(), undefined, 'Medium');
    expect(client.effectiveLevel('Hard')).toBe('Medium');
    expect(client.hardReduced('Hard')).toBe(true);
    expect(client.HARD_REDUCED_NOTE).toMatch(/Hard/);
    expect(client.HARD_REDUCED_NOTE).toMatch(/Medium/);
  });

  it('leaves the other levels alone', async () => {
    const { computerMove } = await import('./bot');
    client.searchMove(game, () => {}, 'Easy');
    expect(computerMove).toHaveBeenLastCalledWith(game, expect.anything(), undefined, 'Easy');
    expect(client.hardReduced('Easy')).toBe(false);
  });
});

describe('Hard with a worker', () => {
  it('is Hard, with no notice', () => {
    client.warmUp();
    expect(client.effectiveLevel('Hard')).toBe('Hard');
    expect(client.hardReduced('Hard')).toBe(false);
  });
});
