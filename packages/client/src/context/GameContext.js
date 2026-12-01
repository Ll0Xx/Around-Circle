import React, { createContext, useContext, useReducer, useMemo } from 'react';
import { gameReducer, createInitialState, ACTIONS } from 'around-circle-shared';

// Create context
const GameContext = createContext(null);

// Action dispatchers - dispatch is stable, so these are created once
const createActions = (dispatch) => ({
  // A player count or the seats to fill (e.g. [1, 4]), and the optional rules
  initGame: (playerCount, rules) => dispatch({ type: ACTIONS.INIT_GAME, payload: { playerCount, rules } }),
  rollDice: () => dispatch({ type: ACTIONS.ROLL_DICE }),
  selectPin: (pinId) => dispatch({ type: ACTIONS.SELECT_PIN, payload: { pinId } }),
  setValidMoves: (moves) => dispatch({ type: ACTIONS.SET_VALID_MOVES, payload: { moves } }),
  executeMove: (move) => dispatch({ type: ACTIONS.EXECUTE_MOVE, payload: { move } }),
  endAnimation: () => dispatch({ type: ACTIONS.END_ANIMATION }),
  resolveTurn: () => dispatch({ type: ACTIONS.RESOLVE_TURN }),
  passTurn: () => dispatch({ type: ACTIONS.PASS_TURN }),
  setMessage: (message) => dispatch({ type: ACTIONS.SET_MESSAGE, payload: { message } }),
  resetGame: (playerCount) => dispatch({ type: ACTIONS.RESET_GAME, payload: { playerCount } }),
  syncState: (state) => dispatch({ type: ACTIONS.SYNC_STATE, payload: { state } })
});

// Provider component
export const GameProvider = ({ children, initialPlayerCount = 4 }) => {
  const [state, dispatch] = useReducer(gameReducer, initialPlayerCount, createInitialState);
  const actions = useMemo(() => createActions(dispatch), []);
  const value = useMemo(() => ({ state, actions }), [state, actions]);

  return (
    <GameContext.Provider value={value}>
      {children}
    </GameContext.Provider>
  );
};

// Custom hook to use game context
export const useGameState = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGameState must be used within a GameProvider');
  }
  return context;
};
