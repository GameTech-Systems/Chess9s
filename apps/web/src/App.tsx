import { Suspense, useEffect, useMemo, useState } from 'react';
import { Game } from './Game';
import { RulePicker } from './RulePicker';
import {
  Builder,
  CreateRoom,
  HowToPlay,
  Learn,
  OnlineRoom,
  Privacy,
  Puzzles,
  RulesPage,
} from './pages';
import {
  DISCUSSIONS_URL,
  FEEDBACK_URL,
  LEARN_PATH,
  LICENSES_PATH,
  PUZZLES_PATH,
  RIGHTS_HOLDER,
  STORY_SITE_URL,
} from './links';
import { parseShareLink } from './game/share';
import { loadCustoms, saveCustoms } from './game/custom';
import {
  customInfo,
  DEFAULT_3P_RULESET_ID,
  DEFAULT_RULESET_ID,
  findRuleset,
  listRulesets,
  type CustomRuleset,
  type RulesetInfo,
} from './game/rules';
import { EMBLEM_URL } from './brand';
import { BOARD_ID } from './board/Board';
import { clearGuest, savedRulesetId, unfinishedGames, type Mode, type Store } from './game/guest';
import { loadPieceStyle, PieceStyleContext, savePieceStyle, type PieceStyle } from './pieceStyle';
import { fromGame } from './game/session';
import { roomPath } from './game/share';
import type { Opened } from './game/record';
import { UpdateNotice } from './offline/UpdateNotice';
import { appUpdates, type AppUpdates } from './offline/updates';

export const PRIVACY_PATH = '/privacy';
export const BUILD_PATH = '/build';
export const HOW_PATH = '/how-to-play';
export { LEARN_PATH, PUZZLES_PATH };

function browserStore(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The year in the copyright line (NOTICE: Copyright 2026). */
const COPYRIGHT_YEAR = 2026;

/** The ruleset id of a rules page path such as /rules/standard-2p, else undefined. */
export const rulesIdOf = (pathname: string): string | undefined =>
  /^\/rules\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(pathname)?.[1];

/** The address of a game on this screen (hot-seat or against the computer), and of its online setup. */
export const playPath = (id: string): string => `/play/${id}`;
export const onlinePath = (id: string): string => `/play/${id}/online`;

/** The ruleset id of a game's address such as /play/standard-2p, else undefined. */
export const playIdOf = (pathname: string): string | undefined =>
  /^\/play\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/online)?\/?$/.exec(pathname)?.[1];

/** The room code (upper case) of a room page path such as /room/K7RX2M, else undefined. */
export const roomCodeOf = (pathname: string): string | undefined =>
  /^\/room\/([A-Za-z0-9]+)\/?$/.exec(pathname)?.[1]?.toUpperCase();

/**
 * Which page a URL path shows. The host falls back to index.html for any path, so the app decides:
 * the root is the game, a known path is its page, and anything else is the not-found page (I47).
 */
export const pageOf = (
  pathname: string,
):
  | 'privacy'
  | 'how'
  | 'learn'
  | 'puzzles'
  | 'rules'
  | 'build'
  | 'room'
  | 'play'
  | 'online'
  | 'game'
  | 'notfound' => {
  const bare = pathname.replace(/\/+$/, '');
  return bare === PRIVACY_PATH
    ? 'privacy'
    : bare === HOW_PATH
      ? 'how'
      : bare === LEARN_PATH
        ? 'learn'
        : bare === PUZZLES_PATH
          ? 'puzzles'
          : bare === BUILD_PATH
            ? 'build'
            : rulesIdOf(pathname) !== undefined
              ? 'rules'
              : roomCodeOf(pathname) !== undefined
                ? 'room'
                : playIdOf(pathname) !== undefined
                  ? bare.endsWith('/online')
                    ? 'online'
                    : 'play'
                  : bare === ''
                    ? 'game'
                    : 'notfound';
};

/**
 * The canonical address of a page (index.html names the home page's). Games, rooms, the ruleset
 * builder and unknown paths are the home page: they are not for search results.
 */
export const canonicalOf = (pathname: string): string => {
  const bare = pathname.replace(/\/+$/, '');
  const page = pageOf(pathname);
  const path =
    page === 'privacy' || page === 'how' || page === 'learn' || page === 'puzzles'
      ? bare
      : page === 'rules'
        ? `/rules/${rulesIdOf(pathname)}`
        : '';
  return `https://chess9s.com${path || '/'}`;
};

/** The browser tab title of a page. */
export const SITE_TITLE = 'Chess Nines: a 9×9 chess variant';
export const titleOf = (page: ReturnType<typeof pageOf>, rulesName?: string): string => {
  const part =
    page === 'how'
      ? 'How to play'
      : page === 'learn'
        ? 'Learn by playing'
        : page === 'privacy'
          ? 'Privacy'
          : page === 'puzzles'
            ? 'Checkmate puzzles'
            : page === 'build'
              ? 'Change ruleset'
              : page === 'rules'
                ? `${rulesName ?? 'Rules'} rules`
                : page === 'room'
                  ? 'Online room'
                  : page === 'play'
                    ? (rulesName ?? 'Game')
                    : page === 'online'
                      ? 'Play online'
                      : page === 'notfound'
                        ? 'Page not found'
                        : undefined;
  return part ? `${part} · Chess Nines` : SITE_TITLE;
};

/**
 * The page for a path nothing answers (I47, S110). The host still answers 200 with the app (the
 * single-page fallback), so the page tells crawlers itself: React puts the robots tag in the head
 * while it is shown and takes it out when the reader leaves.
 */
function NotFound({ linkTo }: { linkTo: (to: string) => (e: React.MouseEvent) => void }) {
  return (
    <section className="not-found">
      <meta name="robots" content="noindex" />
      <h2>Page not found</h2>
      <p>There is nothing at this address. It may have moved, or the link may have a typo.</p>
      <p>
        <a href="/" onClick={linkTo('/')}>
          Play Chess Nines
        </a>
        {' · '}
        <a href={HOW_PATH} onClick={linkTo(HOW_PATH)}>
          How to play
        </a>
      </p>
    </section>
  );
}

export function App({
  path,
  hash,
  store = browserStore(),
  updates = appUpdates,
}: {
  path?: string;
  /** The service worker's updates (decision 0025); tests pass their own. */
  updates?: AppUpdates;
  /** The URL hash (a share link carries its ruleset there). */
  hash?: string;
  store?: Store | null;
}) {
  // A share link opens the builder with its ruleset; it is read once, on load.
  const [shared, setShared] = useState(() =>
    parseShareLink(hash ?? (typeof window === 'undefined' ? '' : window.location.hash)),
  );
  const [here, setHere] = useState(
    path ?? (typeof window === 'undefined' ? '/' : window.location.pathname),
  );
  // How the home page's button asked to play; a game's address alone says nothing of it.
  const [start, setStart] = useState<Mode | undefined>(undefined);
  // Who the game on screen is against, as the game tells it.
  const [opponent, setOpponent] = useState<string | null>(null);
  // Where "Cancel" on the online setup goes back to.
  const [onlineFrom, setOnlineFrom] = useState('/');
  // A game record opened for replay (S46): the game it replays to, played on from there. `n` tells
  // one opened record from the next.
  const [opened, setOpened] = useState<(Opened & { ok: true; n: number }) | null>(null);
  const [pieces, setPieces] = useState<PieceStyle>(() => loadPieceStyle(store));
  const pieceStyle = useMemo(
    () => ({
      style: pieces,
      setStyle: (style: PieceStyle) => {
        setPieces(style);
        savePieceStyle(store, style);
      },
    }),
    [pieces, store],
  );
  // The player's own rulesets live in this browser only (privacy page).
  const [customs, setCustoms] = useState<CustomRuleset[]>(() => loadCustoms(store));
  const [editing, setEditing] = useState<string | undefined>(undefined);
  // The home page's player count: the last game's, so "Change ruleset" (or a reload, from the game
  // kept in this browser) comes back to it.
  const [players, setPlayers] = useState<2 | 3>(() => {
    const id = savedRulesetId(store);
    if (!id) return 2;
    return findRuleset(id)?.players ?? customs.find((c) => c.id === id)?.players ?? 2;
  });
  // A hot-seat or computer game is in progress (D90: no update offered until it ends).
  const [gameBusy, setGameBusy] = useState(false);
  // The preset a new custom ruleset starts from: the default for the player count it was made for.
  const [buildBase, setBuildBase] = useState(DEFAULT_RULESET_ID);
  const keepCustom = (c: CustomRuleset) => {
    const next = customs.some((o) => o.id === c.id)
      ? customs.map((o) => (o.id === c.id ? c : o))
      : [...customs, c];
    setCustoms(next);
    saveCustoms(store, next);
  };
  const dropCustom = (id: string) => {
    const next = customs.filter((c) => c.id !== id);
    setCustoms(next);
    saveCustoms(store, next);
    if (store) clearGuest(store, id);
  };
  useEffect(() => {
    const onPop = () => {
      // Back and Forward show each address as it stands, never a record opened in between.
      setOpened(null);
      setStart(undefined);
      setHere(window.location.pathname);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = (to: string) => {
    window.history.pushState(null, '', to);
    setHere(to);
  };
  // Every change of screen starts at its top: a game picked low on the home page opens at the
  // board, not at the bottom of the game page (owner, 3 Nov 2026).
  const screen = [here, opened?.n ?? ''].join('|');
  useEffect(() => {
    if (typeof window !== 'undefined') window.scrollTo?.(0, 0);
  }, [screen]);
  const play = (r: RulesetInfo, how?: Mode) => {
    setPlayers(r.players);
    setOpened(null);
    setStart(how);
    navigate(playPath(r.id));
  };
  const playOnline = (r: RulesetInfo) => {
    setPlayers(r.players);
    setOnlineFrom(here);
    navigate(onlinePath(r.id));
  };
  const home = () => {
    setOpened(null);
    navigate('/');
  };
  // In-page navigation keeps the app from fetching anything after load.
  const go = (to: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(to);
  };
  /** A bundled ruleset or one of the player's own. */
  const rulesetOf = (id: string | undefined): RulesetInfo | undefined => {
    if (id === undefined) return undefined;
    const own = customs.find((c) => c.id === id);
    return findRuleset(id) ?? (own && customInfo(own));
  };
  // The address says which game is on screen, so Back leaves it and Reload stays on it. A record
  // brings the ruleset it was played on, which may be one this browser does not keep.
  const playId = playIdOf(here);
  const picked = useMemo(
    () => (opened && opened.info.id === playId ? opened.info : rulesetOf(playId)),
    [opened, playId, customs],
  );
  const addressed = pageOf(here);
  const page =
    (addressed === 'play' && !picked?.playable) || (addressed === 'online' && !picked?.online)
      ? 'notfound'
      : addressed;
  const rulesName =
    page === 'rules'
      ? rulesetOf(rulesIdOf(here))?.name
      : page === 'play'
        ? picked?.name
        : undefined;
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = titleOf(page, rulesName);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonicalOf(here));
  }, [page, rulesName, here]);
  const subtitle =
    page === 'how'
      ? 'How to play'
      : page === 'learn'
        ? 'Learn by playing'
        : page === 'rules'
          ? 'Rules'
          : page === 'notfound'
            ? 'Page not found'
            : page === 'build'
              ? 'Change ruleset'
              : page === 'puzzles'
                ? 'Checkmate puzzles'
                : page === 'room' || page === 'online'
                  ? 'Online'
                  : page === 'play'
                    ? (opponent ?? `${picked!.players} players`)
                    : 'Play in your browser · no account needed';
  return (
    <PieceStyleContext value={pieceStyle}>
      <main className="page">
        {/* Row 6 (S95): first in the tab order wherever a board may be played; hidden (CSS) when none is drawn. */}
        {(page === 'game' ||
          page === 'play' ||
          page === 'room' ||
          page === 'learn' ||
          page === 'puzzles') && (
          <a
            className="skip-link"
            href={`#${BOARD_ID}`}
            onClick={(e) => {
              // Focus the board without putting #board in the address (a share link lives there).
              e.preventDefault();
              document.getElementById(BOARD_ID)?.focus();
            }}
          >
            Skip to the board
          </a>
        )}
        <header className="masthead">
          <a
            href="/"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              home();
            }}
            aria-label="Chess Nines™ home"
          >
            <img className="brand-mark" src={EMBLEM_URL} alt="" width="64" height="64" />
            <h1>
              Chess Nines<span className="tm">™</span>
            </h1>
          </a>
          <p>{subtitle}</p>
        </header>
        {/* A room page counts as a game in progress: its game is never reloaded under it. */}
        <UpdateNotice updates={updates} busy={page === 'room' || (page === 'play' && gameBusy)} />
        <Suspense
          fallback={
            <p className="facts" role="status">
              Loading…
            </p>
          }
        >
          {page === 'notfound' ? (
            <NotFound linkTo={go} />
          ) : page === 'privacy' ? (
            <Privacy />
          ) : page === 'learn' ? (
            <Learn
              store={store}
              linkTo={go}
              onPlay={() => play(findRuleset(DEFAULT_RULESET_ID)!)}
            />
          ) : page === 'puzzles' ? (
            <Puzzles store={store} linkTo={go} />
          ) : page === 'how' ? (
            <HowToPlay
              linkTo={go}
              onHome={home}
              onBuild={() => {
                setEditing(undefined);
                setShared(undefined);
                setBuildBase(DEFAULT_RULESET_ID);
                navigate(BUILD_PATH);
              }}
            />
          ) : page === 'build' ? (
            <Builder
              key={editing ?? (shared ? 'shared' : `new-${buildBase}`)}
              base={buildBase}
              {...(editing && { saved: customs.find((c) => c.id === editing) })}
              {...(!editing && shared && { draft: shared })}
              taken={customs.map((c) => c.id)}
              onSave={keepCustom}
              onPlay={(c) => play(customInfo(c))}
            />
          ) : page === 'rules' ? (
            <RulesPage
              id={rulesIdOf(here)!}
              customs={customs.map(customInfo)}
              linkTo={go}
              onPlay={(r) => play(r)}
            />
          ) : page === 'room' ? (
            <OnlineRoom
              key={roomCodeOf(here)}
              code={roomCodeOf(here)!}
              store={store}
              onLeave={() => navigate('/')}
              linkTo={go}
            />
          ) : page === 'online' ? (
            <CreateRoom
              key={picked!.id}
              ruleset={picked!}
              store={store}
              linkTo={go}
              onCancel={() => navigate(onlineFrom)}
              onCreated={(code) => navigate(roomPath(code))}
            />
          ) : page === 'play' ? (
            <Game
              key={opened ? `record-${opened.n}` : `${picked!.id}@${picked!.version}`}
              ruleset={picked!}
              store={store}
              start={opened ? undefined : start}
              {...(opened && { initial: fromGame(opened.game, opened.timed) })}
              onOpponent={setOpponent}
              onChangeRuleset={home}
              onPlayOnline={() => playOnline(picked!)}
              onBusy={setGameBusy}
              onJoinRoom={(code) => navigate(roomPath(code))}
              onOpenRecord={(r) => {
                play(r.info);
                setOpened({ ...r, n: (opened?.n ?? 0) + 1 });
              }}
            />
          ) : (
            <RulePicker
              players={players}
              onPlayers={setPlayers}
              onPick={play}
              onPlayOnline={playOnline}
              unfinished={unfinishedGames(store, [...listRulesets(), ...customs.map(customInfo)])}
              onJoinRoom={(code) => navigate(roomPath(code))}
              linkTo={go}
              learnHref={LEARN_PATH}
              customs={customs.map(customInfo)}
              onBuild={(n) => {
                setEditing(undefined);
                setShared(undefined);
                setBuildBase(n === 3 ? DEFAULT_3P_RULESET_ID : DEFAULT_RULESET_ID);
                navigate(BUILD_PATH);
              }}
              onEdit={(id) => {
                setEditing(id);
                navigate(BUILD_PATH);
              }}
              onDelete={dropCustom}
            />
          )}
        </Suspense>
        <footer className="site-footer">
          {page !== 'game' && page !== 'play' ? (
            <a href="/" onClick={go('/')}>
              Back to the game
            </a>
          ) : (
            <a href={PRIVACY_PATH} onClick={go(PRIVACY_PATH)}>
              Privacy
            </a>
          )}
          {' · '}
          <a href={HOW_PATH} onClick={go(HOW_PATH)}>
            How to play
          </a>
          {' · '}
          <a href={DISCUSSIONS_URL} target="_blank" rel="noopener noreferrer">
            Suggest a variant
          </a>
          {' · '}
          <a href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">
            Feedback
          </a>
          {' · '}
          <a href={STORY_SITE_URL} target="_blank" rel="noopener noreferrer">
            Chessnines.com
          </a>
          {' · '}
          <a href={LICENSES_PATH} target="_blank" rel="noopener noreferrer">
            Licenses
          </a>
          <span className="legal">
            © {COPYRIGHT_YEAR} Chess Nines™ is a trademark of {RIGHTS_HOLDER}.
          </span>
        </footer>
      </main>
    </PieceStyleContext>
  );
}
