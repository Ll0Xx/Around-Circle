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

export const SPACE_TYPES = {
  MAIN_TRACK: 'main_track',
  START_SLOT: 'start_slot',
  HOME_SLOT: 'home_slot',
  CORNER_INNER: 'corner_inner',
  CORNER_OUTER: 'corner_outer'
};

export const TURN_PHASES = {
  ROLL_DICE: 'ROLL_DICE',
  SELECT_PIN: 'SELECT_PIN',
  SELECT_MOVE: 'SELECT_MOVE',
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
// Board: cross-shaped, counter-clockwise movement, 72 track positions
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

// Shortcut mappings: from inner corner to opposite inner corner
// Rolling 1, 2, or 3 at an inner corner allows jumping to opposite corner
export const SHORTCUT_MAPPINGS = {
  6: 42,   // Jump from top-left corner to bottom-right corner
  24: 60,  // Jump from top-right corner to bottom-left corner
  42: 6,   // Jump from bottom-right corner to top-left corner
  60: 24   // Jump from bottom-left corner to top-right corner
};
