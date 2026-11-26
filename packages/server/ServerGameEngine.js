import { createInitialState, gameReducer, ACTIONS, TURN_PHASES } from 'around-circle-shared';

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

  // Offer the next moves after a roll or move, or hand over the turn
  static resolveTurn(state) {
    return gameReducer(state, { type: ACTIONS.RESOLVE_TURN });
  }

  // Current player cannot use the remaining dice
  static passTurn(state) {
    return gameReducer(state, { type: ACTIONS.PASS_TURN });
  }

  // Player did not reconnect in time
  static forfeitPlayer(state, playerId) {
    return gameReducer(state, { type: ACTIONS.FORFEIT_PLAYER, payload: { playerId } });
  }

  // Get state suitable for sending to a specific client
  // Only the current active player gets to see valid moves (anti-cheat)
  static getStateForClient(state, playerId) {
    if (state.turn.currentPlayer === playerId) return state;
    return {
      ...state,
      ui: { ...state.ui, validMoves: [], highlightedSpaces: [] }
    };
  }
}
