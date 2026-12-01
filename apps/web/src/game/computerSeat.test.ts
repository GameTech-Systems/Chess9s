// S107: a computer seat in an online room starts the computer's worker when it starts (not at its
// first move), and asks for one search per position: a message that changes nothing about whose
// turn it is cancels the one under way before asking again.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { searchMove, warmUp } from './botClient';
import { BOT_DELAY_MS, ComputerSeat } from './computerSeat';
import { CODE, FakeSocket, TOKEN, snap } from './roomFakes';

vi.mock('./botClient', () => ({
  warmUp: vi.fn(() => true),
  searchMove: vi.fn(() => ({ cancel: vi.fn() })),
}));

let socket: FakeSocket;
let seat: ComputerSeat;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  socket = new FakeSocket();
  seat = new ComputerSeat({
    code: CODE,
    seat: 'dark',
    token: TOKEN,
    open: () => socket,
    probe: async () => 'ok',
    onClosed: () => {},
  });
});
afterEach(() => {
  seat.stop();
  vi.useRealTimers();
});

describe('a computer seat', () => {
  it('starts the worker as it starts, before the room has said anything', () => {
    expect(warmUp).not.toHaveBeenCalled();
    seat.start();
    expect(warmUp).toHaveBeenCalledTimes(1);
    expect(searchMove).not.toHaveBeenCalled();
  });

  it('asks for a move once its turn has waited out the pause', () => {
    seat.start();
    socket.open();
    socket.say(snap({ seat: 'dark' }));
    expect(searchMove).not.toHaveBeenCalled();
    vi.advanceTimersByTime(BOT_DELAY_MS);
    expect(searchMove).toHaveBeenCalledTimes(1);
    // A 2-player seat saved with no level plays at the 2-player default.
    expect(searchMove).toHaveBeenCalledWith(expect.anything(), expect.any(Function), 'Medium');
  });

  it('cancels the search under way when the room speaks again, and asks for one', () => {
    const cancel = vi.fn();
    vi.mocked(searchMove).mockReturnValue({ cancel });
    seat.start();
    socket.open();
    socket.say(snap({ seat: 'dark' }));
    vi.advanceTimersByTime(BOT_DELAY_MS);
    expect(searchMove).toHaveBeenCalledTimes(1);
    // Another snapshot of the same position (a reconnect): the old search is dropped first.
    socket.say(snap({ seat: 'dark' }));
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(searchMove).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(BOT_DELAY_MS);
    expect(searchMove).toHaveBeenCalledTimes(2);
  });

  it('asks for nothing when it is not its turn', () => {
    seat.start();
    socket.open();
    socket.say(snap({ seat: 'light' }));
    vi.advanceTimersByTime(BOT_DELAY_MS * 4);
    expect(searchMove).not.toHaveBeenCalled();
  });
});
