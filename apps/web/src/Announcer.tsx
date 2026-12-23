import { useEffect, useRef, useState } from 'react';
import type { GameState } from '@chess9s/engine';
import { announceChange, newGameText, pickedUpText } from './game/announce';

/**
 * What a screen reader hears while a game is played (S108): the piece picked up and its reach,
 * each move (the computer's too) with check, checkmate, stone and whose turn it is, and the
 * result. The text is built in `game/announce.ts`; this follows the game and the selection.
 *
 * `reach` is how many squares the picked-up piece can reach, or null when the move aid is off.
 * `me` is the viewer's seat in an online game, which hears "Your move." on its turn.
 */
export function useAnnouncer({
  game,
  selected,
  reach,
  me,
}: {
  game: GameState;
  selected: string | null | undefined;
  reach: number | null;
  me?: string | undefined;
}): { text: string; newGame: () => void; say: (text: string) => void } {
  const [text, setText] = useState('');
  // Something said for a tap, which the change it makes (a piece put down) must not talk over.
  const said = useRef(false);
  const before = useRef({ game, selected: selected ?? null });
  const fresh = useRef(false);
  useEffect(() => {
    const was = before.current;
    const now = selected ?? null;
    before.current = { game, selected: now };
    const spoken = said.current;
    said.current = false;
    if (game !== was.game) {
      const change = fresh.current ? newGameText(game, me) : announceChange(was.game, game, me);
      fresh.current = false;
      if (change) setText(change);
    } else if (now !== was.selected) {
      const piece = now ? game.position[now] : undefined;
      if (now && piece) setText(pickedUpText(piece, now, reach));
      else if (!now && !spoken) setText('Selection cleared.');
    }
  }, [game, selected]);
  return {
    text,
    // The next change of the game is a fresh one, not a move taken back.
    newGame: () => {
      fresh.current = true;
    },
    say: (words) => {
      said.current = before.current.selected !== null;
      setText(words);
    },
  };
}

/** A polite live region, hidden from the eye; it must be on the page before its text changes. */
export function LiveRegion({ text }: { text: string }) {
  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-announcer="">
      {text}
    </div>
  );
}
