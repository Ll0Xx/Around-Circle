import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { TURN_PHASES } from 'around-circle-shared';
import { useGameState } from './GameContext';
import { useMultiplayer } from './MultiplayerContext';

// How long an unusable roll stays on screen before the turn passes (local games)
const NO_MOVES_DELAY = 2000;
// Pause at the start of a turn before the dice roll themselves (local games; the server
// rolls online games)
const AUTO_ROLL_DELAY = 800;

const GameControllerContext = createContext(null);

// Local games run the turn flow in the browser
function useLocalTurnFlow(enabled) {
  const { state, actions } = useGameState();
  const { phase, currentPlayer } = state.turn;
  const { validMoves } = state.ui;

  useEffect(() => {
    if (!enabled) return;

    // Offer moves after a roll or move, hand over finished turns, pass unusable rolls
    const needsMoves = phase === TURN_PHASES.SELECT_PIN && validMoves.length === 0;
    if (needsMoves || phase === TURN_PHASES.NEXT_TURN) {
      actions.resolveTurn();
    } else if (phase === TURN_PHASES.NO_MOVES) {
      const timer = setTimeout(actions.passTurn, NO_MOVES_DELAY);
      return () => clearTimeout(timer);
    } else if (phase === TURN_PHASES.ROLL_DICE) {
      const timer = setTimeout(actions.rollDice, AUTO_ROLL_DELAY);
      return () => clearTimeout(timer);
    }
  }, [enabled, phase, currentPlayer, validMoves, actions]);
}

// Online games mirror the server's state
function useServerSync(enabled) {
  const { actions } = useGameState();
  const { serverGameState, validMoves } = useMultiplayer();

  useEffect(() => {
    if (enabled && serverGameState) actions.syncState(serverGameState);
  }, [enabled, serverGameState, actions]);

  useEffect(() => {
    if (enabled && validMoves.length > 0) actions.setValidMoves(validMoves);
  }, [enabled, validMoves, actions]);
}

// Gives game components one API for local and online play.
// mode: 'local' (hot-seat demo) | 'online' (server-driven)
export function GameControllerProvider({ mode, children }) {
  const isOnline = mode === 'online';
  const { state, actions } = useGameState();
  const multiplayer = useMultiplayer();

  useLocalTurnFlow(!isOnline);
  useServerSync(isOnline);

  const localPlayerId = isOnline ? multiplayer.localPlayerId : null;
  const isMyTurn = !isOnline || localPlayerId === state.turn.currentPlayer;
  const { validMoves } = state.ui;

  const value = useMemo(() => ({
    isOnline,
    localPlayerId,
    isMyTurn,

    rollDice: () => (isOnline ? multiplayer.rollDice() : actions.rollDice()),

    selectPin: (pinId) => {
      if (isOnline) multiplayer.selectPin(pinId);
      actions.selectPin(pinId);
    },

    executeMove: (move) => {
      if (!isOnline) {
        actions.executeMove(move);
        return;
      }
      // The server identifies moves by their index in its list of valid moves. Match by
      // content: the list is replaced by equal copies whenever the server resends it.
      const moveIndex = validMoves.findIndex(m =>
        m.pinId === move.pinId &&
        m.toLocation === move.toLocation &&
        m.toPosition === move.toPosition &&
        m.diceUsed[0] === move.diceUsed[0]
      );
      if (moveIndex !== -1) multiplayer.executeMove(moveIndex);
    }
  }), [isOnline, localPlayerId, isMyTurn, validMoves, actions, multiplayer]);

  return (
    <GameControllerContext.Provider value={value}>
      {children}
    </GameControllerContext.Provider>
  );
}

export const useGameController = () => {
  const context = useContext(GameControllerContext);
  if (!context) {
    throw new Error('useGameController must be used within a GameControllerProvider');
  }
  return context;
};
