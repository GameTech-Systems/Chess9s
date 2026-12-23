import { useState } from 'react';
import { opponentLine } from './game/opponent';
import type { Mode, Unfinished } from './game/guest';
import {
  DEFAULT_RULESET_ID,
  HOME_PRESETS,
  listRulesets,
  statusLabel,
  statusMeaning,
  type RulesetInfo,
} from './game/rules';
import { LEARN_OFFER, PUZZLES_PATH, rulesPath } from './links';
import { JoinByCode } from './JoinByCode';
import { Board } from './board/Board';
import { boardData, pieceLetters } from './board/data';
import { CoastPieces } from './CoastPieces';

/**
 * A line for players on each home preset, in place of the ruleset's technical description (which
 * the rules page still shows in full). Display only: the rules are in rules/rulesets/.
 */
export const PRESET_SUMMARIES: Record<string, string> = {
  'standard-2p':
    'The full Chess Nines rules. The Dragon Tail is neutral, and both sides have 2 additional pieces: a Dragon Head and a Sun or Moon Pawn.',
  'easy-2p':
    'The closest to regular chess, for learning the board: the King may castle, the Queen may cross the void, and pawns have no safe zones.',
  'draft-2p':
    'The Standard rules, but the King moves up to 2 squares, which makes checkmate harder to force.',
  'heavy-h3-3p':
    'Light vs. Dark, where a Dragon, who plays the five Coast pieces, is against them both.',
  'standard-3p':
    'The first 3-player rules: the full Dragon rules, with a King that moves one square.',
  'easy-3p': 'A shorter Dragon game for learning: the first checkmate wins.',
  'draft-3p': 'The Standard Dragon rules, but Kings move up to 2 squares.',
};

/** The two ways to play, as the home page offers them, each board drawn from its own seat. */
const MODES: { players: 2 | 3; title: string; note: string; seat: string }[] = [
  {
    players: 2,
    title: '2 players',
    note: 'Head to head: light against dark. The board as the light side sees it.',
    seat: 'light',
  },
  {
    players: 3,
    title: '3 players',
    note: 'Light, dark and the Dragon. The board as the Dragon sees it, from the Coast.',
    seat: 'dragon',
  },
];

/**
 * Beside the 3-player choice, before a game starts (S105): who sits where, the turn order and how
 * each side wins, from RULES.md "How 3-player games end" for Standard. Drawn with the board
 * component from the light seat: dark far, light near, the Dragon on the Coast.
 */
export const THREE_PLAYER_WINS: { side: string; line: string }[] = [
  {
    side: 'Light and dark',
    line: 'Checkmate the other King and you win at once. If the Dragon captures your King, you turn to stone and your turns are skipped.',
  },
  {
    side: 'The Dragon',
    line: 'Capture a King and that side turns to stone. Take the last King and the Dragon wins.',
  },
  {
    side: 'The last King',
    line: 'Alone against the Dragon, win by capturing both Dragon Heads, the Sun and the Moon, and checkmating the Tail. In Easy Start, either one is enough.',
  },
];

function ThreePlayerExplainer() {
  return (
    <section className="explainer-3p" aria-labelledby="explainer-3p-title" data-explainer="3p">
      <h3 id="explainer-3p-title">How a 3-player game works</h3>
      <div className="explainer-3p-body">
        <span className="explainer-board" aria-hidden="true">
          <Board board={boardData} pieceLetters={pieceLetters} seat="light" players={3} />
        </span>
        <div>
          <ul className="explainer-seats">
            <li>
              <strong>Dark</strong> sits at the far side.
            </li>
            <li>
              <strong>Light</strong> sits at the near side.
            </li>
            <li>
              <strong>The Dragon</strong> sits on the Coast side.
            </li>
          </ul>
          <p className="facts">
            Turn order: <strong>dark, light, Dragon</strong>, then round again.
          </p>
          <ul className="explainer-wins">
            {THREE_PLAYER_WINS.map((w) => (
              <li key={w.side}>
                <strong>{w.side}:</strong> {w.line}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/**
 * The home page: join a room, choose 2 or 3 players, then one of that count's three presets
 * (Standard, Easy Start, Good Practice) or a custom ruleset. Bundled rulesets marked `listed` in
 * their data follow under "More variants to try"; the others are hidden.
 */
export function RulePicker({
  players: initialPlayers = 2,
  onPlayers,
  onPick,
  onPlayOnline,
  onJoinRoom,
  linkTo,
  learnHref,
  unfinished = [],
  customs = [],
  onBuild,
  onEdit,
  onDelete,
}: {
  /** The player count shown first. */
  players?: 2 | 3;
  /** The player count was changed. */
  onPlayers?: (players: 2 | 3) => void;
  /** Play a ruleset; `how` when the button said who against. */
  onPick: (ruleset: RulesetInfo, how?: Mode) => void;
  /** The games in progress kept in this browser, the last opened first. */
  unfinished?: Unfinished<RulesetInfo>[];
  /** Make an online room for a ruleset (S53). */
  onPlayOnline?: (ruleset: RulesetInfo) => void;
  /** Go to the room with this code. */
  onJoinRoom?: (code: string) => void;
  /** In-app navigation for the rules links. */
  linkTo?: (to: string) => (e: React.MouseEvent) => void;
  /** Where the guided first game is (S106); no offer without it. */
  learnHref?: string;
  /** The player's own rulesets, kept in this browser. */
  customs?: RulesetInfo[];
  /** Open the builder with a new draft for this player count. */
  onBuild?: (players: 2 | 3) => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
}) {
  const [players, setPlayers] = useState<2 | 3>(initialPlayers);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [showOwn, setShowOwn] = useState(false);
  const [withFriend, setWithFriend] = useState(false);
  const standard = listRulesets().find((r) => r.id === DEFAULT_RULESET_ID)!;
  const choose = (n: 2 | 3) => {
    setPlayers(n);
    onPlayers?.(n);
  };
  const all = listRulesets().filter((r) => r.players === players);
  const presetIds = HOME_PRESETS[players];
  const presets = presetIds
    .map((id) => all.find((r) => r.id === id))
    .filter((r): r is RulesetInfo => r !== undefined);
  const variants = all.filter((r) => r.listed && !presetIds.includes(r.id));
  // On the 3-player tab the count is already said (D85).
  const shownName = (r: RulesetInfo) =>
    players === 3 ? r.name.replace(/ \(3-player\)$/, '') : r.name;
  const own = customs.filter((r) => r.players === players);

  const card = (r: RulesetInfo, summary?: string) => (
    <li
      key={r.id}
      className="ruleset"
      data-playable={r.playable ? '' : undefined}
      data-custom={r.custom ? '' : undefined}
    >
      <div className="ruleset-head">
        <strong>{shownName(r)}</strong>
        {r.id === 'standard-2p' && (
          <span className="start-here" data-start-here="">
            Start here
          </span>
        )}
        {r.defaultFor && (
          <span className="default-tag">
            {r.defaultFor === 3 ? 'Default for 3 players' : 'Default'}
          </span>
        )}
        <span className="badge" data-status={r.status}>
          {statusLabel(r.status, r.custom)}
        </span>
      </div>
      {summary ? (
        <p className="facts">{summary}</p>
      ) : (
        r.description && <p className="facts small">{r.description}</p>
      )}
      <p className="facts small status-meaning" data-status-meaning="">
        {statusMeaning(r.status, r.custom)}
      </p>
      <div className="ruleset-actions">
        {r.playable ? (
          <button type="button" className="again play" onClick={() => onPick(r)}>
            Play
          </button>
        ) : (
          <p className="facts small">Not playable yet</p>
        )}
        {r.online && onPlayOnline && (
          <button type="button" className="again" onClick={() => onPlayOnline(r)}>
            Play online
          </button>
        )}
        <a href={rulesPath(r.id)} onClick={linkTo?.(rulesPath(r.id))}>
          Rules
        </a>
        {r.custom && (
          <>
            <button type="button" className="again" onClick={() => onEdit?.(r.id)}>
              Edit
            </button>
            {deleting === r.id ? (
              <>
                <button
                  type="button"
                  className="again"
                  onClick={() => {
                    setDeleting(null);
                    onDelete?.(r.id);
                  }}
                >
                  Delete {r.name}?
                </button>
                <button type="button" className="again" onClick={() => setDeleting(null)}>
                  Keep
                </button>
              </>
            ) : (
              <button type="button" className="again" onClick={() => setDeleting(r.id)}>
                Delete
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );

  return (
    <section className="picker home" aria-labelledby="picker-title">
      {unfinished.length > 0 && (
        <section className="continue" aria-labelledby="continue-title">
          <h2 id="continue-title">Continue your game</h2>
          <ul>
            {unfinished.map((u) => (
              <li key={u.ruleset.id}>
                <span>
                  <strong>{u.ruleset.name}</strong>
                  <br />
                  {opponentLine({
                    players: u.ruleset.players,
                    mode: u.mode,
                    bots: u.bots.map((seat) => ({ seat })),
                  })}{' '}
                  · {u.moves} {u.moves === 1 ? 'move' : 'moves'}
                </span>
                <button
                  type="button"
                  className="again"
                  aria-label={`Continue ${u.ruleset.name}`}
                  onClick={() => onPick(u.ruleset)}
                >
                  Continue
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <CoastPieces>
        <div className="start" role="group" aria-label="Start playing">
          <button type="button" className="primary" onClick={() => onPick(standard, 'computer')}>
            Play the computer
          </button>
          <button
            type="button"
            aria-expanded={withFriend}
            aria-controls="friend"
            onClick={() => setWithFriend((v) => !v)}
          >
            Play a friend
          </button>
          {learnHref && (
            <a href={learnHref} onClick={linkTo?.(learnHref)} data-learn-offer="">
              {LEARN_OFFER}
            </a>
          )}
        </div>
        <div
          id="friend"
          className="start friend"
          role="group"
          aria-label="Play a friend"
          hidden={!withFriend}
        >
          <button type="button" onClick={() => onPick(standard, 'hot-seat')}>
            On this screen
          </button>
          {onPlayOnline && (
            <button type="button" onClick={() => onPlayOnline(standard)}>
              Online, with a link
            </button>
          )}
        </div>
      </CoastPieces>

      {onJoinRoom && <JoinByCode onJoin={onJoinRoom} />}

      {learnHref && (
        <p className="puzzle-offer">
          Know the basics?{' '}
          <a href={PUZZLES_PATH} onClick={linkTo?.(PUZZLES_PATH)}>
            Try the checkmate puzzles
          </a>
        </p>
      )}

      <h2 id="picker-title">Choose a game</h2>
      <div className="modes" role="group" aria-label="Players">
        {MODES.map((m) => (
          <button
            key={m.players}
            type="button"
            className="mode"
            aria-pressed={players === m.players}
            data-players={m.players}
            onClick={() => choose(m.players)}
          >
            <span className="mode-board" aria-hidden="true">
              <Board
                board={boardData}
                pieceLetters={pieceLetters}
                seat={m.seat}
                players={m.players}
              />
            </span>
            <span className="mode-title">{m.title}</span>
            <span className="mode-note">{m.note}</span>
          </button>
        ))}
      </div>

      {players === 3 && <ThreePlayerExplainer />}

      <div className="presets" data-players={players}>
        <h3 id="presets-title">Choose a ruleset · {players} players</h3>
        <ul aria-labelledby="presets-title">
          {presets.map((r) => card(r, PRESET_SUMMARIES[r.id]))}
        </ul>

        <div className="build-row">
          <button
            type="button"
            className="again build"
            onClick={() => {
              setShowOwn(true);
              onBuild?.(players);
            }}
          >
            Build a custom ruleset
          </button>
          <p className="facts small">
            Start from {players === 3 ? 'the 3-player default' : 'Standard'} and change any
            piece&rsquo;s settings. Kept in this browser.
          </p>
        </div>

        {(showOwn || own.length > 0) && (
          <>
            <h3 id="custom-title">Your {players}-player rulesets</h3>
            {own.length > 0 ? (
              <ul aria-labelledby="custom-title">{own.map((r) => card(r))}</ul>
            ) : (
              <p className="facts">None yet. Start from a preset and change what you like.</p>
            )}
          </>
        )}

        {variants.length > 0 && (
          <details className="testing">
            <summary>More variants to try ({variants.length})</summary>
            <ul>{variants.map((r) => card(r, PRESET_SUMMARIES[r.id] ?? r.description))}</ul>
          </details>
        )}
      </div>
    </section>
  );
}
