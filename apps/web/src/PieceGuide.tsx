import { useMemo } from 'react';
import { movesFrom, type Position } from '@chess9s/engine';
import { Board } from './board/Board';
import { boardData, pieceLetters } from './board/data';
import { createRulesFor, settingsVsStandard, type RulesetInfo } from './game/rules';

/** One line and a small board for each new piece or square, in the Quick Start Guide. */
export interface GuideItem {
  id: string;
  title: string;
  line: string;
  /** The piece shown, its square, and any others needed around it. */
  piece: string;
  at: string;
  around?: Record<string, string>;
}

/**
 * The lines hold for every ruleset: what a setting can change (how far, where) is left to the
 * dots, which are the engine's legal moves under the ruleset being played.
 */
const HEAD: GuideItem = {
  id: 'head',
  title: 'Dragon Head',
  line: 'Slides in a straight line in any direction, like a Queen, and may stand on E5.',
  piece: 'light-dragon-head',
  at: 'd3',
};
const STEPS = 'Steps in any direction.';
export const GUIDE_2P: GuideItem[] = [
  HEAD,
  {
    id: 'sun-moon',
    title: 'Sun and Moon',
    line: `${STEPS} Light has the Sun, dark has the Moon.`,
    piece: 'sun',
    at: 'd3',
  },
  {
    id: 'tail',
    title: 'Dragon Tail',
    line: 'Belongs to neither side, and either player may move it. Landing on E5 opens the Coast.',
    piece: 'dragon-tail',
    at: 'a5',
  },
  {
    id: 'void',
    title: 'The void and E5',
    line: 'The gray row stops some pieces, and E5 is a gate in it. This is a Queen beside them.',
    piece: 'queen',
    at: 'd4',
    around: { a5: 'dragon-tail' },
  },
];
export const GUIDE_3P: GuideItem[] = [
  HEAD,
  { id: 'sun-moon', title: 'Sun and Moon', line: STEPS, piece: 'sun', at: 'd3' },
  {
    id: 'tail',
    title: 'Dragon Tail',
    line: "The Dragon's King: it slides in any direction, but must not be checkmated.",
    piece: 'dragon-tail',
    at: 'd3',
  },
  { ...GUIDE_2P[3]!, around: {} },
];

const DRAGONS = ['light-dragon-head', 'dark-dragon-head', 'sun', 'moon', 'dragon-tail'];

type GuideRuleset = Pick<RulesetInfo, 'id' | 'name' | 'version' | 'overrides'> & {
  players: 2 | 3;
};

/** The item's piece on a board of its own, and where it could go there under this ruleset. */
export function guideBoard(item: GuideItem, ruleset: GuideRuleset) {
  const three = ruleset.players === 3;
  const sideOf = (piece: string) =>
    three && DRAGONS.includes(piece) ? 'dragon' : piece === 'dragon-tail' ? 'neutral' : 'light';
  const position: Position = Object.fromEntries(
    Object.entries({ ...item.around, [item.at]: item.piece }).map(([at, piece]) => [
      at,
      { side: sideOf(piece), piece, moved: true },
    ]),
  );
  const reach = movesFrom(createRulesFor(ruleset), position, item.at).map((m) => m.to);
  return { position, reach: [...new Set(reach)].sort() };
}

export function PieceGuide({ ruleset }: { ruleset: GuideRuleset }) {
  const { players } = ruleset;
  const items = useMemo(
    () =>
      (players === 3 ? GUIDE_3P : GUIDE_2P).map((item) => ({
        ...item,
        ...guideBoard(item, ruleset),
      })),
    [ruleset.id, ruleset.version],
  );
  const center = settingsVsStandard(ruleset, players).find((s) => s.id === 'center.occupants');
  return (
    <>
      <h3>The new pieces and squares</h3>
      <p className="meta">
        The dots are the squares the piece can reach under {ruleset.name}.
        {center && ` May stand on E5: ${center.valueLabel}.`}
      </p>
      <ul className="piece-guide">
        {items.map(({ id, title, line, at, position, reach }) => (
          <li key={id} data-guide={id}>
            <span className="guide-board" aria-hidden="true">
              <Board
                board={boardData}
                pieceLetters={pieceLetters}
                seat="light"
                players={players}
                position={position}
                highlights={{
                  selected: at,
                  targets: reach.map((to) => ({ at: to, capture: false })),
                  check: [],
                  movable: [],
                }}
              />
            </span>
            <span>
              <strong>{title}</strong>: {line}
              <span className="sr-only">
                {' '}
                From {at}: {reach.join(', ')}.
              </span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
