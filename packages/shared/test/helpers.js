import { createInitialState, gameReducer, ACTIONS, PIN_LOCATIONS } from '../src/index.js';

// Build a game state that is ready for move selection with the given dice.
// `pins` maps pin ids to overrides, e.g. { 'p1-1': track(36), 'p2-3': home(2) }.
export const buildState = ({ players = 4, currentPlayer = 1, dice, usedDice = [], pins = {} } = {}) => {
  let state = createInitialState(players);
  state = { ...state, turn: { ...state.turn, currentPlayer } };
  if (dice) {
    state = gameReducer(state, { type: ACTIONS.ROLL_DICE, payload: { values: dice } });
    state = { ...state, dice: { ...state.dice, usedDice } };
  }
  return placePins(state, pins);
};

export const placePins = (state, pins) => {
  const players = { ...state.players };
  for (const [pinId, override] of Object.entries(pins)) {
    const playerId = Number(pinId.split('-')[0].substring(1));
    players[playerId] = {
      ...players[playerId],
      pins: players[playerId].pins.map(p => (p.id === pinId ? { ...p, ...override } : p))
    };
  }
  return { ...state, players };
};

export const track = (trackPosition) => ({ location: PIN_LOCATIONS.TRACK, trackPosition, slotNumber: null });
export const home = (slotNumber) => ({ location: PIN_LOCATIONS.HOME, slotNumber, trackPosition: null });
export const start = (slotNumber) => ({ location: PIN_LOCATIONS.START, slotNumber, trackPosition: null });

export const findPin = (state, pinId) =>
  Object.values(state.players).flatMap(p => p.pins).find(p => p.id === pinId);

// Compact "pinId->location:position" strings make move assertions readable
export const describeMoves = (moves) =>
  moves.map(m => `${m.pinId}->${m.toLocation}:${m.toPosition}${m.isShortcut ? '*' : ''}`).sort();

// Deterministic Math.random replacement (mulberry32) so random games are reproducible
export const seededRandom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
