import {
  BOARD_CONFIG,
  PLAYER_ENTRY_POINTS,
  PLAYER_HOME_ENTRIES,
  INNER_CORNERS,
  SHORTCUT_MAPPINGS
} from './constants.js';

// Board map defines the topology and relationships between spaces
// 3D positions are handled by positionCalculator.js (client-only)

export class BoardMap {
  constructor() {
    this.mainTrackLength = BOARD_CONFIG.MAIN_TRACK_LENGTH;
    this.spacesPerArm = BOARD_CONFIG.SPACES_PER_ARM;
  }

  // Get player's entry point on main track
  getEntryPoint(playerId) {
    return PLAYER_ENTRY_POINTS[playerId];
  }

  // Get player's home entry point (last position before home)
  getHomeEntry(playerId) {
    return PLAYER_HOME_ENTRIES[playerId];
  }

  // Check if a position is an inner corner (can use shortcut)
  isInnerCorner(trackPosition) {
    return INNER_CORNERS.includes(trackPosition);
  }

  // Get shortcut destination from an inner corner
  getShortcutDestination(fromCorner) {
    return SHORTCUT_MAPPINGS[fromCorner] || null;
  }

  // Calculate next position moving counter-clockwise
  getNextPosition(currentPosition, steps = 1) {
    return (currentPosition + steps) % this.mainTrackLength;
  }

  // Calculate distance between two positions (counter-clockwise)
  getDistance(fromPosition, toPosition) {
    if (toPosition >= fromPosition) {
      return toPosition - fromPosition;
    }
    return this.mainTrackLength - fromPosition + toPosition;
  }

  // Check if player is approaching their home entry
  isApproachingHome(playerId, trackPosition) {
    const homeEntry = this.getHomeEntry(playerId);
    const entryPoint = this.getEntryPoint(playerId);

    // Player needs to complete almost a full lap
    // They enter at entryPoint and exit at homeEntry (one position before entry)
    // Distance from entry to home entry is mainTrackLength - 1

    const distanceFromEntry = this.getDistance(entryPoint, trackPosition);
    const distanceToHome = this.getDistance(trackPosition, homeEntry);

    // Approaching home if within 6 spaces of home entry
    return distanceToHome <= 6 && distanceFromEntry > this.mainTrackLength / 2;
  }

  // Calculate distance to home entry for a player
  getDistanceToHomeEntry(playerId, trackPosition) {
    const homeEntry = this.getHomeEntry(playerId);
    const entryPoint = this.getEntryPoint(playerId);

    // Calculate if we've passed the entry point (completed the lap)
    const distanceFromEntry = this.getDistance(entryPoint, trackPosition);

    if (distanceFromEntry === 0) {
      // At entry point, need full lap
      return this.mainTrackLength;
    }

    // Distance to home entry
    return this.getDistance(trackPosition, homeEntry);
  }

  // Check if a move would pass the home entry (needs another lap)
  wouldPassHomeEntry(playerId, fromPosition, steps) {
    const homeEntry = this.getHomeEntry(playerId);
    const entryPoint = this.getEntryPoint(playerId);

    // Check if home entry is between current position and target
    const distanceToHome = this.getDistance(fromPosition, homeEntry);
    const distanceFromEntry = this.getDistance(entryPoint, fromPosition);

    // Only can enter home if we've done most of the lap
    if (distanceFromEntry < this.mainTrackLength / 2) {
      return false; // Haven't completed enough of the lap
    }

    return steps > distanceToHome;
  }

  // Get all positions in path from A to B (counter-clockwise)
  getPath(fromPosition, toPosition) {
    const path = [];
    let pos = fromPosition;

    while (pos !== toPosition) {
      pos = this.getNextPosition(pos);
      path.push(pos);
    }

    return path;
  }

  // Get which arm a position is on (0-3)
  getArm(trackPosition) {
    return Math.floor(trackPosition / this.spacesPerArm);
  }

  // Get position within arm (0-17, since 18 positions per arm)
  getPositionInArm(trackPosition) {
    return trackPosition % this.spacesPerArm;
  }
}

// Singleton instance
export const boardMap = new BoardMap();
