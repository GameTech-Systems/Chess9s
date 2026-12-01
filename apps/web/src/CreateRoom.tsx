import { useEffect, useState } from 'react';
import { isClocked } from '@chess9s/engine';
import { RANDOM_SEAT, type SeatChoice } from '@chess9s/online/protocol';
import { RoomRulesetCard } from './RoomRulesetCard';
import { createMessage, createRoom, type Fetch } from './game/api';
import type { Store } from './game/guest';
import { saveSeat } from './game/onlineStore';
import { HARD_REDUCED_NOTE, hardReduced, warmUp } from './game/botClient';
import { LEVELS_3P, LEVEL_LABEL_3P, forThreePlayer, type Level } from './game/bots';
import type { RulesetInfo } from './game/rules';
import { chooseSeat, sidesOf, toggleComputer } from './game/roomSetup';
import { SHOW_ONLY_HELP } from './game/clockText';
import { controlById, timeControls } from './game/timeControls';
import { ONLINE_ONLY_TEXT, useOnline } from './offline/online';

/** The Dragon's seat in a 3-seat room (roomSetup's sides). */
const DRAGON = 'dragon';

const title = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

/**
 * "Play online" (D52): make a room for a ruleset and choose a side (random is preselected). A
 * 3-player ruleset makes a 3-seat room, where the creator may also give one or two seats to the
 * computer (S63, D61). A time control may be chosen, the online-only ones too (S66); untimed is the
 * default (D51). The room's code and link come on the room page; the seat tokens are kept in this
 * browser only.
 */
export function CreateRoom({
  ruleset,
  store,
  onCancel,
  onCreated,
  fetcher = (url, init) => fetch(url, init),
  linkTo,
  online,
}: {
  ruleset: RulesetInfo;
  store: Store | null;
  onCancel: () => void;
  /** The room was made; the app shows its page. */
  onCreated: (code: string) => void;
  fetcher?: Fetch;
  linkTo?: (to: string) => (e: React.MouseEvent) => void;
  /** Whether the browser is online; the browser says by default (tests set it). */
  online?: boolean;
}) {
  const live = useOnline();
  const connected = online ?? live;
  const [seat, setSeat] = useState<SeatChoice>(RANDOM_SEAT);
  const [computer, setComputer] = useState<string[]>([]);
  // A level for each computer seat (owner note, 28 Nov 2026): kept in this browser, which plays them.
  const [levels, setLevels] = useState<Record<string, Level>>({});
  const [control, setControl] = useState(timeControls.default);
  const [showOnly, setShowOnly] = useState(false);
  const clocked = isClocked(controlById(control)!);
  const sides = sidesOf(ruleset.players);
  const three = ruleset.players === 3;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** A computer seat's level: as chosen, else its default (the greedy player for the Dragon, Hard otherwise, as levelOf). */
  const levelFor = (side: string): Level =>
    levels[side] ? forThreePlayer(levels[side]) : side === DRAGON ? 'Easy' : 'Hard';
  // A computer seat picked: its worker starts now, not at its first move (S107).
  const withComputer = computer.length > 0;
  useEffect(() => {
    if (withComputer) warmUp();
  }, [withComputer]);
  const hardNote =
    three && computer.some((side) => levelFor(side) === 'Hard') && hardReduced('Hard');
  const create = async () => {
    setBusy(true);
    setProblem(null);
    const time = { control, ...(showOnly && clocked && { showOnly: true as const }) };
    const made = await createRoom(fetcher, createMessage(ruleset, seat, computer, time));
    if (!made.ok) {
      setBusy(false);
      return setProblem(made.problem);
    }
    saveSeat(store, made.snapshot.code, {
      seat: made.snapshot.seat,
      token: made.snapshot.token,
      ...(made.snapshot.computerTokens && {
        computer: made.snapshot.computerTokens,
        levels: Object.fromEntries(
          Object.keys(made.snapshot.computerTokens).map((side) => [side, levelFor(side)]),
        ),
      }),
    });
    onCreated(made.snapshot.code);
  };
  return (
    <section className="picker" aria-labelledby="create-title">
      <h2 id="create-title">Play online</h2>
      <RoomRulesetCard ruleset={{ ...ruleset, name: ruleset.name }} linkTo={linkTo} />
      <div className="seatpick">
        <div className="seatpick-group">
          <span className="seatpick-label" aria-hidden="true">
            Your seat
          </span>
          <div className="segmented" role="group" aria-label="Your seat">
            {[...sides, RANDOM_SEAT].map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={seat === id}
                onClick={() => {
                  const plan = chooseSeat(seat, computer, id);
                  setSeat(plan.seat);
                  setComputer(plan.computer);
                }}
              >
                {title(id)}
              </button>
            ))}
          </div>
        </div>
        {three && (
          <div className="seatpick-group">
            <span className="seatpick-label" aria-hidden="true">
              Played by computer
            </span>
            <div className="segmented" role="group" aria-label="Computer plays">
              {sides.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={computer.includes(id)}
                  disabled={
                    (id === seat && seat !== RANDOM_SEAT) ||
                    toggleComputer(seat, computer, id).length === computer.length
                  }
                  onClick={() => setComputer(toggleComputer(seat, computer, id))}
                >
                  {title(id)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {three &&
        computer.map((side) => (
          <div key={side} className="seatpick-group">
            <span className="seatpick-label" aria-hidden="true">
              {title(side)} computer level
            </span>
            <div className="segmented" role="group" aria-label={`${title(side)} computer level`}>
              {LEVELS_3P.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={levelFor(side) === level}
                  onClick={() => setLevels((l) => ({ ...l, [side]: level }))}
                >
                  {LEVEL_LABEL_3P[level]}
                </button>
              ))}
            </div>
          </div>
        ))}
      {hardNote && <p className="facts small">{HARD_REDUCED_NOTE}</p>}
      <p className="facts small">
        {seat === RANDOM_SEAT
          ? 'Your seat is drawn at random when the room is made. '
          : `You will play ${title(seat)}. `}
        {three
          ? 'Pick up to two other seats for the computer to play. This browser plays them, so keep the room open in this browser: if it is closed, the game waits for it, as it would for a person. Every seat the computer does not play is for a person with the link.'
          : 'Your opponent takes the other seat when they open the link.'}
      </p>
      <div className="timecontrol" role="group" aria-label="Time control">
        <label>
          Time control{' '}
          <select
            aria-label="Time control"
            value={control}
            onChange={(e) => setControl(e.target.value)}
          >
            {timeControls.controls.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {/* Show only needs a timed control, so it is offered only with one. */}
        {clocked && (
          <div className="segmented">
            <button type="button" aria-pressed={showOnly} onClick={() => setShowOnly((v) => !v)}>
              Show only
            </button>
          </div>
        )}
      </div>
      <p className="facts small">
        The room keeps the clocks, and they keep running while a player is away. {SHOW_ONLY_HELP}
      </p>
      <p className="facts small">
        You get a room code and a link to send to {three ? 'the other players' : 'your opponent'}.
        The room keeps the ruleset and the moves, and a secret seat token that stays in this
        browser: no names or accounts. See{' '}
        <a href="/privacy" onClick={linkTo?.('/privacy')}>
          Privacy
        </a>
        .
      </p>
      {problem && (
        <p className="facts" role="alert">
          {problem}
        </p>
      )}
      {!connected && (
        <p className="facts offline-notice" role="status">
          {ONLINE_ONLY_TEXT}
        </p>
      )}
      <div className="ruleset-actions">
        <button
          type="button"
          className="again"
          disabled={busy || !connected}
          onClick={() => void create()}
        >
          Create room
        </button>
        <button type="button" className="again" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}
