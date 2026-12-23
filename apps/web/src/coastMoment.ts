import { useEffect, useRef, useState } from 'react';
import type { GameState } from '@chess9s/engine';

/** How long the Coast stays lit after it opens. */
export const COAST_LIT_MS = 1800;

/** Whether going from `before` to `after` played the move that opened the Coast. */
export const coastJustOpened = (
  before: Pick<GameState, 'coastOpen' | 'moves'>,
  after: Pick<GameState, 'coastOpen' | 'moves'>,
): boolean =>
  !before.coastOpen && after.coastOpen && after.moves.length === before.moves.length + 1;

/**
 * The moment the Coast opens in a game being played: `opened()` is true for that move (for its
 * sound), and `lit` for a short while after it (for the board).
 */
export function useCoastMoment(game: GameState): { opened: () => boolean; lit: boolean } {
  const last = useRef({ game, opened: false });
  if (last.current.game !== game) {
    last.current = { game, opened: coastJustOpened(last.current.game, game) };
  }
  const { opened } = last.current;
  const [lit, setLit] = useState(false);
  useEffect(() => {
    if (!opened) {
      setLit(false);
      return;
    }
    setLit(true);
    const id = setTimeout(() => setLit(false), COAST_LIT_MS);
    return () => clearTimeout(id);
  }, [game]);
  return { opened: () => last.current.opened, lit };
}
