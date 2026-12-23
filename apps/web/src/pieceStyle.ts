// How the pieces are drawn: pictures (the default) or the letters the board used before them. One
// choice for every board in the app, kept in this browser (privacy page).
import { createContext, useContext } from 'react';
import type { Store } from './game/guest';

export type PieceStyle = 'pictures' | 'letters';

const KEY = 'chess9s.pieces';

export function loadPieceStyle(store: Store | null): PieceStyle {
  try {
    return store?.getItem(KEY) === 'letters' ? 'letters' : 'pictures';
  } catch {
    return 'pictures';
  }
}

export function savePieceStyle(store: Store | null, style: PieceStyle): void {
  try {
    store?.setItem(KEY, style);
  } catch {
    // Storage blocked: the choice lasts for this visit.
  }
}

export const PieceStyleContext = createContext<{
  style: PieceStyle;
  setStyle: (style: PieceStyle) => void;
}>({ style: 'pictures', setStyle: () => {} });

export const usePieceStyle = () => useContext(PieceStyleContext);
