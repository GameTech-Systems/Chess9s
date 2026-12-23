export type Sound = 'knock' | 'chime' | 'coast';

/** Elapsed time as `m:ss`, or `h:mm:ss` from one hour. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Time left on a clock as `m:ss`, or `h:mm:ss` from one hour; rounded up, so 0:00 is time up. */
export function formatLeft(ms: number): string {
  return formatElapsed(Math.ceil(Math.max(0, ms) / 1000) * 1000);
}

/**
 * Sounds for a change in the move count: a knock, then a chime if someone is still to move. The
 * move that opens the Coast has a sound of its own in place of the chime.
 */
export function soundsFor(before: number, after: number, over: boolean, opened = false): Sound[] {
  if (after <= before) return [];
  if (opened) return ['knock', 'coast'];
  return over ? ['knock'] : ['knock', 'chime'];
}

interface Tone {
  type: OscillatorType;
  from: number;
  /** Glide to this pitch. */
  to?: number;
  /** Seconds after the sound begins. */
  start: number;
  len: number;
  volume: number;
}

const TONES: Record<Sound, Tone[]> = {
  knock: [{ type: 'triangle', from: 160, to: 70, start: 0, len: 0.12, volume: 0.5 }],
  chime: [{ type: 'sine', from: 880, start: 0, len: 0.4, volume: 0.18 }],
  // Three rising notes (a D major chord), each ringing into the next.
  coast: [294, 370, 587].map((from, i) => ({
    type: 'sine',
    from,
    start: i * 0.14,
    len: 0.9,
    volume: 0.2,
  })),
};

/**
 * Plays a sound made in the browser with Web Audio (no audio files, so nothing to license).
 * Silent where Web Audio is missing or blocked.
 */
export function play(sounds: Sound[]): void {
  try {
    const Ctx = window.AudioContext;
    if (!Ctx) return;
    shared ??= new Ctx();
    const ctx = shared;
    void ctx.resume();
    let at = ctx.currentTime;
    for (const sound of sounds) {
      for (const { type, from, to, start, len, volume } of TONES[sound]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = at + start;
        osc.type = type;
        osc.frequency.setValueAtTime(from, t);
        if (to) osc.frequency.exponentialRampToValueAtTime(to, t + 0.08);
        gain.gain.setValueAtTime(volume, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + len);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + len);
      }
      at += sound === 'knock' ? 0.15 : 0;
    }
  } catch {
    // Sound is a nicety; never break play.
  }
}

let shared: AudioContext | undefined;

/** The time each seat has had the move, plus `ms` for `side`. Display only; never negative. */
export function addSpent(
  spent: Record<string, number>,
  side: string,
  ms: number,
): Record<string, number> {
  return { ...spent, [side]: (spent[side] ?? 0) + Math.max(0, ms) };
}
