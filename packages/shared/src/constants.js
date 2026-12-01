// Game configuration constants

// Player colors based on game_field_scheme.png positions:
// Player 1: Blue (left-upper), Player 2: Yellow (right-upper)
// Player 3: Green (right-lower), Player 4: Red (left-lower)
export const PLAYER_COLORS = {
  1: { name: 'Blue', hex: 0x4488ff, css: '#4488ff' },
  2: { name: 'Yellow', hex: 0xffcc00, css: '#ffcc00' },
  3: { name: 'Green', hex: 0x44cc44, css: '#44cc44' },
  4: { name: 'Red', hex: 0xff4444, css: '#ff4444' }
};

export const BOARD_CONFIG = {
  MAIN_TRACK_LENGTH: 72,      // Total spaces on main track (8 edges + 4 tips)
  SPACES_PER_ARM: 18,         // Positions per arm (72 / 4 arms)
  PINS_PER_PLAYER: 6,
  START_SLOTS: 6,             // Vertical slots in start area
  HOME_SLOTS: 6,              // Slots in home area (connected to track, leading toward center)
  DICE_COUNT: 2,
  DICE_MAX: 6,
  MAX_PLAYERS: 4,
  MIN_PLAYERS: 2
};

export const TURN_PHASES = {
  ROLL_DICE: 'ROLL_DICE',
  SELECT_PIN: 'SELECT_PIN',
  NO_MOVES: 'NO_MOVES',         // Rolled, but none of the remaining dice can be used
  ANIMATING: 'ANIMATING',
  NEXT_TURN: 'NEXT_TURN',
  GAME_OVER: 'GAME_OVER'
};

export const PIN_LOCATIONS = {
  START: 'start',
  TRACK: 'track',
  HOME: 'home'
};

// Player entry points on main track (where they enter after exiting start area)
// Board: cross-shaped, clockwise movement (seen from above, as on the board scheme), 72 track positions
// Players enter the track at the outer corner of their arm
export const PLAYER_ENTRY_POINTS = {
  1: 36,  // Blue (visual upper-left) enters at position 36 (right tip bottom outer corner)
  2: 18,  // Yellow (visual upper-right) enters at position 18 (top tip right outer corner)
  3: 54,  // Green (visual lower-right) enters at position 54 (bottom tip left outer corner)
  4: 0    // Red (visual lower-left) enters at position 0 (left tip top outer corner)
};

// Player home entry points (track position from which pins turn into home path)
// These are the middle positions of each arm tip, adjacent to home slot 1
export const PLAYER_HOME_ENTRIES = {
  1: 33,  // Blue - right arm tip middle (col 19, row 10), adjacent to home at (col 18, row 10)
  2: 15,  // Yellow - top arm tip middle (col 10, row 1), adjacent to home at (col 10, row 2)
  3: 51,  // Green - bottom arm tip middle (col 10, row 19), adjacent to home at (col 10, row 18)
  4: 69   // Red - left arm tip middle (col 1, row 10), adjacent to home at (col 2, row 10)
};

// Inner corners for shortcuts (at the junctions of the cross arms)
// Positions: 6 (top-left), 24 (top-right), 42 (bottom-right), 60 (bottom-left)
export const INNER_CORNERS = [6, 24, 42, 60];

// Turns go around the table in the same direction the pins travel (clockwise):
// players take turns in the order their entry points come along the track, starting with Blue.
// Blue (east) -> Green (south) -> Red (west) -> Yellow (north)
const stepsAlongTrack = (from, to) =>
  (to - from + BOARD_CONFIG.MAIN_TRACK_LENGTH) % BOARD_CONFIG.MAIN_TRACK_LENGTH;
export const TURN_ORDER = Object.keys(PLAYER_ENTRY_POINTS)
  .map(Number)
  .sort((a, b) =>
    stepsAlongTrack(PLAYER_ENTRY_POINTS[1], PLAYER_ENTRY_POINTS[a]) -
    stepsAlongTrack(PLAYER_ENTRY_POINTS[1], PLAYER_ENTRY_POINTS[b]));

// Optional rules, chosen for each game (online by the room's host).
// startHelp: when one die is a guaranteed 1, so a player isn't stuck in Start waiting for one
export const START_HELP = {
  OFF: 'off',
  FIRST_ROLL: 'firstRoll',       // a player's first roll of the game
  ALL_IN_START: 'allInStart'     // whenever all of a player's pins are in Start
};

export const DEFAULT_RULES = { startHelp: START_HELP.OFF };

// Rules from an untrusted source (a client, saved settings): unknown values fall back to the defaults
export const normalizeRules = (rules) => ({
  startHelp: Object.values(START_HELP).includes(rules?.startHelp) ? rules.startHelp : DEFAULT_RULES.startHelp
});
