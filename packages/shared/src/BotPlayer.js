import {
  BOARD_CONFIG,
  PIN_LOCATIONS,
  PLAYER_ENTRY_POINTS,
  PLAYER_HOME_ENTRIES,
  INNER_CORNERS,
  TURN_PHASES
} from './constants.js';
import { MoveValidator } from './MoveValidator.js';
import { gameReducer, ACTIONS } from './GameReducer.js';

// Computer player: picks one of the valid moves by scoring the position each move leads to.
// It looks one move ahead within the turn: a move is worth the best position it allows with
// the next die, since the order the dice are used in changes what they can do.

const TRACK = BOARD_CONFIG.MAIN_TRACK_LENGTH;
const LONGEST_RUN = TRACK - 3; // track steps from entering it to the Home entrance

const WEIGHTS = {
  startSlot: 0.5,     // per slot closer to the exit, inside Start
  onTrack: 10,        // leaving Start
  home: 85,           // reaching Home (more than any place on the track)
  homeSlot: 2,        // per slot deeper into Home
  danger: 0.4,        // share of a pin's value at stake when an opponent can hit it next turn
  opponents: 0.6      // how much opponents' progress counts against us
};

const stepsAlong = (from, to) => (to - from + TRACK) % TRACK;
const stepsToHomeEntry = (trackPos, playerId) => stepsAlong(trackPos, PLAYER_HOME_ENTRIES[playerId]);

const pinValue = (pin) => {
  if (pin.location === PIN_LOCATIONS.START) {
    return (BOARD_CONFIG.START_SLOTS + 1 - pin.slotNumber) * WEIGHTS.startSlot;
  }
  if (pin.location === PIN_LOCATIONS.HOME) {
    return WEIGHTS.home + pin.slotNumber * WEIGHTS.homeSlot;
  }
  return WEIGHTS.onTrack + LONGEST_RUN - stepsToHomeEntry(pin.trackPosition, pin.playerId);
};

// Can an opponent knock out the pin at `target` next turn? Checks plain moves of 1-6,
// corner jumps of 1-3 corners and opponents leaving Start onto their entry point.
const isThreatened = (state, target) => {
  const pinsOnTrack = Object.values(state.players)
    .flatMap(player => player.pins)
    .filter(pin => pin.location === PIN_LOCATIONS.TRACK);
  const occupied = new Set(pinsOnTrack.map(pin => pin.trackPosition));
  const owner = pinsOnTrack.find(pin => pin.trackPosition === target).playerId;

  return Object.values(state.players).some(player => {
    if (player.id === owner || !player.isActive) return false;

    if (target === PLAYER_ENTRY_POINTS[player.id] &&
        player.pins.some(pin => pin.location === PIN_LOCATIONS.START)) {
      return true;
    }

    return player.pins.some(pin => {
      if (pin.location !== PIN_LOCATIONS.TRACK) return false;
      const reach = stepsToHomeEntry(pin.trackPosition, player.id); // no second lap

      const steps = stepsAlong(pin.trackPosition, target);
      if (steps >= 1 && steps <= 6 && steps <= reach) {
        let clear = true;
        for (let s = 1; s < steps && clear; s++) clear = !occupied.has((pin.trackPosition + s) % TRACK);
        if (clear) return true;
      }

      const from = INNER_CORNERS.indexOf(pin.trackPosition);
      const to = INNER_CORNERS.indexOf(target);
      if (from === -1 || to === -1) return false;
      const jumps = (to - from + INNER_CORNERS.length) % INNER_CORNERS.length;
      if (jumps < 1 || jumps > 3 || steps > reach) return false;
      for (let j = 1; j < jumps; j++) {
        if (occupied.has(INNER_CORNERS[(from + j) % INNER_CORNERS.length])) return false;
      }
      return true;
    });
  });
};

// How good the position is for `playerId`: own progress, minus pins at risk,
// minus opponents' progress (so knocking them back counts)
export const evaluatePosition = (state, playerId) => {
  if (state.result.isGameOver) return state.result.winner === playerId ? Infinity : -Infinity;

  let score = 0;
  for (const player of Object.values(state.players)) {
    if (!player.isActive) continue;
    for (const pin of player.pins) {
      const value = pinValue(pin);
      if (player.id !== playerId) {
        score -= value * WEIGHTS.opponents;
      } else {
        score += value;
        if (pin.location === PIN_LOCATIONS.TRACK && isThreatened(state, pin.trackPosition)) {
          score -= value * WEIGHTS.danger;
        }
      }
    }
  }
  return score;
};

const applyMove = (state, move) => gameReducer(
  gameReducer(state, { type: ACTIONS.EXECUTE_MOVE, payload: { move } }),
  { type: ACTIONS.END_ANIMATION }
);

const scoreMove = (state, move, playerId) => {
  const after = applyMove(state, move);
  const best = evaluatePosition(after, playerId);
  if (after.turn.phase !== TURN_PHASES.SELECT_PIN) return best;

  const followUps = new MoveValidator(after).getValidMoves();
  if (followUps.length === 0) return best;
  return Math.max(...followUps.map(next => evaluatePosition(applyMove(after, next), playerId)));
};

// Pick the move for the current player. `moves` defaults to the moves on offer in the state;
// `random` breaks ties so equal choices don't always go to the first pin.
export function chooseBotMove(state, { moves = state.ui.validMoves, random = Math.random } = {}) {
  if (!moves || moves.length === 0) return null;
  const playerId = state.turn.currentPlayer;

  let bestMove = null;
  let bestScore = -Infinity;
  for (const move of moves) {
    const score = scoreMove(state, move, playerId) + random() * 0.01;
    if (bestMove === null || score > bestScore) {
      bestMove = move;
      bestScore = score;
    }
  }
  return bestMove;
}
