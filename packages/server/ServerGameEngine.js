import { createInitialState, gameReducer, ACTIONS, MoveValidator, TURN_PHASES } from 'around-circle-shared';

export class ServerGameEngine {
  // Create fresh game state
  static createGame(playerIdsOrCount) {
    const state = createInitialState(playerIdsOrCount);
    state.config.isDemo = false;
    return state;
  }

  // Roll dice server-side and apply to state
  static rollDice(state) {
    const values = [
      Math.floor(Math.random() * 6) + 1,
      Math.floor(Math.random() * 6) + 1
    ];
    const newState = gameReducer(state, {
      type: ACTIONS.ROLL_DICE,
      payload: { values }
    });
    return { state: newState, values };
  }

  // Compute valid moves for current player
  static getValidMoves(state) {
    const validator = new MoveValidator(state);
    return validator.getValidMoves();
  }

  // Execute a move and immediately resolve ANIMATING phase (server skips animation)
  static executeMove(state, move) {
    // Apply the move
    let newState = gameReducer(state, {
      type: ACTIONS.EXECUTE_MOVE,
      payload: { move }
    });

    // Server skips ANIMATING - immediately resolve it
    if (newState.turn.phase === TURN_PHASES.ANIMATING) {
      newState = gameReducer(newState, { type: ACTIONS.END_ANIMATION });
    }

    return newState;
  }

  // Advance to next turn
  static advanceTurn(state) {
    return gameReducer(state, { type: ACTIONS.NEXT_TURN });
  }

  // Set phase
  static setPhase(state, phase) {
    return gameReducer(state, {
      type: ACTIONS.SET_PHASE,
      payload: { phase }
    });
  }

  // Get state suitable for sending to a specific client
  // Strip validMoves from non-active players (anti-cheat)
  static getStateForClient(state, playerId) {
    const clientState = JSON.parse(JSON.stringify(state));

    // Only the current active player gets to see valid moves
    if (state.turn.currentPlayer !== playerId) {
      clientState.ui.validMoves = [];
      clientState.ui.highlightedSpaces = [];
    }

    return clientState;
  }
}
