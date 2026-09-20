import {
  BOARD_CONFIG,
  PIN_LOCATIONS,
  PLAYER_ENTRY_POINTS,
  PLAYER_HOME_ENTRIES,
  INNER_CORNERS
} from './constants.js';

export class MoveValidator {
  constructor(gameState) {
    this.state = gameState;
    this.currentPlayer = gameState.players[gameState.turn.currentPlayer];
    // Use availableDice which contains expanded values for doubles
    this.availableDice = gameState.dice.availableDice || [];
    this.usedDice = gameState.dice.usedDice || [];
  }

  // Get available dice values (not yet used)
  // Each die can only be used once
  getAvailableDice() {
    const available = [...this.availableDice];
    // Remove used dice one by one
    for (const used of this.usedDice) {
      const idx = available.indexOf(used);
      if (idx > -1) available.splice(idx, 1);
    }
    return available;
  }

  // Main entry point - get all valid moves for current player
  getValidMoves() {
    const availableDice = this.getAvailableDice();
    if (availableDice.length === 0) return [];

    const allMoves = [];

    for (const pin of this.currentPlayer.pins) {
      // Skip pins that reached the final home slot (goal)
      if (pin.location === PIN_LOCATIONS.HOME && pin.slotNumber === BOARD_CONFIG.HOME_SLOTS) continue;

      const pinMoves = this.getMovesForPin(pin, availableDice);
      allMoves.push(...pinMoves);
    }

    // Apply "must use maximum possible move" rule
    return this.filterMaximumMoves(allMoves);
  }

  // Get all possible moves for a specific pin
  getMovesForPin(pin, availableDice) {
    if (pin.location === PIN_LOCATIONS.START) {
      return this.getStartExitMoves(pin, availableDice);
    } else if (pin.location === PIN_LOCATIONS.TRACK) {
      return this.getTrackMoves(pin, availableDice);
    } else if (pin.location === PIN_LOCATIONS.HOME) {
      return this.getHomeMoves(pin, availableDice);
    }
    return [];
  }

  // Get moves to exit start area
  getStartExitMoves(pin, availableDice) {
    const moves = [];
    const slotNumber = pin.slotNumber;

    // RULE: Only the first pin in line (lowest slot number) can exit
    // Check if there are any pins in front of this one (lower slot numbers)
    const pinsInFront = this.currentPlayer.pins.filter(
      p => p.location === PIN_LOCATIONS.START && p.slotNumber < slotNumber
    );

    // Can only exit if no pins are in front (or this is the first pin)
    const canExit = pinsInFront.length === 0;

    // Check if any die matches the slot number AND pin can exit
    if (canExit && availableDice.includes(slotNumber)) {
      const entryPoint = PLAYER_ENTRY_POINTS[pin.playerId];

      // Check if entry point is blocked by own pin
      if (!this.hasOwnPinAt(entryPoint)) {
        const capturedPin = this.getEnemyPinAt(entryPoint);

        moves.push({
          pinId: pin.id,
          playerId: pin.playerId,
          diceUsed: [slotNumber],
          fromLocation: PIN_LOCATIONS.START,
          fromPosition: slotNumber,
          toLocation: PIN_LOCATIONS.TRACK,
          toPosition: entryPoint,
          isShortcut: false,
          isHomeEntry: false,
          capturedPin
        });
      }
    }

    // Internal start sorting - move pins forward within start area
    // This allows repositioning pins to unlock them faster
    const startMoves = this.getStartSortingMoves(pin, availableDice);
    moves.push(...startMoves);

    return moves;
  }

  // Move pins within start area to free up slots
  getStartSortingMoves(pin, availableDice) {
    const moves = [];
    const currentSlot = pin.slotNumber;

    // Can only move forward (lower slot numbers)
    for (const die of availableDice) {
      const targetSlot = currentSlot - die;
      if (targetSlot >= 1 && !this.hasOwnPinInStartSlot(targetSlot)) {
        // Check path is clear (no jumping)
        let pathClear = true;
        for (let s = currentSlot - 1; s > targetSlot; s--) {
          if (this.hasOwnPinInStartSlot(s)) {
            pathClear = false;
            break;
          }
        }

        if (pathClear) {
          moves.push({
            pinId: pin.id,
            playerId: pin.playerId,
            diceUsed: [die],
            fromLocation: PIN_LOCATIONS.START,
            fromPosition: currentSlot,
            toLocation: PIN_LOCATIONS.START,
            toPosition: targetSlot,
            isShortcut: false,
            isHomeEntry: false,
            capturedPin: null
          });
        }
      }
    }

    return moves;
  }

  // Get moves for a pin on the track
  getTrackMoves(pin, availableDice) {
    const moves = [];
    const currentPos = pin.trackPosition;

    // Try each available die individually (no combining)
    // Use Set to avoid duplicate moves for same value
    const uniqueDice = [...new Set(availableDice)];
    for (const die of uniqueDice) {
      const trackMoves = this.calculateTrackMove(pin, die);
      moves.push(...trackMoves);
    }

    // Check shortcut moves if at inner corner
    if (INNER_CORNERS.includes(currentPos)) {
      const shortcutMoves = this.getShortcutMoves(pin, availableDice);
      moves.push(...shortcutMoves);
    }

    return moves;
  }

  // Calculate a track move for given steps
  calculateTrackMove(pin, steps) {
    const moves = [];
    const currentPos = pin.trackPosition;
    const playerId = pin.playerId;

    // Positional distance to home entry
    const distanceToHome = this.getDistanceToHomeEntry(currentPos, playerId);

    if (steps > distanceToHome) {
      // Pin would pass home entry - try to enter home
      const homeSlot = steps - distanceToHome;

      if (homeSlot >= 1 && homeSlot <= BOARD_CONFIG.HOME_SLOTS) {
        // Check if the track path to home entry is clear (no jumping over any pins)
        const homeEntryPos = PLAYER_HOME_ENTRIES[playerId];
        if (distanceToHome > 0 && this.isPathBlocked(currentPos, homeEntryPos, distanceToHome)) {
          return moves; // Track path to home entry is blocked
        }

        // Check if the path into home is clear (no jumping over pins in home)
        let pathClear = true;
        for (let slot = 1; slot < homeSlot; slot++) {
          if (this.hasOwnPinInHomeSlot(playerId, slot)) {
            pathClear = false;
            break;
          }
        }

        // Check if target home slot is empty
        if (pathClear && !this.hasOwnPinInHomeSlot(playerId, homeSlot)) {
          moves.push({
            pinId: pin.id,
            playerId,
            diceUsed: [steps],
            fromLocation: PIN_LOCATIONS.TRACK,
            fromPosition: currentPos,
            toLocation: PIN_LOCATIONS.HOME,
            toPosition: homeSlot,
            isShortcut: false,
            isHomeEntry: true,
            capturedPin: null
          });
        }
      }
      // Block move past home entry - no second lap allowed
      return moves;
    }

    // Calculate target position on track (steps <= distanceToHome, won't pass home entry)
    let targetPos = (currentPos + steps) % BOARD_CONFIG.MAIN_TRACK_LENGTH;

    // Normal track move
    if (!this.isPathBlocked(currentPos, targetPos, steps)) {
      // Check if landing on own pin
      if (this.hasOwnPinAt(targetPos)) {
        return moves; // Can't land on own pin
      }

      const capturedPin = this.getEnemyPinAt(targetPos);

      moves.push({
        pinId: pin.id,
        playerId,
        diceUsed: [steps],
        fromLocation: PIN_LOCATIONS.TRACK,
        fromPosition: currentPos,
        toLocation: PIN_LOCATIONS.TRACK,
        toPosition: targetPos,
        isShortcut: false,
        isHomeEntry: false,
        capturedPin
      });
    }

    return moves;
  }

  // Get shortcut moves from inner corners
  // Die value determines how many corners to jump: 1 = next corner, 2 = second, 3 = third
  getShortcutMoves(pin, availableDice) {
    const moves = [];
    const currentPos = pin.trackPosition;
    const cornerIndex = INNER_CORNERS.indexOf(currentPos);
    if (cornerIndex === -1) return moves;

    // Block shortcuts if pin is near home entry (can't skip past home)
    const distanceToHome = this.getDistanceToHomeEntry(currentPos, pin.playerId);
    if (distanceToHome <= BOARD_CONFIG.HOME_SLOTS) {
      return moves;
    }

    // Shortcuts only work with rolls 1, 2, or 3
    for (const die of availableDice) {
      if (die >= 1 && die <= 3) {
        const destIndex = (cornerIndex + die) % INNER_CORNERS.length;
        const shortcutDest = INNER_CORNERS[destIndex];

        // Block shortcut if it would jump over the pin's home entry
        const distToDest = (shortcutDest - currentPos + BOARD_CONFIG.MAIN_TRACK_LENGTH) % BOARD_CONFIG.MAIN_TRACK_LENGTH;
        if (distToDest > distanceToHome) {
          continue; // Shortcut crosses home entry - not allowed
        }

        // Block shortcut if any intermediate corner has a pin (no jumping over pins)
        let cornerBlocked = false;
        for (let step = 1; step < die; step++) {
          const intermediateIndex = (cornerIndex + step) % INNER_CORNERS.length;
          const intermediatePos = INNER_CORNERS[intermediateIndex];
          if (this.hasAnyPinAt(intermediatePos)) {
            cornerBlocked = true;
            break;
          }
        }
        if (cornerBlocked) continue;

        // Check if destination is blocked by own pin
        if (!this.hasOwnPinAt(shortcutDest)) {
          const capturedPin = this.getEnemyPinAt(shortcutDest);

          moves.push({
            pinId: pin.id,
            playerId: pin.playerId,
            diceUsed: [die],
            fromLocation: PIN_LOCATIONS.TRACK,
            fromPosition: currentPos,
            toLocation: PIN_LOCATIONS.TRACK,
            toPosition: shortcutDest,
            isShortcut: true,
            isHomeEntry: false,
            capturedPin
          });
        }
      }
    }

    return moves;
  }

  // Check if path is blocked (no jumping rule)
  isPathBlocked(fromPos, toPos, steps) {
    let pos = fromPos;
    for (let i = 0; i < steps - 1; i++) {
      pos = (pos + 1) % BOARD_CONFIG.MAIN_TRACK_LENGTH;
      if (this.hasAnyPinAt(pos)) {
        return true;
      }
    }
    return false;
  }

  // Calculate distance from player's entry point
  getDistanceFromEntry(trackPos, playerId) {
    const entryPoint = PLAYER_ENTRY_POINTS[playerId];
    if (trackPos >= entryPoint) {
      return trackPos - entryPoint;
    }
    return BOARD_CONFIG.MAIN_TRACK_LENGTH - entryPoint + trackPos;
  }

  // Calculate distance to home entry
  getDistanceToHomeEntry(trackPos, playerId) {
    const homeEntry = PLAYER_HOME_ENTRIES[playerId];
    if (homeEntry >= trackPos) {
      return homeEntry - trackPos;
    }
    return BOARD_CONFIG.MAIN_TRACK_LENGTH - trackPos + homeEntry;
  }

  // Check if own pin is at track position
  hasOwnPinAt(trackPos) {
    return this.currentPlayer.pins.some(
      p => p.location === PIN_LOCATIONS.TRACK && p.trackPosition === trackPos
    );
  }

  // Check if own pin is in start slot
  hasOwnPinInStartSlot(slot) {
    return this.currentPlayer.pins.some(
      p => p.location === PIN_LOCATIONS.START && p.slotNumber === slot
    );
  }

  // Check if own pin is in home slot
  hasOwnPinInHomeSlot(playerId, slot) {
    const player = this.state.players[playerId];
    return player.pins.some(
      p => p.location === PIN_LOCATIONS.HOME && p.slotNumber === slot
    );
  }

  // Check if any pin (any player) is at track position
  hasAnyPinAt(trackPos) {
    for (const player of Object.values(this.state.players)) {
      if (player.pins.some(
        p => p.location === PIN_LOCATIONS.TRACK && p.trackPosition === trackPos
      )) {
        return true;
      }
    }
    return false;
  }

  // Get enemy pin at track position (for capturing)
  getEnemyPinAt(trackPos) {
    for (const player of Object.values(this.state.players)) {
      if (player.id === this.currentPlayer.id) continue;

      const pin = player.pins.find(
        p => p.location === PIN_LOCATIONS.TRACK && p.trackPosition === trackPos
      );
      if (pin) return pin;
    }
    return null;
  }

  // Get moves for pins already in home area
  // Pins in home can move forward (to higher slot numbers, toward center) with exact rolls
  // No jumping over other pins in home
  getHomeMoves(pin, availableDice) {
    const moves = [];
    const currentSlot = pin.slotNumber;
    const playerId = pin.playerId;

    // Can only move forward (to higher slot numbers, deeper into home)
    for (const die of availableDice) {
      const targetSlot = currentSlot + die;

      // Check if target is within home bounds (1-6)
      if (targetSlot <= BOARD_CONFIG.HOME_SLOTS) {
        // Check if path is clear (no jumping)
        let pathClear = true;
        for (let slot = currentSlot + 1; slot < targetSlot; slot++) {
          if (this.hasOwnPinInHomeSlot(playerId, slot)) {
            pathClear = false;
            break;
          }
        }

        // Check if target slot is empty
        if (pathClear && !this.hasOwnPinInHomeSlot(playerId, targetSlot)) {
          moves.push({
            pinId: pin.id,
            playerId,
            diceUsed: [die],
            fromLocation: PIN_LOCATIONS.HOME,
            fromPosition: currentSlot,
            toLocation: PIN_LOCATIONS.HOME,
            toPosition: targetSlot,
            isShortcut: false,
            isHomeEntry: false,
            capturedPin: null
          });
        }
      }
    }

    return moves;
  }

  // Return all valid moves (each die is used independently)
  filterMaximumMoves(moves) {
    // No longer need to filter for maximum - all moves are valid
    // Just remove duplicates (same pin, same destination)
    const uniqueMoves = [];
    const seen = new Set();

    for (const move of moves) {
      const key = `${move.pinId}-${move.toLocation}-${move.toPosition}-${move.diceUsed[0]}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueMoves.push(move);
      }
    }

    return uniqueMoves;
  }
}
