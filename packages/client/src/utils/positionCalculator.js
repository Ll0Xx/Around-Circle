import { BOARD_CONFIG, PIN_LOCATIONS } from 'around-circle-shared';

// Position calculator calibrated to the game_field_scheme.png
// Board: 72 track positions forming a cross shape
// Grid: 19x19 (columns 1-19, rows 1-19), center at (10, 10)
// Movement: Counter-clockwise
// Each arm segment has 7 positions (2 corners + 5 regular)
// Each arm tip has 7 positions width (2 corners + 5 regular)

const GRID_SPACING = 0.2125;  // Spacing between positions in 3D units

// Pin dimensions
export const PIN_HEIGHT = 0.2;
export const PIN_RADIUS = 0.06;

// Height levels
const BOARD_SURFACE_Y = 0.15;
const PIN_Y = BOARD_SURFACE_Y + PIN_HEIGHT / 2;

// Grid center (column 10, row 10 is center of the cross)
const CENTER_COL = 10;
const CENTER_ROW = 10;

// Convert grid position (1-based) to 3D coordinates
function gridTo3D(col, row) {
  return {
    x: (col - CENTER_COL) * GRID_SPACING,
    y: PIN_Y,
    z: (row - CENTER_ROW) * GRID_SPACING
  };
}

// ============================================
// TRACK POSITIONS - 72 total (counter-clockwise)
// ============================================
//
// Board layout (grid coordinates col, row):
// Each arm segment has 7 positions (outer corner + 5 regular + inner corner)
// Each arm tip has 7 positions width (rows/cols 7-13)
// Track edges at rows 7 and 13 (horizontal), cols 7 and 13 (vertical)
//
//      col:  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19
// row 1:    S1 .  .  .  .  .  T  T  T  T  T  T  T  S2 S2 S2 S2 S2 S2
// row 2:    S1 .  .  .  .  .  T  .  .  H2 .  .  T  .  .  .  .  .  .
// row 3:    S1 .  .  .  .  .  T  .  .  H2 .  .  T  .  .  .  .  .  .
// row 4:    S1 .  .  .  .  .  T  .  .  H2 .  .  T  .  .  .  .  .  .
// row 5:    S1 .  .  .  .  .  T  .  .  H2 .  .  T  .  .  .  .  .  .
// row 6:    S1 .  .  .  .  .  T  .  .  H2 .  .  T  .  .  .  .  .  .
// row 7:    T  T  T  T  T  T  T  .  .  H2 .  .  T  T  T  T  T  T  T
// row 8:    T  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  T
// row 9:    T  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  T
// row 10:   T  H1 H1 H1 H1 H1 H1 .  .  C  .  .  H3 H3 H3 H3 H3 H3 T
// row 11:   T  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  T
// row 12:   T  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  T
// row 13:   T  T  T  T  T  T  T  .  .  H4 .  .  T  T  T  T  T  T  T
// row 14:   .  .  .  .  .  .  T  .  .  H4 .  .  T  .  .  .  .  .  S3
// row 15:   .  .  .  .  .  .  T  .  .  H4 .  .  T  .  .  .  .  .  S3
// row 16:   .  .  .  .  .  .  T  .  .  H4 .  .  T  .  .  .  .  .  S3
// row 17:   .  .  .  .  .  .  T  .  .  H4 .  .  T  .  .  .  .  .  S3
// row 18:   .  .  .  .  .  .  T  .  .  H4 .  .  T  .  .  .  .  .  S3
// row 19:   S4 S4 S4 S4 S4 S4 T  T  T  T  T  T  T  .  .  .  .  .  S3
//
// S1-S4: Start areas, H1-H4: Home paths, T: Track, C: Center
// Inner corners: (7,7), (13,7), (13,13), (7,13)

const TRACK_POSITIONS = [
  // ========== P1 ENTRY - Left arm top edge going RIGHT (positions 0-6) ==========
  // 7 positions: outer corner + 5 regular + inner corner
  { col: 1, row: 7 },   // 0 - OUTER CORNER (left tip top) / P1 home entry
  { col: 2, row: 7 },   // 1 - P1 entry point
  { col: 3, row: 7 },   // 2 - regular
  { col: 4, row: 7 },   // 3 - regular
  { col: 5, row: 7 },   // 4 - regular
  { col: 6, row: 7 },   // 5 - regular
  { col: 7, row: 7 },   // 6 - INNER CORNER (top-left)

  // ========== Top arm left edge going UP (positions 7-12) ==========
  // 6 positions: 5 regular + outer corner (inner corner already counted)
  { col: 7, row: 6 },   // 7 - regular
  { col: 7, row: 5 },   // 8 - regular
  { col: 7, row: 4 },   // 9 - regular
  { col: 7, row: 3 },   // 10 - regular
  { col: 7, row: 2 },   // 11 - regular
  { col: 7, row: 1 },   // 12 - OUTER CORNER (top tip left)

  // ========== Top arm tip (positions 13-17) ==========
  // 5 positions: middle of tip (corners already counted in edges)
  { col: 8, row: 1 },   // 13 - regular
  { col: 9, row: 1 },   // 14 - regular
  { col: 10, row: 1 },  // 15 - regular (middle)
  { col: 11, row: 1 },  // 16 - regular
  { col: 12, row: 1 },  // 17 - regular

  // ========== P2 ENTRY - Top arm right edge going DOWN (positions 18-24) ==========
  // 7 positions: outer corner + 5 regular + inner corner
  { col: 13, row: 1 },  // 18 - OUTER CORNER (top tip right) / P2 home entry
  { col: 13, row: 2 },  // 19 - P2 entry point
  { col: 13, row: 3 },  // 20 - regular
  { col: 13, row: 4 },  // 21 - regular
  { col: 13, row: 5 },  // 22 - regular
  { col: 13, row: 6 },  // 23 - regular
  { col: 13, row: 7 },  // 24 - INNER CORNER (top-right)

  // ========== Right arm top edge going RIGHT (positions 25-30) ==========
  // 6 positions: 5 regular + outer corner (inner corner already counted)
  { col: 14, row: 7 },  // 25 - regular
  { col: 15, row: 7 },  // 26 - regular
  { col: 16, row: 7 },  // 27 - regular
  { col: 17, row: 7 },  // 28 - regular
  { col: 18, row: 7 },  // 29 - regular
  { col: 19, row: 7 },  // 30 - OUTER CORNER (right tip top)

  // ========== Right arm tip (positions 31-35) ==========
  // 5 positions: middle of tip (corners already counted in edges)
  { col: 19, row: 8 },  // 31 - regular
  { col: 19, row: 9 },  // 32 - regular
  { col: 19, row: 10 }, // 33 - regular (middle)
  { col: 19, row: 11 }, // 34 - regular
  { col: 19, row: 12 }, // 35 - regular

  // ========== P3 ENTRY - Right arm bottom edge going LEFT (positions 36-42) ==========
  // 7 positions: outer corner + 5 regular + inner corner
  { col: 19, row: 13 }, // 36 - OUTER CORNER (right tip bottom) / P3 home entry
  { col: 18, row: 13 }, // 37 - P3 entry point
  { col: 17, row: 13 }, // 38 - regular
  { col: 16, row: 13 }, // 39 - regular
  { col: 15, row: 13 }, // 40 - regular
  { col: 14, row: 13 }, // 41 - regular
  { col: 13, row: 13 }, // 42 - INNER CORNER (bottom-right)

  // ========== Bottom arm right edge going DOWN (positions 43-48) ==========
  // 6 positions: 5 regular + outer corner (inner corner already counted)
  { col: 13, row: 14 }, // 43 - regular
  { col: 13, row: 15 }, // 44 - regular
  { col: 13, row: 16 }, // 45 - regular
  { col: 13, row: 17 }, // 46 - regular
  { col: 13, row: 18 }, // 47 - regular
  { col: 13, row: 19 }, // 48 - OUTER CORNER (bottom tip right)

  // ========== Bottom arm tip (positions 49-53) ==========
  // 5 positions: middle of tip (corners already counted in edges)
  { col: 12, row: 19 }, // 49 - regular
  { col: 11, row: 19 }, // 50 - regular
  { col: 10, row: 19 }, // 51 - regular (middle)
  { col: 9, row: 19 },  // 52 - regular
  { col: 8, row: 19 },  // 53 - regular

  // ========== P4 ENTRY - Bottom arm left edge going UP (positions 54-60) ==========
  // 7 positions: outer corner + 5 regular + inner corner
  { col: 7, row: 19 },  // 54 - OUTER CORNER (bottom tip left) / P4 home entry
  { col: 7, row: 18 },  // 55 - P4 entry point
  { col: 7, row: 17 },  // 56 - regular
  { col: 7, row: 16 },  // 57 - regular
  { col: 7, row: 15 },  // 58 - regular
  { col: 7, row: 14 },  // 59 - regular
  { col: 7, row: 13 },  // 60 - INNER CORNER (bottom-left)

  // ========== Left arm bottom edge going LEFT (positions 61-66) ==========
  // 6 positions: 5 regular + outer corner (inner corner already counted)
  { col: 6, row: 13 },  // 61 - regular
  { col: 5, row: 13 },  // 62 - regular
  { col: 4, row: 13 },  // 63 - regular
  { col: 3, row: 13 },  // 64 - regular
  { col: 2, row: 13 },  // 65 - regular
  { col: 1, row: 13 },  // 66 - OUTER CORNER (left tip bottom)

  // ========== Left arm tip (positions 67-71) ==========
  // 5 positions: middle of tip (corners already counted in edges)
  { col: 1, row: 12 },  // 67 - regular
  { col: 1, row: 11 },  // 68 - regular
  { col: 1, row: 10 },  // 69 - regular (middle)
  { col: 1, row: 9 },   // 70 - regular
  { col: 1, row: 8 },   // 71 - regular
  // Then wraps to position 0 at (1, 7)
];

// ============================================
// START POSITIONS - 6 slots per player
// S1, S3: vertical | S2, S4: horizontal
// ============================================

const START_POSITIONS = {
  // Player 1 (Blue) - Visual upper-left (grid: col 19, rows 14-19) - vertical
  1: [
    { col: 19, row: 14 }, // Slot 1
    { col: 19, row: 15 }, // Slot 2
    { col: 19, row: 16 }, // Slot 3
    { col: 19, row: 17 }, // Slot 4
    { col: 19, row: 18 }, // Slot 5
    { col: 19, row: 19 }, // Slot 6
  ],
  // Player 2 (Yellow) - Visual upper-right (row 1, cols 14-19) - horizontal
  2: [
    { col: 14, row: 1 },  // Slot 1
    { col: 15, row: 1 },  // Slot 2
    { col: 16, row: 1 },  // Slot 3
    { col: 17, row: 1 },  // Slot 4
    { col: 18, row: 1 },  // Slot 5
    { col: 19, row: 1 },  // Slot 6
  ],
  // Player 3 (Green) - Visual lower-right (row 19, cols 6-1) - horizontal, slot 1 nearest track entry
  3: [
    { col: 6, row: 19 },  // Slot 1 (nearest to track entry at col 7)
    { col: 5, row: 19 },  // Slot 2
    { col: 4, row: 19 },  // Slot 3
    { col: 3, row: 19 },  // Slot 4
    { col: 2, row: 19 },  // Slot 5
    { col: 1, row: 19 },  // Slot 6 (farthest from track)
  ],
  // Player 4 (Red) - Visual lower-left (col 1, rows 6-1) - vertical, slot 1 nearest track entry
  4: [
    { col: 1, row: 6 },   // Slot 1 (nearest to track entry at row 7)
    { col: 1, row: 5 },   // Slot 2
    { col: 1, row: 4 },   // Slot 3
    { col: 1, row: 3 },   // Slot 4
    { col: 1, row: 2 },   // Slot 5
    { col: 1, row: 1 },   // Slot 6 (farthest from track)
  ],
};

// ============================================
// HOME POSITIONS - 6 slots connected to track, leading toward center
// Slot 1 = entrance (adjacent to track), Slot 6 = goal
// ============================================

const HOME_POSITIONS = {
  // Player 1 (Blue) - Visual upper-left, going left toward center (cols 18-13, row 10)
  1: [
    { col: 18, row: 10 }, // Slot 1 (entrance, adjacent to track)
    { col: 17, row: 10 }, // Slot 2
    { col: 16, row: 10 }, // Slot 3
    { col: 15, row: 10 }, // Slot 4
    { col: 14, row: 10 }, // Slot 5
    { col: 13, row: 10 }, // Slot 6 (goal)
  ],
  // Player 2 (Yellow) - Visual upper-right, going down toward center (col 10, rows 2-7)
  2: [
    { col: 10, row: 2 },  // Slot 1 (entrance, adjacent to track)
    { col: 10, row: 3 },  // Slot 2
    { col: 10, row: 4 },  // Slot 3
    { col: 10, row: 5 },  // Slot 4
    { col: 10, row: 6 },  // Slot 5
    { col: 10, row: 7 },  // Slot 6 (goal)
  ],
  // Player 3 (Green) - Visual lower-right, going up toward center (col 10, rows 18-13)
  3: [
    { col: 10, row: 18 }, // Slot 1 (entrance, adjacent to track)
    { col: 10, row: 17 }, // Slot 2
    { col: 10, row: 16 }, // Slot 3
    { col: 10, row: 15 }, // Slot 4
    { col: 10, row: 14 }, // Slot 5
    { col: 10, row: 13 }, // Slot 6 (goal)
  ],
  // Player 4 (Red) - Visual lower-left, going right toward center (cols 2-7, row 10)
  4: [
    { col: 2, row: 10 },  // Slot 1 (entrance, adjacent to track pos 69 at col 1)
    { col: 3, row: 10 },  // Slot 2
    { col: 4, row: 10 },  // Slot 3
    { col: 5, row: 10 },  // Slot 4
    { col: 6, row: 10 },  // Slot 5
    { col: 7, row: 10 },  // Slot 6 (goal, toward center)
  ],
};

// ============================================
// PUBLIC API
// ============================================

export function getTrackPosition3D(trackIndex) {
  // Wrap around for valid index
  const idx = ((trackIndex % BOARD_CONFIG.MAIN_TRACK_LENGTH) + BOARD_CONFIG.MAIN_TRACK_LENGTH) % BOARD_CONFIG.MAIN_TRACK_LENGTH;

  if (idx >= TRACK_POSITIONS.length) {
    console.warn('Track index out of bounds:', trackIndex, 'max:', TRACK_POSITIONS.length);
    return { x: 0, y: PIN_Y, z: 0 };
  }

  const gridPos = TRACK_POSITIONS[idx];
  return gridTo3D(gridPos.col, gridPos.row);
}

export function getStartSlotPosition3D(playerId, slotNumber) {
  const playerStarts = START_POSITIONS[playerId];
  if (!playerStarts || slotNumber < 1 || slotNumber > 6) {
    console.warn('Invalid start position:', playerId, slotNumber);
    return { x: 0, y: PIN_Y, z: 0 };
  }

  const gridPos = playerStarts[slotNumber - 1];
  return gridTo3D(gridPos.col, gridPos.row);
}

export function getHomeSlotPosition3D(playerId, slotNumber) {
  const playerHomes = HOME_POSITIONS[playerId];
  if (!playerHomes || slotNumber < 1 || slotNumber > 6) {
    console.warn('Invalid home position:', playerId, slotNumber);
    return { x: 0, y: PIN_Y, z: 0 };
  }

  const gridPos = playerHomes[slotNumber - 1];
  return gridTo3D(gridPos.col, gridPos.row);
}

export function getPinPosition3D(pin) {
  switch (pin.location) {
    case PIN_LOCATIONS.START:
      return getStartSlotPosition3D(pin.playerId, pin.slotNumber);

    case PIN_LOCATIONS.TRACK:
      return getTrackPosition3D(pin.trackPosition);

    case PIN_LOCATIONS.HOME:
      return getHomeSlotPosition3D(pin.playerId, pin.slotNumber);

    default:
      console.warn('Unknown pin location:', pin.location);
      return { x: 0, y: PIN_Y, z: 0 };
  }
}

export function getMoveTargetPosition3D(location, position, playerId) {
  switch (location) {
    case PIN_LOCATIONS.TRACK:
      return getTrackPosition3D(position);

    case PIN_LOCATIONS.HOME:
      return getHomeSlotPosition3D(playerId, position);

    case PIN_LOCATIONS.START:
      return getStartSlotPosition3D(playerId, position);

    default:
      return getTrackPosition3D(position);
  }
}

// Debug helpers
export function generateTrackMarkerPositions() {
  return TRACK_POSITIONS.map((gridPos, index) => ({
    index,
    ...gridTo3D(gridPos.col, gridPos.row)
  }));
}

export function generateStartMarkerPositions() {
  const positions = [];
  for (let player = 1; player <= 4; player++) {
    for (let slot = 1; slot <= BOARD_CONFIG.START_SLOTS; slot++) {
      positions.push({
        playerId: player,
        slot,
        ...getStartSlotPosition3D(player, slot)
      });
    }
  }
  return positions;
}

export function generateHomeMarkerPositions() {
  const positions = [];
  for (let player = 1; player <= 4; player++) {
    for (let slot = 1; slot <= BOARD_CONFIG.HOME_SLOTS; slot++) {
      positions.push({
        playerId: player,
        slot,
        ...getHomeSlotPosition3D(player, slot)
      });
    }
  }
  return positions;
}
