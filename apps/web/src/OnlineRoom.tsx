import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useConfirmFocus } from './confirmFocus';
import { RoomRulesetCard } from './RoomRulesetCard';
import { Board } from './board/Board';
import { LiveRegion, useAnnouncer } from './Announcer';
import { boardData, pieceLetters } from './board/data';
import { formatLeft, play, soundsFor } from './game/aids';
import { choiceText, clockSeats } from './game/clockText';
import { socketUrl } from './game/api';
import type { SocketLike } from './game/connection';
import type { Store } from './game/guest';
import {
  DESYNC_TEXT,
  RELOAD_TEXT,
  REPLACED_TEXT,
  awayLeft,
  canAct,
  canPlay,
  mySeatOut,
  onlineHighlights,
  onlineStatus,
  onlineTimed,
  opponentOf,
  type Online,
} from './game/online';
import { saveRecordFile } from './game/record';
import { RoomController, type Phase } from './game/roomController';
import { roomInviteMailto, roomPath } from './game/share';
import { clockLines, rounds, statusLine, whyNot } from './game/session';
import { useCoastMoment } from './coastMoment';
import { BoardImageButton } from './BoardImageButton';
import { detailLine } from './game/boardImage';
import { noticeLines, phaseLine, resignPrompt, resultCard, seatLines } from './game/threeText';
import { ONLINE_ONLY_TEXT, useOnline } from './offline/online';

const title = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

function browserStore(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

type LinkTo = (to: string) => (e: React.MouseEvent) => void;

const PROBLEM_TITLES = {
  gone: 'Room not found',
  full: 'Room is full',
  offline: 'Could not connect',
  lost: 'Seat not available',
  outdated: 'Update needed',
  other: 'Room closed',
} as const;

/** The room cannot be shown or played: what is wrong, and the one thing to do about it. */
function RoomProblem({
  phase,
  onRetry,
  onLeave,
  linkTo,
}: {
  phase: Extract<Phase, { kind: 'problem' }>;
  onRetry: () => void;
  onLeave: () => void;
  linkTo?: LinkTo | undefined;
}) {
  return (
    <section className="picker" aria-labelledby="room-title">
      <h2 id="room-title">{PROBLEM_TITLES[phase.problem]}</h2>
      <p className="facts" role="alert">
        {phase.text}
      </p>
      <div className="ruleset-actions">
        {phase.problem === 'offline' && (
          <button type="button" className="again" onClick={onRetry}>
            Try again
          </button>
        )}
        {phase.problem === 'outdated' && (
          <button type="button" className="again" onClick={() => window.location.reload()}>
            Reload
          </button>
        )}
        <a
          href="/"
          onClick={(e) => {
            linkTo?.('/')(e);
            onLeave();
          }}
        >
          Back to the game
        </a>
      </div>
    </section>
  );
}

/** A room with an open seat, shown before the player takes it. */
function RoomPreview({
  phase,
  onJoin,
  linkTo,
}: {
  phase: Extract<Phase, { kind: 'preview' }>;
  onJoin: () => void;
  linkTo?: LinkTo | undefined;
}) {
  const { info, side } = phase;
  return (
    <section className="picker" aria-labelledby="room-title">
      <h2 id="room-title">Join a game</h2>
      <RoomRulesetCard ruleset={info.ruleset} linkTo={linkTo} />
      <p className="facts">
        Time control: <strong>{choiceText(info.time)}</strong>
      </p>
      <p className="facts">
        You will play <strong>{title(side)}</strong>.
        {(info.computer?.length ?? 0) > 0 && (
          <>
            {' '}
            The computer plays <strong>{info.computer!.map(title).join(' and ')}</strong>.
          </>
        )}
      </p>
      <div className="ruleset-actions">
        <button type="button" className="again" onClick={onJoin}>
          Take the {title(side)} seat
        </button>
      </div>
    </section>
  );
}

/** The room's link, its code and an invitation by email: shown while the other seat is open. */
function Invite({ online, origin }: { online: Online; origin: string }) {
  const open = Object.values(online.seats).filter((s) => s === 'open').length;
  const [copied, setCopied] = useState(false);
  const link = `${origin}${roomPath(online.code)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // The field is selectable: the player can copy it by hand.
    }
  };
  return (
    <div className="invite">
      <p className="facts">
        Send this link, or the room code <strong>{online.code}</strong>, to{' '}
        {open > 1 ? `the ${open} players still to join` : 'your opponent'}.
      </p>
      <input
        readOnly
        aria-label="Room link"
        value={link}
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="ruleset-actions">
        <button type="button" onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy link'}
        </button>
        <a href={roomInviteMailto({ code: online.code, ruleset: online.ruleset }, origin)}>
          Invite by email
        </a>
      </div>
    </div>
  );
}

const SEAT_WORDS = { present: 'connected', away: 'away', open: 'not joined yet' } as const;

/** The game: the board turned to the player's side, and the panel beside it. */
function OnlineGame({
  online,
  controller,
  origin,
  onLeave,
}: {
  online: Online;
  controller: RoomController;
  origin: string;
  onLeave: () => void;
}) {
  const { game, promoting } = online.model;
  const over = game.result.status !== 'ongoing';
  const threeSeats = game.order.length > 2;
  const opponent = opponentOf(online);
  const waiting = Object.values(online.seats).some((s) => s === 'open');
  const out = mySeatOut(online);
  const card = threeSeats ? resultCard(game) : null;
  const [resigning, setResigning] = useState(false);
  const resignButton = useRef<HTMLButtonElement>(null);
  const keepPlaying = useConfirmFocus(resigning, () => resignButton.current);
  const [sound, setSound] = useState(true);
  const list = useRef<HTMLOListElement>(null);
  const moveCount = useRef(game.moves.length);
  const { opened: coastOpened, lit } = useCoastMoment(game);
  // Why the piece just tapped cannot move.
  const [why, setWhy] = useState<string | null>(null);
  useEffect(() => setWhy(null), [game]);
  useEffect(() => {
    const before = moveCount.current;
    moveCount.current = game.moves.length;
    if (sound) play(soundsFor(before, game.moves.length, over, coastOpened()));
  }, [game.moves.length]);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [game.moves.length]);
  useEffect(() => {
    if (over) setResigning(false);
  }, [over]);
  const acts = canAct(online);
  const offer = online.drawOffer;
  const { ruleset } = online;
  const status = online.model.game.ruleset.overrides ? 'proposed' : undefined;
  // The room's clock (S66): shown from the server's times, redrawn while one runs.
  const { timed } = online.model;
  const [now, setNow] = useState(() => Date.now());
  const away = awayLeft(online, now);
  const ticking = !over && (timed?.clock.since != null || Object.keys(online.away).length > 0);
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [ticking]);
  const clocks = clockLines(online.model, now);
  const awayText = (side: string) =>
    away[side] !== undefined ? ` · out of time in ${formatLeft(away[side])}` : '';
  const flagged = (side: string) => clocks.find((c) => c.side === side)?.flagged === true;

  const marks = { ...onlineHighlights(online), coastOpened: lit };
  const announcer = useAnnouncer({
    game,
    selected: online.model.selected,
    reach: online.model.showMoves ? marks.targets.length : null,
    me: online.seat,
  });

  return (
    <div className="table">
      <LiveRegion text={announcer.text} />
      <div className="table-board">
        <Board
          board={boardData}
          pieceLetters={pieceLetters}
          seat={online.seat}
          players={game.rules.players}
          position={game.position}
          highlights={marks}
          onSquareClick={(at) => {
            const reason = canPlay(online) ? whyNot(online.model, at) : null;
            setWhy(reason);
            if (reason) announcer.say(reason);
            controller.press(at);
          }}
          target
        />
      </div>

      <aside className="panel" aria-label="Online game">
        <p
          className="status"
          data-result={game.result.status}
          data-check={game.inCheck ? '' : undefined}
        >
          {onlineStatus(online)}
        </p>

        {why && (
          <p className="facts notice" data-why="">
            {why}
          </p>
        )}

        {online.closed === 'outdated' && (
          <p className="facts banner" role="alert">
            {RELOAD_TEXT}{' '}
            <button type="button" onClick={() => window.location.reload()}>
              Reload
            </button>
          </p>
        )}
        {online.closed === 'desync' && (
          <p className="facts banner" role="alert">
            {DESYNC_TEXT}{' '}
            <button type="button" onClick={() => window.location.reload()}>
              Reload
            </button>
          </p>
        )}
        {online.closed === 'replaced' && (
          <p className="facts banner" role="alert">
            {REPLACED_TEXT}
          </p>
        )}
        {online.notice && (
          <p className="facts banner" role="alert">
            {online.notice}
          </p>
        )}

        {threeSeats ? (
          <ul className="seats" aria-label="Seats">
            {seatLines(game).map((s) => (
              <li
                key={s.side}
                data-seat={s.side}
                data-turn={s.toMove ? 'true' : 'false'}
                data-state={s.state}
                {...(s.toMove && { 'aria-current': true })}
              >
                <span className="seat-name">
                  {s.name}
                  {s.side === online.seat && ' (you)'}
                </span>
                <span className="seat-note">
                  {online.computer.includes(s.side) && (
                    <>
                      <span className="seat-bot">Computer</span>
                      {' · '}
                    </>
                  )}
                  {SEAT_WORDS[online.seats[s.side] ?? 'open']}
                  {awayText(s.side)}
                  {s.text && ` · ${s.text}`}
                  {flagged(s.side) && !s.text.includes('out of time') && ' · out of time'}
                </span>
                {timed && (
                  <span className="seat-time" aria-label={`${s.name} time`}>
                    {formatLeft(clocks.find((c) => c.side === s.side)?.ms ?? 0)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="facts">
            You play <strong>{title(online.seat)}</strong> · Opponent{' '}
            <strong>{SEAT_WORDS[online.seats[opponent] ?? 'open']}</strong>
            {awayText(opponent)}
          </p>
        )}

        {!threeSeats && timed && (
          <ul className="seats" aria-label="Clocks">
            {clockSeats(clocks, over, game.turn).map((c) => (
              <li
                key={c.side}
                data-seat={c.side}
                data-turn={c.toMove ? 'true' : 'false'}
                {...(c.toMove && { 'aria-current': true })}
                {...(c.flagged && { 'data-flag': 'true' })}
              >
                <span className="seat-name">
                  {c.name}
                  {c.side === online.seat && ' (you)'}
                </span>
                <span className="seat-note">{c.text}</span>
                <span className="seat-time" aria-label={`${c.name} time`}>
                  {formatLeft(c.ms)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {online.control && (
          <p className="facts">
            Time control:{' '}
            <strong>
              {choiceText({
                control: online.control.id,
                ...(online.showOnly && { showOnly: true }),
              })}
            </strong>
          </p>
        )}

        {card && (
          <section className="result-card" aria-label="Result" data-tone={card.tone}>
            <h3>{card.heading}</h3>
            <p>{card.detail}</p>
          </section>
        )}
        {threeSeats &&
          !over &&
          noticeLines(game).map((line) => (
            <p key={line} className="facts notice">
              {line}
            </p>
          ))}
        {threeSeats && !over && phaseLine(game) && <p className="facts phase">{phaseLine(game)}</p>}
        {out && !over && (
          <p className="facts banner" role="status">
            You are out of this game. You stay in the room and see the rest of it.
          </p>
        )}

        {promoting && (
          <div className="promotion" role="group" aria-label="Promote the pawn to">
            <span>Promote to</span>
            {promoting.choices.map((piece) => (
              <button key={piece} type="button" onClick={() => controller.promote(piece)}>
                {title(piece.replace(/-/g, ' '))}
              </button>
            ))}
            <button type="button" onClick={() => controller.cancelPromotion()}>
              Cancel
            </button>
          </div>
        )}

        {waiting && !over && <Invite online={online} origin={origin} />}
        {!waiting && (
          <p className="facts small">
            Room <strong>{online.code}</strong>
          </p>
        )}

        {!over && !waiting && !out && (
          <div
            className="conduct"
            role="group"
            aria-label={threeSeats ? 'Resign' : 'Resign or draw'}
          >
            {resigning ? (
              <>
                <span className="facts">
                  {threeSeats ? resignPrompt(game, online.seat) : 'Resign this game?'}
                </span>
                <button
                  type="button"
                  disabled={!acts}
                  onClick={() => {
                    setResigning(false);
                    controller.resign();
                  }}
                >
                  Yes, resign
                </button>
                <button type="button" ref={keepPlaying} onClick={() => setResigning(false)}>
                  Keep playing
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  ref={resignButton}
                  disabled={!acts}
                  onClick={() => setResigning(true)}
                >
                  Resign
                </button>
                {!threeSeats && offer === null && (
                  <button type="button" disabled={!acts} onClick={() => controller.offerDraw()}>
                    Offer draw
                  </button>
                )}
                {!threeSeats && offer === online.seat && (
                  <span className="facts">Draw offered</span>
                )}
                {!threeSeats && offer !== null && offer !== online.seat && (
                  <>
                    <span className="facts">{title(offer)} offers a draw</span>
                    <button type="button" disabled={!acts} onClick={() => controller.acceptDraw()}>
                      Accept draw
                    </button>
                    <button type="button" disabled={!acts} onClick={() => controller.declineDraw()}>
                      Decline
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        )}

        <div className="segmented" role="group" aria-label="Play aids">
          <button
            type="button"
            aria-pressed={online.model.showMoves}
            onClick={() => controller.toggleMoves()}
          >
            Show legal moves
          </button>
          <button
            type="button"
            aria-pressed={online.model.showDanger}
            onClick={() => controller.toggleDanger()}
          >
            Show danger
          </button>
          <button type="button" aria-pressed={sound} onClick={() => setSound((v) => !v)}>
            Sound
          </button>
        </div>

        <ol className="moves" aria-label="Moves" tabIndex={0} ref={list}>
          {rounds(game).map((r) => (
            <li key={r.number} value={r.number}>
              <span>{r.first}</span>
              {r.second && <span>{r.second}</span>}
              {r.third && <span>{r.third}</span>}
            </li>
          ))}
        </ol>

        <div className="segmented" role="group" aria-label="Game record">
          <button
            type="button"
            disabled={game.moves.length === 0}
            onClick={() => saveRecordFile(game, ruleset, onlineTimed(online))}
          >
            Save game record
          </button>
          <BoardImageButton
            disabled={game.moves.length === 0}
            caption={{
              headline: statusLine(game),
              detail: detailLine(ruleset.name, game.moves.length),
            }}
          />
        </div>

        <button type="button" className="again" onClick={onLeave}>
          Leave room
        </button>

        <p className="facts small">
          {ruleset.name}
          {status ? ' · Custom' : ''}
        </p>
      </aside>
    </div>
  );
}

/**
 * The page at /room/<code> (S53): looks for the room, previews it, joins it and plays. All the
 * logic is in `RoomController`; this draws its phase. A `controller` is passed in tests.
 */
export function OnlineRoom({
  code,
  controller,
  store = browserStore(),
  origin = typeof window === 'undefined' ? '' : window.location.origin,
  onLeave = () => {},
  linkTo,
  online,
}: {
  code: string;
  controller?: RoomController;
  /** Whether the browser is online; the browser says by default (tests set it). */
  online?: boolean;
  store?: Store | null;
  origin?: string;
  /** The player leaves the room page (back to the game). */
  onLeave?: () => void;
  linkTo?: LinkTo;
}) {
  const room = useMemo(
    () =>
      controller ??
      new RoomController({
        code,
        store,
        fetch: (url, init) => fetch(url, init),
        // The browser's WebSocket has more events than the connection listens to.
        open: () => new WebSocket(socketUrl(window.location, code)) as unknown as SocketLike,
      }),
    [controller, code],
  );
  const phase = useSyncExternalStore(room.subscribe, room.getSnapshot, room.getSnapshot);
  const live = useOnline();
  const connected = online ?? live;
  useEffect(() => {
    void room.start();
    // Back on the network, or the page shown again: reconnect now rather than after the wait.
    const nudge = () => room.nudge();
    window.addEventListener('online', nudge);
    document.addEventListener('visibilitychange', nudge);
    return () => {
      window.removeEventListener('online', nudge);
      document.removeEventListener('visibilitychange', nudge);
      room.stop();
    };
  }, [room]);
  // Offline, the room page says so above whatever the room shows; the room's own reconnect logic
  // is unchanged, and the controller looks again once the browser is back online (decision 0025).
  return (
    <>
      {!connected && (
        <p className="facts banner offline-notice" role="status">
          {ONLINE_ONLY_TEXT}
        </p>
      )}
      <RoomPhase phase={phase} room={room} origin={origin} onLeave={onLeave} linkTo={linkTo} />
    </>
  );
}

function RoomPhase({
  phase,
  room,
  origin,
  onLeave,
  linkTo,
}: {
  phase: Phase;
  room: RoomController;
  origin: string;
  onLeave: () => void;
  linkTo?: LinkTo | undefined;
}) {
  switch (phase.kind) {
    case 'loading':
      return (
        <p className="facts" role="status">
          Looking for the room…
        </p>
      );
    case 'joining':
      return (
        <p className="facts" role="status">
          Connecting to the room…
        </p>
      );
    case 'problem':
      return (
        <RoomProblem
          phase={phase}
          onRetry={() => void room.start()}
          onLeave={onLeave}
          linkTo={linkTo}
        />
      );
    case 'preview':
      return <RoomPreview phase={phase} onJoin={() => room.join()} linkTo={linkTo} />;
    case 'playing':
      return (
        <OnlineGame online={phase.online} controller={room} origin={origin} onLeave={onLeave} />
      );
  }
}
