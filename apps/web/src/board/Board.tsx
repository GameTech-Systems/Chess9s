import { useId, useRef, useState, type KeyboardEvent } from 'react';
import type { Board as BoardData, Position, Square } from '@chess9s/engine';
import { EMBLEM_URL } from '../brand';
import {
  FILES,
  SIZE,
  edgeLabels,
  markInk,
  pawnColor,
  squareFill,
  tetrahedron,
  toScreen,
  viewRotation,
  type Highlights,
} from './view';
import { usePieceStyle } from '../pieceStyle';
import { hasPicture, PiecePicture } from './pieceArt';
import { ARROW_KEYS, arrowTarget, rovingSquare, type ArrowKey } from './nav';

// Setup key for pieces that belong to no side (engine's NEUTRAL; importing it would pull Ajv into the bundle).
const NEUTRAL = 'neutral';

/** The piece whose token carries its starting file's color (display only). */
const PAWN = 'pawn';

const CELL = 100;
/** The line between Coast squares: the Coast blue, darker, 3 units thick (display only). */
const COAST_LINE = '#0b5fb8';
const COAST_LINE_WIDTH = 3;
const MARGIN = 64;
/** The phoenix emblem's size on i5. */
const EMBLEM = 92;
/**
 * The emblem is drawn wings up; this turns it so it opens away from the Center in the standard
 * diagram (i5 is at the right-hand end of rank 5). The same in 2- and 3-player games.
 */
const TING_YANG_TURN = 90;
const BOARD = CELL * SIZE;
const TOTAL = BOARD + MARGIN * 2;

/** Token colors per side: a disc with the piece's picture, or its letter. */
const TOKENS: Record<string, { fill: string; stroke: string; ink: string }> = {
  light: { fill: '#f5efe0', stroke: '#1d1b18', ink: '#1d1b18' },
  dark: { fill: '#23232b', stroke: '#e9e1c9', ink: '#f2ecd8' },
  dragon: { fill: '#d6b25e', stroke: '#2a2112', ink: '#2a2112' },
  [NEUTRAL]: { fill: '#8c939e', stroke: '#14161c', ink: '#14161c' },
};

/** A piece turned to stone (3-player games): a rough grey stone, whoever's it was. */
const STONE = { fill: '#76736c', stroke: '#25241f', ink: '#25241f' };
/** An irregular octagon around the token's center, so a stone does not read as a disc. */
const STONE_SHAPE = '-36,-12 -22,-31 6,-36 29,-22 36,6 20,30 -8,36 -31,22';

export interface BoardProps {
  board: BoardData;
  /** Piece id to the letter on its token. */
  pieceLetters: Record<string, string>;
  /** Whose seat the board is drawn from; a seat without a view is drawn upright. */
  seat?: string;
  players?: 2 | 3;
  /** The pieces to draw; without it, the board's start position for `players`. */
  position?: Position;
  /** Marks drawn under the pieces: selection, move targets, last move, check. */
  highlights?: Highlights;
  /** Makes the board playable: called with the square clicked (or chosen by keyboard). */
  onSquareClick?: (at: string) => void;
  /** The board played on: the skip link's target (row 6, S95), focusable by script only. */
  target?: boolean;
}

/** The id of the board played on, which the page's skip link moves focus to. */
export const BOARD_ID = 'board';

const unique = <T,>(xs: T[]): T[] => [...new Set(xs)];

/** Read once with the board by a screen reader (S108). */
const KEYS_HELP =
  'Use the arrow keys to move between squares, and Enter or Space to pick up a piece or put it down.';

/** What a square offers a player: a place to move to, a capture, or a piece that can move. */
const offer = (target: { capture: boolean } | undefined, canMove: boolean): string =>
  target ? (target.capture ? 'capture here' : 'move here') : canMove ? 'can move' : '';

const EMPTY: Highlights = { targets: [], check: [], movable: [] };

export function Board({
  board,
  pieceLetters,
  seat = 'light',
  players = 2,
  position,
  highlights = EMPTY,
  onSquareClick,
  target = false,
}: BoardProps) {
  const uid = useId();
  const { style } = usePieceStyle();
  const svg = useRef<SVGSVGElement>(null);
  // The square keyboard focus last stood on: the board is one tab stop, which rests there (S108).
  const [focused, setFocused] = useState<string | null>(null);
  const rotate = viewRotation(board.sides.find((s) => s.id === seat));
  const typeLabel = new Map(board.squareTypes.map((t) => [t.id, t.label]));
  const labels = edgeLabels(rotate);
  // The data lists only the special squares; every other square is plain checkered.
  const listed = new Map(board.squares.map((sq) => [sq.at, sq]));
  const squares: Square[] = [...FILES].flatMap((f) =>
    Array.from({ length: SIZE }, (_, i) => `${f}${i + 1}`).map(
      (at) => listed.get(at) ?? { at, types: [] },
    ),
  );
  const setup = board.setups.find((s) => s.players === players);
  type Placed = { at: string; id: string; side: string; home?: string | undefined; stone?: true };
  const placed: Placed[] = position
    ? Object.entries(position).map(([at, p]) => ({
        at,
        id: p.piece,
        side: p.side,
        home: p.home,
        ...(p.stone === true && { stone: true as const }),
      }))
    : Object.entries(setup?.pieces ?? {}).flatMap(([side, byAt]) =>
        Object.entries(byAt).map(([at, id]) => ({ at, id, side, home: at })),
      );
  // Pawns carry their starting file's color as a ring, so each player can find its safe zone.
  const ringOf = (p: Placed) =>
    p.id === PAWN && !p.stone ? pawnColor(board, p.side, p.home) : undefined;
  const nameOf = (p: Placed) => {
    const ring = ringOf(p);
    const name = p.id.replace(/-/g, ' ');
    return ring ? `${ring.name.toLowerCase()} ${name}` : name;
  };
  const bySquare = new Map(placed.map((p) => [p.at, p]));
  const sheltered = new Set(highlights.sheltered);
  const safe = new Set(highlights.safe);
  const targetAt = new Map(highlights.targets.map((t) => [t.at, t]));
  const movable = new Set(highlights.movable);
  const stop = rovingSquare(
    { selected: highlights.selected, movable: highlights.movable },
    focused,
    rotate,
  );
  /** Arrow keys move focus to the neighbor as drawn from this seat. */
  const arrow = (e: KeyboardEvent, at: string) => {
    if (!ARROW_KEYS.includes(e.key)) return;
    e.preventDefault();
    const next = arrowTarget(at, e.key as ArrowKey, rotate);
    if (next) svg.current?.querySelector<SVGElement>(`[data-hit="${next}"]`)?.focus();
  };
  const centerOf = (at: string) => {
    const { col, row } = toScreen(at, rotate);
    return { col, row, x: MARGIN + col * CELL + CELL / 2, y: MARGIN + row * CELL + CELL / 2 };
  };

  // The center of each edge shared by two neighboring Coast squares (whatever the seat view), and
  // whether the Coast runs across a row (bar lies along the row) or down a column.
  const coastCells = squares
    .filter((sq) => sq.types.includes('coast'))
    .map((sq) => centerOf(sq.at));
  const coastEdges = coastCells.flatMap((p, i) =>
    coastCells.slice(i + 1).flatMap((q) => {
      const sameCol = p.col === q.col && Math.abs(p.row - q.row) === 1;
      const sameRow = p.row === q.row && Math.abs(p.col - q.col) === 1;
      if (!sameCol && !sameRow) return [];
      return [
        {
          x: (p.x + q.x) / 2,
          y: (p.y + q.y) / 2,
          along: sameCol ? ('row' as const) : ('col' as const),
        },
      ];
    }),
  );

  const tetra = tetrahedron(CELL);
  const pts = (...ps: { x: number; y: number }[]) => ps.map((p) => `${p.x},${p.y}`).join(' ');
  const [a, b, c] = tetra.base;

  return (
    <svg
      ref={svg}
      className="board"
      viewBox={`0 0 ${TOTAL} ${TOTAL}`}
      role={onSquareClick ? 'group' : 'img'}
      aria-label={`Chess Nines board, ${seat} seat`}
      {...(onSquareClick && { 'aria-describedby': `${uid}-help` })}
      {...(target && { id: BOARD_ID, tabIndex: -1 })}
    >
      {onSquareClick && <desc id={`${uid}-help`}>{KEYS_HELP}</desc>}
      <defs>
        <linearGradient id={`${uid}-frame`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b2f3a" />
          <stop offset="1" stopColor="#14161c" />
        </linearGradient>
        <linearGradient id={`${uid}-gloss`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.16" />
        </linearGradient>
        <filter id={`${uid}-shadow`} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000" floodOpacity="0.55" />
        </filter>
        <clipPath id={`${uid}-clip`}>
          <rect x={MARGIN} y={MARGIN} width={BOARD} height={BOARD} rx="6" />
        </clipPath>
      </defs>

      <rect width={TOTAL} height={TOTAL} rx="28" fill={`url(#${uid}-frame)`} />
      <rect
        x="6"
        y="6"
        width={TOTAL - 12}
        height={TOTAL - 12}
        rx="23"
        fill="none"
        stroke="#c8a45d"
        strokeOpacity="0.55"
        strokeWidth="2"
      />
      <rect
        x={MARGIN - 7}
        y={MARGIN - 7}
        width={BOARD + 14}
        height={BOARD + 14}
        rx="10"
        fill="none"
        stroke="#c8a45d"
        strokeOpacity="0.8"
        strokeWidth="2"
      />

      <g clipPath={`url(#${uid}-clip)`} shapeRendering="crispEdges">
        {squares.map((sq) => (
          <SquareCell key={sq.at} sq={sq} typeLabel={typeLabel} {...centerOf(sq.at)} />
        ))}
      </g>
      {/* Lines between the Coast squares (owner, 29 Nov 2026): the squares share one color, so
          each shared edge gets an identical bar, centered on the edge and the full width of the
          file, so it lines up with the b file beside it. Drawn outside the crispEdges group so
          no bar is snapped thicker or off the square edges. */}
      <g fill={COAST_LINE} shapeRendering="geometricPrecision" pointerEvents="none">
        {coastEdges.map(({ x, y, along }) => (
          <rect
            key={`${x},${y}`}
            data-coast-line=""
            x={along === 'row' ? x - CELL / 2 : x - COAST_LINE_WIDTH / 2}
            y={along === 'row' ? y - COAST_LINE_WIDTH / 2 : y - CELL / 2}
            width={along === 'row' ? CELL : COAST_LINE_WIDTH}
            height={along === 'row' ? COAST_LINE_WIDTH : CELL}
          />
        ))}
      </g>
      {highlights.coastOpened && (
        <g data-coast-opened="" fill="#fff" pointerEvents="none">
          {coastCells.map((p) => (
            <rect
              key={`${p.x},${p.y}`}
              x={p.x - CELL / 2}
              y={p.y - CELL / 2}
              width={CELL}
              height={CELL}
              fillOpacity="0.45"
            />
          ))}
        </g>
      )}
      <rect
        x={MARGIN}
        y={MARGIN}
        width={BOARD}
        height={BOARD}
        rx="6"
        fill={`url(#${uid}-gloss)`}
        pointerEvents="none"
      />

      <g className="coords" fontSize="28" textAnchor="middle" fill="#c9b98c">
        {labels.bottom.map((t, i) => (
          <text key={`b${i}`} x={MARGIN + i * CELL + CELL / 2} y={MARGIN + BOARD + 42}>
            {t}
          </text>
        ))}
        {labels.left.map((t, i) => (
          <text key={`l${i}`} x={MARGIN - 32} y={MARGIN + i * CELL + CELL / 2 + 10}>
            {t}
          </text>
        ))}
      </g>

      {/* Center square: a tetrahedron symbol, no rule attached (D36). */}
      <g
        data-tetrahedron=""
        transform={`translate(${centerOf('e5').x} ${centerOf('e5').y}) rotate(${rotate})`}
        strokeLinejoin="round"
        pointerEvents="none"
      >
        <polygon points={pts(tetra.apex, a, b)} fill="#0d3a14" fillOpacity="0.55" />
        <polygon points={pts(tetra.apex, b, c)} fill="#0d3a14" fillOpacity="0.28" />
        <polygon points={pts(tetra.apex, c, a)} fill="#d8f5d0" fillOpacity="0.38" />
        <polygon
          points={pts(a, b, c)}
          fill="none"
          stroke="#e8f7e0"
          strokeOpacity="0.9"
          strokeWidth="2.5"
        />
        <path
          d={`M${tetra.apex.x} ${tetra.apex.y}L${a.x} ${a.y}M${tetra.apex.x} ${tetra.apex.y}L${b.x} ${b.y}M${tetra.apex.x} ${tetra.apex.y}L${c.x} ${c.y}`}
          stroke="#e8f7e0"
          strokeOpacity="0.8"
          strokeWidth="2"
          fill="none"
        />
      </g>

      {/* Ting Yang (i5): the phoenix emblem on its white square, turned so its wings open away
          from the Center. Seen from e5 it is upright and symmetric, so neither light nor dark
          faces its top (owner, 3 Nov 2026). The art is reserved (assets/brand). */}
      <g
        data-ting-yang=""
        data-ting-yang-turn={TING_YANG_TURN}
        transform={`translate(${centerOf('i5').x} ${centerOf('i5').y}) rotate(${rotate + TING_YANG_TURN})`}
        pointerEvents="none"
      >
        <image
          href={EMBLEM_URL}
          x={-EMBLEM / 2}
          y={-EMBLEM / 2}
          width={EMBLEM}
          height={EMBLEM}
          preserveAspectRatio="xMidYMid meet"
        />
      </g>

      <Marks
        highlights={highlights}
        centerOf={centerOf}
        fillOf={(at) => squareFill(listed.get(at) ?? { at, types: [] })}
      />

      {placed.map((p) => {
        const { at, id, side } = p;
        const { x, y } = centerOf(at);
        const tone = p.stone ? STONE : (TOKENS[side] ?? TOKENS[NEUTRAL]!);
        const letter = pieceLetters[id] ?? id.charAt(0).toUpperCase();
        const ring = ringOf(p);
        return (
          <g
            key={`${side}-${at}`}
            data-piece={id}
            data-at={at}
            data-side={side}
            {...(p.stone && { 'data-stone': '' })}
            transform={`translate(${x} ${y})`}
            pointerEvents="none"
          >
            <title>{`${at} · ${nameOf(p)}${p.stone ? ', stone' : ''}`}</title>
            {p.stone ? (
              <polygon
                points={STONE_SHAPE}
                fill={tone.fill}
                stroke={tone.stroke}
                strokeWidth="3"
                strokeLinejoin="round"
                filter={`url(#${uid}-shadow)`}
              />
            ) : (
              <circle
                r="37"
                fill={tone.fill}
                stroke={tone.stroke}
                strokeWidth="3"
                filter={`url(#${uid}-shadow)`}
              />
            )}
            {ring ? (
              <g>
                {/* A band in the pawn's color, edged in the token's outline so pale and dark
                    colors both read on either side's token. */}
                <circle
                  r="31"
                  fill="none"
                  data-pawn-ring={ring.name}
                  stroke={ring.color}
                  strokeWidth="7"
                />
                <circle
                  r="34.5"
                  fill="none"
                  stroke={tone.stroke}
                  strokeOpacity="0.7"
                  strokeWidth="1.2"
                />
                <circle
                  r="27.5"
                  fill="none"
                  stroke={tone.stroke}
                  strokeOpacity="0.7"
                  strokeWidth="1.2"
                />
              </g>
            ) : p.stone ? null : (
              <circle
                r="30"
                fill="none"
                stroke={tone.stroke}
                strokeOpacity="0.45"
                strokeWidth="1.5"
              />
            )}
            {style === 'pictures' && hasPicture(id) ? (
              <PiecePicture id={id} side={side} ink={tone.ink} ringed={!!ring} stone={!!p.stone} />
            ) : (
              <text
                textAnchor="middle"
                dominantBaseline="central"
                y="2"
                fontSize={letter.length > 1 ? 28 : 36}
                fontWeight="600"
                fill={tone.ink}
                {...(p.stone && { fillOpacity: 0.45 })}
                fontFamily="Georgia, 'Times New Roman', serif"
              >
                {letter}
              </text>
            )}
            {sheltered.has(at) && <Shield x={25} y={-27} size={13} />}
          </g>
        );
      })}

      {onSquareClick && (
        <g>
          {squares.map(({ at }) => {
            const { x, y } = centerOf(at);
            const piece = bySquare.get(at);
            const occupied = piece
              ? `${at}, ${nameOf(piece)}, ${piece.stone ? 'stone' : piece.side}`
              : at;
            const base = sheltered.has(at)
              ? `${occupied}, cannot be captured`
              : safe.has(at)
                ? `${occupied}, safe square`
                : occupied;
            const note =
              highlights.selected === at ? 'selected' : offer(targetAt.get(at), movable.has(at));
            const name = note ? `${base}, ${note}` : base;
            return (
              <rect
                key={at}
                data-hit={at}
                x={x - CELL / 2}
                y={y - CELL / 2}
                width={CELL}
                height={CELL}
                fill="transparent"
                role="button"
                aria-label={name}
                tabIndex={at === stop ? 0 : -1}
                style={{ cursor: targetAt.has(at) || movable.has(at) ? 'pointer' : 'default' }}
                onClick={() => onSquareClick(at)}
                onFocus={() => setFocused(at)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSquareClick(at);
                  } else arrow(e, at);
                }}
              />
            );
          })}
        </g>
      )}
    </svg>
  );
}

/** A small shield: a pawn that cannot be captured, or the square where one would be. */
function Shield({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <path
      data-shield=""
      transform={`translate(${x} ${y}) scale(${size / 10})`}
      d="M0-10l9 3v6c0 6-4 9-9 11-5-2-9-5-9-11v-6z"
      fill="#fff"
      stroke="#14161c"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
  );
}

/** Half the width of the vacated X, in squares; its tips (x1.41) pass the token's edge (R 38.5). */
const VACATED_ARM = 0.38;

const MARK = {
  last: '#e0b84c',
  selected: '#f4d675',
  target: '#fff8e1',
  capture: '#e0574b',
  check: '#e0574b',
  danger: '#e08a3c',
  exposed: '#b98cf5',
};

/** Selection, move targets, the last move and check, drawn between the squares and the pieces. */
function Marks({
  highlights,
  centerOf,
  fillOf,
}: {
  highlights: Highlights;
  centerOf: (at: string) => { x: number; y: number };
  /** The color of a square, for the mark drawn on it that takes the opposite. */
  fillOf: (at: string) => string;
}) {
  const box = (at: string) => {
    const { x, y } = centerOf(at);
    return { x: x - CELL / 2, y: y - CELL / 2, width: CELL, height: CELL };
  };
  return (
    <g pointerEvents="none">
      {highlights.safe?.map((at) => (
        <g key={`safe-${at}`} data-safe={at}>
          <rect
            {...box(at)}
            x={box(at).x + 4}
            y={box(at).y + 4}
            width={CELL - 8}
            height={CELL - 8}
            fill="none"
            stroke="#14161c"
            strokeWidth="8"
          />
          <rect
            {...box(at)}
            x={box(at).x + 4}
            y={box(at).y + 4}
            width={CELL - 8}
            height={CELL - 8}
            fill="none"
            stroke="#fff"
            strokeWidth="4"
          />
          <Shield x={centerOf(at).x + 31} y={centerOf(at).y - 30} size={13} />
        </g>
      ))}
      {highlights.lastMove?.map((at) => (
        <rect
          key={`last-${at}`}
          data-last-move={at}
          {...box(at)}
          fill={MARK.last}
          fillOpacity="0.32"
        />
      ))}
      {highlights.vacated?.map((at, i) => {
        const { x, y } = centerOf(at);
        // Long enough that the arms' ends show around a piece that has moved onto the square.
        const r = CELL * VACATED_ARM;
        // The newest move's X is a little stronger than the one before it.
        const opacity = i === 0 ? 0.42 : 0.26;
        return (
          <path
            key={`vacated-${at}`}
            data-vacated={at}
            d={`M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`}
            stroke={markInk(fillOf(at))}
            strokeWidth="6"
            strokeLinecap="round"
            strokeOpacity={opacity}
          />
        );
      })}
      {highlights.danger?.map((at) => {
        const { x, y } = centerOf(at);
        return (
          <circle
            key={`danger-${at}`}
            data-danger={at}
            cx={x}
            cy={y}
            r="46"
            fill="none"
            stroke={MARK.danger}
            strokeWidth="5"
            strokeDasharray="10 7"
          />
        );
      })}
      {highlights.exposed?.map((at) => (
        <rect
          key={`exposed-${at}`}
          data-exposed={at}
          {...box(at)}
          fill={MARK.exposed}
          fillOpacity="0.18"
          stroke={MARK.exposed}
          strokeWidth="5"
          strokeDasharray="14 8"
        />
      ))}
      {highlights.check.map((at) => {
        const { x, y } = centerOf(at);
        return (
          <circle
            key={`check-${at}`}
            data-check={at}
            cx={x}
            cy={y}
            r="48"
            fill={MARK.check}
            fillOpacity="0.55"
            stroke={MARK.check}
            strokeWidth="3"
          />
        );
      })}
      {highlights.selected && (
        <rect
          data-selected={highlights.selected}
          {...box(highlights.selected)}
          fill={MARK.selected}
          fillOpacity="0.3"
          stroke={MARK.selected}
          strokeWidth="5"
          strokeOpacity="0.95"
        />
      )}
      {highlights.targets.map(({ at, capture }) => {
        const { x, y } = centerOf(at);
        return capture ? (
          <circle
            key={`target-${at}`}
            data-target={at}
            data-capture=""
            cx={x}
            cy={y}
            r="44"
            fill="none"
            stroke={MARK.capture}
            strokeWidth="7"
            strokeOpacity="0.95"
          />
        ) : (
          <circle
            key={`target-${at}`}
            data-target={at}
            cx={x}
            cy={y}
            r="14"
            fill={MARK.target}
            stroke="#14161c"
            strokeWidth="6"
          />
        );
      })}
    </g>
  );
}

function SquareCell({
  sq,
  typeLabel,
  col,
  row,
  x,
  y,
}: {
  sq: Square;
  typeLabel: Map<string, string>;
  col: number;
  row: number;
  x: number;
  y: number;
}) {
  const name = unique(
    [sq.label, ...sq.types.map((t) => typeLabel.get(t))].filter((t): t is string => !!t),
  );
  const typeAttrs = Object.fromEntries(sq.types.map((t) => [`data-type-${t}`, '']));
  const left = x - CELL / 2;
  const top = y - CELL / 2;
  const has = (t: string) => sq.types.includes(t);
  return (
    <g data-square={sq.at} data-col={col} data-row={row} {...typeAttrs}>
      <title>{[sq.at, ...name].join(' · ')}</title>
      <rect x={left} y={top} width={CELL} height={CELL} fill={squareFill(sq)} />
      {has('safe-zone') && (
        <rect
          x={left + 7}
          y={top + 7}
          width={CELL - 14}
          height={CELL - 14}
          fill="none"
          stroke="#fff"
          strokeOpacity="0.4"
          strokeWidth="2"
        />
      )}
      {has('coast-gate') && (
        <rect
          x={left + 10}
          y={top + 10}
          width={CELL - 20}
          height={CELL - 20}
          fill="none"
          stroke="#fff"
          strokeOpacity="0.75"
          strokeWidth="3"
          strokeDasharray="10 8"
        />
      )}
      {has('tail-square') && (
        <path
          d={[
            [left + 6, top + 22, left + 6, top + 6, left + 22, top + 6],
            [left + CELL - 22, top + 6, left + CELL - 6, top + 6, left + CELL - 6, top + 22],
            [
              left + CELL - 6,
              top + CELL - 22,
              left + CELL - 6,
              top + CELL - 6,
              left + CELL - 22,
              top + CELL - 6,
            ],
            [left + 22, top + CELL - 6, left + 6, top + CELL - 6, left + 6, top + CELL - 22],
          ]
            .map(([x1, y1, x2, y2, x3, y3]) => `M${x1} ${y1}L${x2} ${y2}L${x3} ${y3}`)
            .join('')}
          fill="none"
          stroke="#fff"
          strokeOpacity="0.55"
          strokeWidth="3"
        />
      )}
    </g>
  );
}
