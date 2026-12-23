// Looking back through a game, move by move. The positions come from the engine, by playing the
// game's moves again; nothing here is a rule.
import { playMove, replayResignations, toNotation, type GameState } from '@chess9s/engine';
import { newModel } from './session';

/**
 * The game after 0, 1, 2, … moves, ending with `game` itself, or null when it did not begin from
 * its ruleset's start position and cannot be played again from there.
 */
export function gameStates(game: GameState): GameState[] | null {
  let at = replayResignations(newModel(game.rules, game.ruleset).game, game.resignations);
  const states = [at];
  for (const { notation } of game.moves) {
    const move = at.legal.find((m) => toNotation(m) === notation);
    if (!move) return null;
    at = replayResignations(playMove(at, move), game.resignations);
    states.push(at);
  }
  // The last one keeps how the game ended, which may not be a move (time, an agreed draw).
  states[states.length - 1] = game;
  return states;
}
