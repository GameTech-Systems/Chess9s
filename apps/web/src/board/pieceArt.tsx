// The pictures on the pieces. The six chess pieces are plain silhouettes drawn for this app on a
// 90 × 90 field around the token's center; the Coast pieces are the released brand art (../brand),
// cropped to the part that tells them apart: the orb, the head and wing, the tail. Display only.
import { COAST_PIECES } from '../brand';

const SILHOUETTES: Record<string, string> = {
  pawn: 'M0 -24a9 9 0 0 1 6 15.7c4 1.6 6 4 6 6.3H5c0 8 3 13 9 17v7h-28v-7c6-4 9-9 9-17h-7c0-2.300 2-4.700 6-6.300A9 9 0 0 1 0-24z',
  rook: 'M-16-23h8v6h4v-6h8v6h4v-6h8v13l-5 4v15l6 5v8h-34v-8l6-5V-6l-5-4z',
  bishop:
    'M0-27a4 4 0 0 1 3 6.600C10-15 13-9 13-3c0 5-2 8-6 11 1 3 4 5 9 7v7h-32v-7c5-2 8-4 9-7-4-3-6-6-6-11 0-6 3-12 10-17.400A4 4 0 0 1 0-27zM-2-13v5h-5v4h5v8h4v-8h5v-4H2v-5z',
  knight:
    'M-6-24l4 5C10-19 17-8 17 8v14h-31c0-9 4-14 12-19-6 1-9 3-13 7-4 1-8-2-8-6 4-7 6-13 10-18zM-5-10a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  queen:
    'M-22-17a3.500 3.500 0 1 1 4 1l7 12 1-17a3.500 3.500 0 1 1 4-.500l6 16 6-16a3.500 3.500 0 1 1 4 .500l1 17 7-12a3.500 3.500 0 1 1 4-1L16 8l2 7v7h-36v-7l2-7z',
  king: 'M-2.500-29h5v5h5v5h-5v6c3-4 8-6 12-5 8 2 10 11 4 19l-4 6 1 8v7h-31v-7l1-8-4-6c-6-8-4-17 4-19 4-1 9 1 12 5v-6h-5v-5h5z',
};

/** The part of each Coast picture (220 × 382) shown on a token, as an SVG viewBox. */
const CROPS: Record<string, string> = {
  sun: '55 82 110 110',
  moon: '55 82 110 110',
  'dragon-tail': '20 4 200 284',
  'light-dragon-head': '4 24 216 220',
  'dark-dragon-head': '4 24 216 220',
};
const PICTURE = { width: 220, height: 382 };

/**
 * What a dragon stands on inside its token. A side's own Head keeps the token's tone (cream for
 * light, a slate blue the ebony shows on for dark), so whose it is stays plain; the neutral Tail
 * and the Dragon's pieces in a 3-player game stand on midnight blue.
 */
const MIDNIGHT = '#232356';
const groundOf = (id: string, side: string): string | undefined =>
  id === 'sun' || id === 'moon' || side === 'light'
    ? undefined
    : id === 'dark-dragon-head'
      ? '#7780b4'
      : MIDNIGHT;

const SRC = new Map(COAST_PIECES.map((p) => [p.id, p.src]));

export const hasPicture = (id: string): boolean => id in SILHOUETTES || SRC.has(id);

/** The picture of a piece, drawn around the token's center in the token's ink. */
export function PiecePicture({
  id,
  side,
  ink,
  ringed,
  stone,
}: {
  id: string;
  side: string;
  ink: string;
  /** The token carries a pawn's color ring, which leaves less room. */
  ringed: boolean;
  /** Turned to stone: a faded silhouette, and no color. */
  stone: boolean;
}) {
  const path = SILHOUETTES[id];
  if (path) {
    return (
      <path
        data-picture={id}
        d={path}
        fill={ink}
        fillRule="evenodd"
        transform={ringed ? 'scale(0.86)' : 'scale(1.02)'}
        {...(stone && { fillOpacity: 0.5 })}
      />
    );
  }
  const ground = groundOf(id, side);
  const size = id === 'sun' || id === 'moon' ? 60 : 58;
  return (
    <g data-picture={id} {...(stone && { opacity: 0.35 })}>
      {ground && <circle r="30" fill={ground} />}
      <svg x={-size / 2} y={-size / 2} width={size} height={size} viewBox={CROPS[id]}>
        <image href={SRC.get(id)} {...PICTURE} />
      </svg>
    </g>
  );
}
