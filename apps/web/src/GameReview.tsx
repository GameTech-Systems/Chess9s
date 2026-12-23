import type { GameState } from '@chess9s/engine';
import { moveText } from './game/announce';

/** The buttons that step the board through a finished game (audit C4). */
export function GameReview({
  states,
  at,
  onGo,
  onClose,
}: {
  /** The game after 0, 1, 2, … moves. */
  states: GameState[];
  /** How many moves are shown. */
  at: number;
  onGo: (at: number) => void;
  onClose: () => void;
}) {
  const last = states.length - 1;
  const move = states[at]!.moves.at(-1);
  return (
    <section className="review" aria-label="Review">
      <p className="facts" role="status">
        {move ? `Move ${at} of ${last}: ${moveText(move)}` : `The start, before ${last} moves`}
      </p>
      <input
        type="range"
        aria-label="Moves shown"
        min={0}
        max={last}
        value={at}
        onChange={(e) => onGo(Number(e.target.value))}
      />
      <div className="segmented" role="group" aria-label="Step through the game">
        <button type="button" disabled={at === 0} onClick={() => onGo(0)}>
          Start
        </button>
        <button type="button" disabled={at === 0} onClick={() => onGo(at - 1)}>
          Back
        </button>
        <button type="button" disabled={at === last} onClick={() => onGo(at + 1)}>
          Forward
        </button>
        <button type="button" disabled={at === last} onClick={() => onGo(last)}>
          End
        </button>
      </div>
      <button type="button" className="again" onClick={onClose}>
        Close review
      </button>
    </section>
  );
}
