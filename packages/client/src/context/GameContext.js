import React, { createContext, useContext, useReducer, useCallback } from 'react';
import { gameReducer, createInitialState, ACTIONS } from 'around-circle-shared';

// Create context
const GameContext = createContext(null);

// Provider component
export const GameProvider = ({ children, initialPlayerCount = 4 }) => {
  const [state, dispatch] = useReducer(gameReducer, createInitialState(initialPlayerCount));

  // Action dispatchers
  const actions = {
    initGame: useCallback((playerCount) => {
      dispatch({ type: ACTIONS.INIT_GAME, payload: { playerCount } });
    }, []),

    rollDice: useCallback(() => {
      dispatch({ type: ACTIONS.ROLL_DICE });
    }, []),

    setDiceValues: useCallback((values) => {
      dispatch({ type: ACTIONS.SET_DICE_VALUES, payload: { values } });
    }, []),

    selectPin: useCallback((pinId) => {
      dispatch({ type: ACTIONS.SELECT_PIN, payload: { pinId } });
    }, []),

    deselectPin: useCallback(() => {
      dispatch({ type: ACTIONS.DESELECT_PIN });
    }, []),

    setValidMoves: useCallback((moves) => {
      dispatch({ type: ACTIONS.SET_VALID_MOVES, payload: { moves } });
    }, []),

    executeMove: useCallback((move) => {
      dispatch({ type: ACTIONS.EXECUTE_MOVE, payload: { move } });
    }, []),

    startAnimation: useCallback((pinId) => {
      dispatch({ type: ACTIONS.START_ANIMATION, payload: { pinId } });
    }, []),

    endAnimation: useCallback(() => {
      dispatch({ type: ACTIONS.END_ANIMATION });
    }, []),

    nextTurn: useCallback(() => {
      dispatch({ type: ACTIONS.NEXT_TURN });
    }, []),

    setPhase: useCallback((phase) => {
      dispatch({ type: ACTIONS.SET_PHASE, payload: { phase } });
    }, []),

    setMessage: useCallback((message) => {
      dispatch({ type: ACTIONS.SET_MESSAGE, payload: { message } });
    }, []),

    resetGame: useCallback((playerCount) => {
      dispatch({ type: ACTIONS.RESET_GAME, payload: { playerCount } });
    }, []),

    syncState: useCallback((state) => {
      dispatch({ type: ACTIONS.SYNC_STATE, payload: { state } });
    }, [])
  };

  return (
    <GameContext.Provider value={{ state, dispatch, actions }}>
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

export { ACTIONS };
