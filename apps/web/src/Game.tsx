import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useConfirmFocus } from './confirmFocus';
import { deadline, unbuiltFeatures } from '@chess9s/engine';
import { RulesScreen } from './Rules';
import { BoardImageButton } from './BoardImageButton';
import { detailLine } from './game/boardImage';
import { JoinByCode } from './JoinByCode';
import { addSpent, formatElapsed, formatLeft, play, soundsFor } from './game/aids';
import { clockSeats, controlText, SHOW_ONLY_HELP } from './game/clockText';
import { controlById, hotSeatControls, timeControls } from './game/timeControls';
import {
  HARD_REDUCED_NOTE,
  hardReduced,
  searchMove,
  warmUp,
  type BotSearch,
} from './game/botClient';
import {
  DEFAULT_LEVEL_2P,
  LEVELS,
  LEVELS_3P,
  LEVEL_HELP_3P,
  LEVEL_LABEL_3P,
  LEVEL_HELP,
  canToggleBot,
  followSeat,
  levelOf,
  toggleBot,
  undoForHuman,
  type Level,
} from './game/bots';
import { clearGuest, loadGuest, saveGuest, type Mode, type Store } from './game/guest';
import { openRecord, saveRecordFile, type Opened } from './game/record';
import { gameStates } from './game/review';
import { opponentLine } from './game/opponent';
import { useCoastMoment } from './coastMoment';
import { usePieceStyle } from './pieceStyle';
import { GameReview } from './GameReview';
import { Board } from './board/Board';
import { LiveRegion, useAnnouncer } from './Announcer';
import { boardData, pieceLetters } from './board/data';
import {
  DEFAULT_RULESET_ID,
  createRulesFor,
  listRulesets,
  statusLabel,
  statusMeaning,
  type RulesetInfo,
} from './game/rules';
import {
  noticeLines,
  phaseLine,
  resignable,
  resignPrompt,
  resultCard,
  seatLines,
} from './game/threeText';
import {
  canUndo,
  cancelPromotion,
  choose,
  clockLines,
  click,
  highlights,
  isPaused,
  newModel,
  pauseTimed,
  playFor,
  fromGame,
  gameInProgress,
  promote,
  resignFor,
  resumeTimed,
  rounds,
  startTimed,
  statusLine,
  tick,
  toggleDanger,
  toggleMoves,
  undo,
  whyNot,
  type Model,
} from './game/session';

type View = 'light' | 'dark' | 'dragon' | 'follow';
const VIEWS: { id: View; label: string; players: 2 | 3 }[] = [
  // Dark first: it makes the first move.
  { id: 'dark', label: 'Dark', players: 2 },
  { id: 'light', label: 'Light', players: 2 },
  { id: 'dragon', label: 'Dragon', players: 3 },
  { id: 'follow', label: 'Follow turn', players: 2 },
];

const pretty = (id: string) => id.replace(/-/g, ' ');

/** "Computer levels: Random plays any legal move; Easy looks one move ahead: its own; …". */
const levelHelp = `Computer levels: ${LEVELS.map((l) => `${l} ${l === 'Random' ? 'plays ' : ''}${LEVEL_HELP[l]}`).join('; ')}.`;
/** The same for a 3-player seat. */
const levelHelp3p = `Computer levels: ${LEVELS_3P.map((l) => `${LEVEL_LABEL_3P[l]} ${LEVEL_HELP_3P[l]}`).join('; ')}.`;
const title = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

/** Lost piece types with counts: "pawn ×3, rook". */
function lostLine(pieces: string[]): string {
  const counts = new Map<string, number>();
  for (const id of pieces) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].map(([id, n]) => (n > 1 ? `${pretty(id)} ×${n}` : pretty(id))).join(', ');
}

/**
 * Shown when the computer has the next move of a game with no moves yet: at the start, or after
 * Undo takes the game back there. It waits so the time control and the settings can still change.
 */
export const START_TEXT =
  'The computer moves first. It waits so you can change the settings: press Start when you are ready.';

/** While the computer looks for its move (Hard can take a few seconds on a phone). */
export const thinkingText = (seat?: string): string =>
  seat ? `Computer (${seat}) is thinking…` : 'Computer is thinking…';

/** A group of buttons with its name shown above it; the name is the group's accessible name too. */
function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="labeled">
      <span className="labeled-name" aria-hidden="true">
        {label}
      </span>
      <div className="segmented" role="group" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

function browserStore(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** A game New game put aside, and the choices it was played with. */
interface Aside {
  model: Model;
  mode: Mode;
  side: string;
  view: View;
}

/** Pause before the computer moves, so the player sees their own move land. */
const BOT_DELAY_MS = 500;

/**
 * `ruleset` is the one being played (default: Standard, standard-2p). `initial` starts the screen from a given
 * game (tests); otherwise a new game. `onChangeRuleset` returns to the picker.
 */
export function Game({
  initial,
  ruleset = listRulesets().find((r) => r.id === DEFAULT_RULESET_ID)!,
  onChangeRuleset,
  onOpenRecord,
  onPlayOnline,
  onJoinRoom,
  onBusy,
  onOpponent,
  start,
  store = browserStore(),
}: {
  initial?: Model;
  /**
   * How the home page's button asked to play. A game in progress played that way is picked up; one
   * played the other way steps aside for a new game, and can be brought back.
   */
  start?: Mode | undefined;
  /** Told who the game is against whenever that changes: the page's subtitle. */
  onOpponent?: (line: string) => void;
  /** Whether a game is in progress (moved and not over): no update is offered while it is (D90). */
  onBusy?: (busy: boolean) => void;
  /** Where guest play is kept; the browser's localStorage by default. */
  store?: Store | null;
  ruleset?: RulesetInfo;
  onChangeRuleset?: () => void;
  /** A game record was opened; the app shows its game, on the ruleset it names. */
  onOpenRecord?: (record: Opened & { ok: true }) => void;
  /** Make an online room for this ruleset (S53). */
  onPlayOnline?: () => void;
  /** Go to the room with this code. */
  onJoinRoom?: (code: string) => void;
}) {
  const rules = useMemo(
    () => createRulesFor(ruleset),
    [ruleset.id, ruleset.version, ruleset.overrides],
  );
  const saved = useMemo(
    () => (initial || !store ? null : loadGuest(store, rules, ruleset)),
    // Read once, when the screen opens.
    [],
  );
  const savedModel = useMemo(
    () => (saved ? fromGame(saved.game, saved.timed ?? null) : null),
    [saved],
  );
  // Asked for a new way to play: a finished game, or one played the other way, is not picked up.
  const fresh =
    start !== undefined &&
    saved !== null &&
    (saved.game.result.status !== 'ongoing' ||
      (saved.mode !== start && gameInProgress(saved.game)));
  const [model, setModel] = useState(
    () => initial ?? ((!fresh && savedModel) || newModel(rules, ruleset)),
  );
  const [mode, setMode] = useState<Mode>(start ?? saved?.mode ?? 'hot-seat');
  // 3-player games: the computer plays the seats in `bots` (S58), each at its level (S62).
  const [bots, setBots] = useState<string[]>(saved?.bots ?? []);
  const [levels, setLevels] = useState<Record<string, Level>>(saved?.levels ?? {});
  const three = rules.players === 3;
  // 2-player games against the computer (owner note, 28 Nov 2026): the person picks a side, the
  // side that moves first by default, and the computer's level. New game switches sides.
  const [side, setSide] = useState<string>(() =>
    saved?.side && model.game.order.includes(saved.side) ? saved.side : model.game.order[0]!,
  );
  const [level, setLevel] = useState<Level>(saved?.level ?? DEFAULT_LEVEL_2P);
  // 3-player games turn the board to the side to move (each seat's view, D34); 2-player games
  // start on Light's view, or the person's side against the computer.
  const [view, setView] = useState<View>(
    three ? 'follow' : mode === 'computer' ? (side as View) : 'light',
  );
  // When the computer has the first move of a new game, it waits for Start, so the person can
  // still pick the time control and the other settings.
  const [startPressed, setStarted] = useState(false);
  // The game New game put aside, until the new one's first move.
  const [aside, setAside] = useState<Aside | null>(() =>
    fresh && savedModel && saved && gameInProgress(saved.game)
      ? { model: savedModel, mode: saved.mode, side, view }
      : null,
  );
  // Why the piece just tapped cannot move.
  const [why, setWhy] = useState<string | null>(null);
  // Looking back through the game: the number of moves shown, or null while playing.
  const [reviewing, setReviewing] = useState<number | null>(null);
  const { game, promoting, choosing } = model;
  const over = game.result.status !== 'ongoing';
  const card = three ? resultCard(game) : null;
  const seat = view === 'follow' ? followSeat(game, bots) : view;
  const missing = unbuiltFeatures(rules);
  const lost = Object.entries(game.lost);
  const list = useRef<HTMLOListElement>(null);
  const [sound, setSound] = useState(true);
  const [showRules, setShowRules] = useState(false);
  // 3-player games: the seat whose Resign button was pressed and awaits its confirm step (S67).
  const [resigning, setResigning] = useState<string | null>(null);
  const resignFrom = useRef<string | null>(null);
  const keepPlaying = useConfirmFocus(resigning !== null, () =>
    document.querySelector<HTMLElement>(`[data-resign="${resignFrom.current}"]`),
  );
  const [elapsed, setElapsed] = useState(0);
  // 3-player games: the time each seat has had the move, for display only (untimed, decision 0017).
  const [spent, setSpent] = useState<Record<string, number>>({});
  const started = useRef(Date.now());
  const moveCount = useRef(game.moves.length);
  // Against the computer (2 players), the computer has the side the person did not pick; S58
  // adds the computer to 3-player games.
  const botSide = !three && mode === 'computer' ? game.order.find((s) => s !== side) : undefined;
  // A clock (S65): the Pause button stops it, and with it the computer and the board.
  const { timed } = model;
  const paused = isPaused(model);
  const begun = game.moves.length > 0 || game.resignations.length > 0;
  const botToMove =
    (botSide !== undefined ? game.turn === botSide : three && bots.includes(game.turn)) &&
    !over &&
    !paused;
  // The computer's opening move waits for Start.
  const holding = botToMove && !begun && !startPressed;
  const botTurn = botToMove && !holding;
  const [now, setNow] = useState(() => Date.now());
  const clocks = clockLines(model, now);
  const [clockHelp, setClockHelp] = useState(false);
  const pickSide = (s: string) => {
    setSide(s);
    if (view !== 'follow') setView(s as View);
  };
  // The computer's worker starts as soon as the computer is in the game, not at its first move (S107).
  const withComputer = three ? bots.length > 0 : mode === 'computer';
  useEffect(() => {
    if (withComputer) warmUp();
  }, [withComputer]);
  // Where Hard cannot think in the background, it plays at Medium's settings and says so (D102).
  const hardChosen = three
    ? bots.some((b) => levelOf(game, levels, b) === 'Hard')
    : level === 'Hard';
  const hardNote = hardChosen && hardReduced('Hard');
  useEffect(() => {
    if (!botTurn) return;
    let search: BotSearch | undefined;
    const id = setTimeout(() => {
      // Search off-thread, and play the move only on the game it was found for.
      search = searchMove(
        game,
        (move) => setModel((m) => (move && m.game === game ? playFor(m, move) : m)),
        three ? levelOf(game, levels, game.turn) : level,
      );
    }, BOT_DELAY_MS);
    return () => {
      clearTimeout(id);
      search?.cancel();
    };
  }, [botTurn, game, levels, level]);
  const inProgress = gameInProgress(game);
  useEffect(() => {
    onBusy?.(inProgress);
  }, [inProgress]);
  useEffect(() => () => onBusy?.(false), []);
  // Keep the game in the browser, with its clock: it comes back paused.
  // A game put aside stays the one kept until the new one has a move, so a reload cannot lose it.
  const waiting = aside !== null && game.moves.length === 0 && gameInProgress(aside.model.game);
  // A game record only looked at does not replace the game kept for its ruleset.
  const looking = initial !== undefined && game === initial.game;
  const hold = waiting || looking;
  const kept = { game, mode, bots, levels, ...(!three && { side, level }) };
  const latest = useRef({ ...kept, timed, hold });
  latest.current = { ...kept, timed, hold };
  useEffect(() => {
    if (store && !hold) saveGuest(store, { ...kept, ...(timed && { timed }) });
    // A resignation is not a move, so the game itself is the sign that something changed.
  }, [game, mode, bots, levels, side, level, timed, hold]);
  // Leaving the page keeps the time the running seat has used.
  useEffect(() => {
    if (!store || typeof window === 'undefined') return;
    const keep = () => {
      const { timed: t, hold: held, ...rest } = latest.current;
      if (held) return;
      saveGuest(store, { ...rest, ...(t && { timed: t }) });
    };
    const hidden = () => document.visibilityState === 'hidden' && keep();
    window.addEventListener('pagehide', keep);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', keep);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);
  // The clock: the display follows it, and a seat whose time is up runs out (D66).
  const ticking = timed !== null && !paused && !over;
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      setModel((m) => tick(m, t));
    }, 250);
    return () => clearInterval(id);
  }, [ticking]);
  const due = timed && ticking ? deadline(timed.clock) : null;
  useEffect(() => {
    if (due === null) return;
    const id = setTimeout(
      () => {
        const t = Date.now();
        setNow(t);
        setModel((m) => tick(m, t));
      },
      Math.max(0, due - Date.now()),
    );
    return () => clearTimeout(id);
  }, [due]);
  const picker = useRef<HTMLInputElement>(null);
  const [recordProblem, setRecordProblem] = useState<string | null>(null);
  const saveRecord = () => saveRecordFile(game, ruleset, timed);
  const openFile = async (file: File | undefined) => {
    if (!file) return;
    const opened = openRecord(await file.text());
    if (opened.ok) {
      setRecordProblem(null);
      onOpenRecord?.(opened);
    } else setRecordProblem(opened.problem);
  };
  const restart = () => {
    // The old game can be brought back until the new one's first move.
    setAside(begun ? { model: pauseTimed(model), mode, side, view } : null);
    if (store && !inProgress) clearGuest(store, ruleset.id);
    announcer.newGame();
    // The time control chosen stays for the next game; its clock starts now.
    const next = newModel(rules, ruleset);
    setModel(timed ? startTimed(next, timed.control, timed.showOnly) : next);
    setReviewing(null);
    setStarted(false);
    // A rematch against the computer: the person takes the other side.
    if (botSide !== undefined) pickSide(botSide);
  };
  const bringBack = () => {
    if (!aside) return;
    setModel(aside.model);
    setMode(aside.mode);
    setSide(aside.side);
    setView(aside.view);
    setAside(null);
  };
  useEffect(() => {
    if (game.moves.length > 0) setAside(null);
  }, [game.moves.length]);
  // Undo takes back the computer's reply too, so it is the player's turn again.
  const undoMove = () =>
    setModel((m) => {
      if (three) return undoForHuman(m, bots);
      const back = undo(m);
      return botSide !== undefined && back.game.turn === botSide ? undo(back) : back;
    });
  // A pending resignation lapses when the game moves on (a move, an undo, a new game).
  useEffect(() => setResigning(null), [game]);
  useEffect(() => setWhy(null), [game]);
  const { opened: coastOpened, lit } = useCoastMoment(game);
  // Sound on each new move.
  useEffect(() => {
    const before = moveCount.current;
    moveCount.current = game.moves.length;
    if (sound) play(soundsFor(before, game.moves.length, over, coastOpened()));
  }, [game.moves.length]);
  // Elapsed time since the game began; it stops at the end and restarts with a new game.
  useEffect(() => {
    if (game.moves.length === 0) {
      started.current = Date.now();
      setElapsed(0);
      setSpent({});
    }
  }, [game.moves.length]);
  // Each second goes to the seat whose turn it is; the part second left when the turn changes
  // or the game ends goes to that seat too.
  useEffect(() => {
    if (!three || over) return;
    const side = game.turn;
    let last = Date.now();
    const take = () => {
      const now = Date.now();
      const ms = now - last;
      last = now;
      setSpent((s) => addSpent(s, side, ms));
    };
    const id = setInterval(take, 1000);
    return () => {
      clearInterval(id);
      take();
    };
  }, [three, over, game.turn]);
  useEffect(() => {
    if (over) return;
    const id = setInterval(() => setElapsed(Date.now() - started.current), 1000);
    return () => clearInterval(id);
  }, [over]);
  // Keep the latest move in view.
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [game.moves.length]);

  const states = useMemo(
    () => (reviewing === null ? null : gameStates(game)),
    [reviewing === null, game],
  );
  // A move, an undo or a new game goes back to the board in play.
  useEffect(() => setReviewing(null), [game]);
  const shown = reviewing === null ? undefined : states?.[reviewing];
  const marks = shown
    ? { ...highlights(fromGame(shown)), movable: [] }
    : { ...highlights(model), coastOpened: lit };
  const line = opponentLine({
    players: rules.players,
    mode,
    level,
    bots: game.order
      .filter((s) => bots.includes(s))
      .map((s) => ({ seat: s, level: levelOf(game, levels, s) })),
  });
  useEffect(() => onOpponent?.(line), [line]);
  const { style, setStyle } = usePieceStyle();
  // The rest of the panel is folded away while a game is on, and unfolds when it ends.
  const [more, setMore] = useState(over);
  useEffect(() => setMore(over), [over]);
  const announcer = useAnnouncer({
    game,
    selected: model.selected,
    reach: model.showMoves ? marks.targets.length : null,
    me: !three && mode === 'computer' ? side : undefined,
  });

  // Who plays: asked before the game begins, and under More once it has.
  const opponents = (
    <>
      {!three && (
        <div className="segmented" role="group" aria-label="Opponent">
          {(['hot-seat', 'computer'] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => {
                setMode(id);
                if (id === 'computer' && view !== 'follow') setView(side as View);
              }}
            >
              {id === 'computer' ? 'Computer' : 'Two players'}
            </button>
          ))}
        </div>
      )}

      {!three && mode === 'computer' && (
        <>
          {!begun && (
            <Labeled label="Play as">
              {game.order.map((s) => (
                <button key={s} type="button" aria-pressed={side === s} onClick={() => pickSide(s)}>
                  {title(s)}
                </button>
              ))}
            </Labeled>
          )}
          <Labeled label="Computer level">
            {LEVELS.map((l) => (
              <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}>
                {l}
              </button>
            ))}
          </Labeled>
          <p className="facts small">{levelHelp}</p>
          {hardNote && <p className="facts small">{HARD_REDUCED_NOTE}</p>}
        </>
      )}

      {three && (
        <>
          <p className="facts small">{levelHelp3p}</p>
          {hardNote && <p className="facts small">{HARD_REDUCED_NOTE}</p>}
          <Labeled label="Computer plays as">
            {game.order.map((side) => (
              <button
                key={side}
                type="button"
                aria-pressed={bots.includes(side)}
                disabled={!canToggleBot(bots, side)}
                onClick={() => setBots((b) => toggleBot(b, side))}
              >
                {title(side)}
              </button>
            ))}
          </Labeled>
          {game.order
            .filter((side) => bots.includes(side))
            .map((side) => (
              <Labeled key={side} label={`${title(side)} computer level`}>
                {LEVELS_3P.map((level) => (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={levelOf(game, levels, side) === level}
                    onClick={() => setLevels((l) => ({ ...l, [side]: level }))}
                  >
                    {LEVEL_LABEL_3P[level]}
                  </button>
                ))}
              </Labeled>
            ))}
        </>
      )}
    </>
  );

  return (
    <div className="table">
      <LiveRegion text={announcer.text} />
      <div className="table-board">
        <Board
          board={boardData}
          pieceLetters={pieceLetters}
          seat={seat}
          players={rules.players}
          position={(shown ?? game).position}
          highlights={marks}
          onSquareClick={(at) => {
            if (botTurn || shown) return;
            const reason = whyNot(model, at);
            setWhy(reason);
            if (reason) announcer.say(reason);
            setModel((m) => click(m, at));
          }}
          target
        />
      </div>

      <aside className="panel">
        <p
          className="status"
          data-result={game.result.status}
          data-check={game.inCheck ? '' : undefined}
        >
          {statusLine(game)}
        </p>

        {holding && (
          <div className="promotion" role="group" aria-label="Start">
            <span>{START_TEXT}</span>
            <button type="button" onClick={() => setStarted(true)}>
              Start
            </button>
          </div>
        )}

        {botTurn && (
          <p className="facts notice thinking" role="status">
            {thinkingText(three ? title(game.turn) : undefined)}
          </p>
        )}

        {why && (
          <p className="facts notice" data-why="">
            {why}
          </p>
        )}

        {aside && !begun && (
          <p className="facts notice" data-aside="">
            {gameInProgress(aside.model.game)
              ? 'New game. Your last game is kept until the first move.'
              : 'New game.'}{' '}
            <button type="button" className="again" onClick={bringBack}>
              Undo new game
            </button>
          </p>
        )}

        {!begun && !over && (
          <section className="setup" aria-labelledby="setup-title">
            <h2 id="setup-title">Who is playing?</h2>
            {opponents}
            <div className="timecontrol" role="group" aria-label="Time control">
              <label>
                Time control{' '}
                <select
                  aria-label="Time control"
                  value={timed?.control.id ?? timeControls.default}
                  onChange={(e) => {
                    const control = controlById(e.target.value);
                    if (control)
                      setModel((m) => startTimed(m, control, m.timed?.showOnly ?? false));
                  }}
                >
                  {hotSeatControls().map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              {/* Show only needs a timed control, so it is offered only with one. */}
              {timed && (
                <div className="segmented">
                  <button
                    type="button"
                    aria-pressed={timed.showOnly}
                    onClick={() => setModel((m) => startTimed(m, timed.control, !timed.showOnly))}
                  >
                    Show only
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        <button type="button" className="guide" onClick={() => setShowRules(true)}>
          Quick Start Guide
        </button>

        {three && (
          <ul className="seats" aria-label="Seats">
            {seatLines(game).map((s) => (
              <li
                key={s.side}
                data-seat={s.side}
                data-turn={s.toMove ? 'true' : 'false'}
                data-state={s.state}
                {...(s.toMove && { 'aria-current': true })}
                {...(clocks.find((c) => c.side === s.side)?.flagged && { 'data-flag': 'true' })}
              >
                <span className="seat-name">{s.name}</span>
                <span className="seat-note">
                  {bots.includes(s.side) && (
                    <>
                      <span className="seat-bot">Computer</span>
                      {s.text && ' · '}
                    </>
                  )}
                  {s.text}
                  {clocks.find((c) => c.side === s.side)?.flagged &&
                    !s.text.includes('out of time') && <>{s.text && ' · '}out of time</>}
                </span>
                <span className="seat-time" aria-label={`${s.name} time`}>
                  {timed
                    ? formatLeft(clocks.find((c) => c.side === s.side)?.ms ?? 0)
                    : formatElapsed(spent[s.side] ?? 0)}
                </span>
              </li>
            ))}
          </ul>
        )}

        {!three && timed && (
          <ul className="seats" aria-label="Clocks">
            {clockSeats(clocks, over, game.turn).map((c) => (
              <li
                key={c.side}
                data-seat={c.side}
                data-turn={c.toMove ? 'true' : 'false'}
                {...(c.toMove && { 'aria-current': true })}
                {...(c.flagged && { 'data-flag': 'true' })}
              >
                <span className="seat-name">{c.name}</span>
                <span className="seat-note">{c.text}</span>
                <span className="seat-time" aria-label={`${c.name} time`}>
                  {formatLeft(c.ms)}
                </span>
              </li>
            ))}
          </ul>
        )}

        {card && (
          <section className="result-card" aria-label="Result" data-tone={card.tone}>
            <h3>{card.heading}</h3>
            <p>{card.detail}</p>
          </section>
        )}

        {three &&
          !over &&
          noticeLines(game).map((line) => (
            <p key={line} className="facts notice">
              {line}
            </p>
          ))}
        {three && resignable(game, bots).length > 0 && (
          <div className="resign" role="group" aria-label="Resign">
            {resigning === null ? (
              <div className="segmented">
                {resignable(game, bots).map((side) => (
                  <button
                    key={side}
                    type="button"
                    data-resign={side}
                    onClick={() => {
                      resignFrom.current = side;
                      setResigning(side);
                    }}
                  >
                    Resign as {title(side)}
                  </button>
                ))}
              </div>
            ) : (
              <div className="promotion" role="alertdialog" aria-label="Confirm resignation">
                <span>{resignPrompt(game, resigning)}</span>
                <button
                  type="button"
                  onClick={() => {
                    setModel((m) => resignFor(m, resigning));
                    setResigning(null);
                  }}
                >
                  Confirm
                </button>
                <button type="button" ref={keepPlaying} onClick={() => setResigning(null)}>
                  Keep playing
                </button>
              </div>
            )}
          </div>
        )}
        {three && phaseLine(game) && <p className="facts phase">{phaseLine(game)}</p>}

        <p className="facts">
          Time <strong aria-label="Elapsed time">{formatElapsed(elapsed)}</strong>
          {three && !timed && ' · Untimed'}
          <button
            type="button"
            className="help"
            aria-label="About the clock"
            aria-expanded={clockHelp}
            aria-controls="clock-help"
            onClick={() => setClockHelp((v) => !v)}
          >
            ?
          </button>
        </p>
        {clockHelp && (
          <p id="clock-help" className="facts small clock-help">
            {SHOW_ONLY_HELP}
          </p>
        )}

        {begun && timed && (
          <p className="facts">
            Time control: <strong>{controlText(timed)}</strong>
          </p>
        )}
        {timed && !over && (
          <div className="segmented" role="group" aria-label="Clock">
            <button
              type="button"
              onClick={() => setModel((m) => (isPaused(m) ? resumeTimed(m) : pauseTimed(m)))}
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
          </div>
        )}
        {paused && (
          <p className="facts notice" role="status">
            Paused. Press Resume to go on.
          </p>
        )}

        {promoting && (
          <div className="promotion" role="group" aria-label="Promote the pawn to">
            <span>Promote to</span>
            {promoting.choices.map((piece) => (
              <button key={piece} type="button" onClick={() => setModel((m) => promote(m, piece))}>
                {title(pretty(piece))}
              </button>
            ))}
            <button type="button" onClick={() => setModel(cancelPromotion)}>
              Cancel
            </button>
          </div>
        )}

        {choosing && (
          <div
            className="promotion"
            role="group"
            aria-label={
              choosing.kind === 'mate' ? 'Which piece checkmates the Tail' : 'The pawn becomes'
            }
          >
            <span>
              {choosing.kind === 'mate' ? 'Checkmate the Tail with' : 'The pawn swaps in as'}
            </span>
            {choosing.choices.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setModel((m) => choose(m, c.value))}
              >
                {choosing.kind === 'mate' ? c.label : title(pretty(c.label))}
              </button>
            ))}
            <button type="button" onClick={() => setModel(cancelPromotion)}>
              Cancel
            </button>
          </div>
        )}

        {!three && (
          <p className="facts">
            Coast: <strong>{game.coastOpen ? 'open' : 'closed'}</strong>
            {!game.coastOpen && !over && ' · move the Dragon Tail from a5 to e5 to open it'}
          </p>
        )}

        {lost.map(([side, pieces]) => (
          <p key={side} className="facts">
            {title(side)} lost: {lostLine(pieces)}
          </p>
        ))}

        <div className="game-actions">
          <button
            type="button"
            className="again"
            disabled={!canUndo(model) || botTurn}
            onClick={undoMove}
          >
            Undo
          </button>
          <button
            type="button"
            className="again"
            onClick={restart}
            data-over={over ? '' : undefined}
          >
            New game
          </button>
        </div>

        {over &&
          game.moves.length > 0 &&
          (shown ? (
            <GameReview
              states={states!}
              at={reviewing!}
              onGo={setReviewing}
              onClose={() => setReviewing(null)}
            />
          ) : (
            <button type="button" className="again" onClick={() => setReviewing(0)}>
              Review this game
            </button>
          ))}

        <div className="segmented" role="group" aria-label="Play aids">
          <button
            type="button"
            aria-pressed={model.showMoves}
            onClick={() => setModel(toggleMoves)}
          >
            Show legal moves
          </button>
          <button
            type="button"
            aria-pressed={model.showDanger}
            onClick={() => setModel(toggleDanger)}
          >
            Show danger
          </button>
        </div>

        <ol className="moves" aria-label="Moves" tabIndex={0} ref={list}>
          {rounds(game).map((r, i) => (
            <li key={r.number} value={r.number}>
              {[r.first, r.second, r.third].map(
                (move, j) =>
                  move && (
                    <span
                      key={j}
                      {...(reviewing === i * game.order.length + j + 1 && { 'data-shown': '' })}
                    >
                      {move}
                    </span>
                  ),
              )}
            </li>
          ))}
        </ol>

        <details
          className="more"
          open={more}
          onToggle={(e) => setMore((e.currentTarget as HTMLDetailsElement).open)}
        >
          <summary>More</summary>
          <div className="more-body">
            {begun && opponents}

            <Labeled label="Display perspective">
              {VIEWS.filter((v) => (three ? true : v.players === 2)).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={view === v.id}
                  onClick={() => setView(v.id)}
                >
                  {v.label}
                </button>
              ))}
            </Labeled>

            <div className="segmented" role="group" aria-label="Sound and pieces">
              <button type="button" aria-pressed={sound} onClick={() => setSound((v) => !v)}>
                Sound
              </button>
              <button
                type="button"
                aria-pressed={style === 'letters'}
                onClick={() => setStyle(style === 'letters' ? 'pictures' : 'letters')}
              >
                Letters on pieces
              </button>
            </div>

            <div className="segmented" role="group" aria-label="Game record">
              <button type="button" disabled={game.moves.length === 0} onClick={saveRecord}>
                Save game record
              </button>
              <BoardImageButton
                disabled={game.moves.length === 0}
                caption={{
                  headline: statusLine(game),
                  detail: detailLine(ruleset.name, game.moves.length),
                }}
              />
              <button type="button" onClick={() => picker.current?.click()}>
                Open game record
              </button>
              <input
                ref={picker}
                type="file"
                hidden
                aria-label="Game record file"
                accept=".json,application/json"
                onChange={(e) => {
                  void openFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
            {recordProblem && (
              <p className="facts" role="alert">
                {recordProblem}
              </p>
            )}

            {onPlayOnline && ruleset.online && (
              <button type="button" className="again" onClick={onPlayOnline}>
                Play online
              </button>
            )}
            {onJoinRoom && <JoinByCode onJoin={onJoinRoom} />}
          </div>
        </details>

        <button type="button" className="again" onClick={onChangeRuleset}>
          Change ruleset
        </button>

        <p className="facts small">
          {ruleset.name} · {statusLabel(ruleset.status, ruleset.custom)}:{' '}
          {statusMeaning(ruleset.status, ruleset.custom)}
          {ruleset.custom && ' · kept in this browser'}
        </p>

        {missing.length > 0 && (
          <details className="missing">
            <summary>Not available yet ({missing.length})</summary>
            <ul>
              {missing.map((f) => (
                <li key={f.id}>{f.label}</li>
              ))}
            </ul>
          </details>
        )}
      </aside>
      {showRules && (
        <RulesScreen
          heading="Quick Start Guide"
          learn
          ruleset={ruleset}
          missing={missing.map((f) => f.label)}
          onClose={() => setShowRules(false)}
        />
      )}
    </div>
  );
}
