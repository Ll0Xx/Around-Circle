import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { TURN_PHASES, chooseBotMove } from 'around-circle-shared';
import { useGameState } from './GameContext';
import { useMultiplayer } from './MultiplayerContext';

// How long an unusable roll stays on screen before the turn passes (local games)
const NO_MOVES_DELAY = 2000;
// Pause at the start of a turn before the dice roll themselves (local games; the server
// rolls online games)
const AUTO_ROLL_DELAY = 800;
// Pause before a bot makes each move, so its turn can be followed
const BOT_MOVE_DELAY = 700;

const NO_BOTS = [];

const GameControllerContext = createContext(null);

// Local games run the turn flow in the browser, bots included
function useLocalTurnFlow(enabled, bots) {
  const { state, actions } = useGameState();
  const { phase, currentPlayer } = state.turn;
  const { validMoves } = state.ui;
  const stateRef = useRef(state);
  stateRef.current = state;
  const isBotTurn = enabled && bots.includes(currentPlayer);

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

  useEffect(() => {
    if (!isBotTurn || phase !== TURN_PHASES.SELECT_PIN || validMoves.length === 0) return;
    const timer = setTimeout(() => actions.executeMove(chooseBotMove(stateRef.current)), BOT_MOVE_DELAY);
    return () => clearTimeout(timer);
  }, [isBotTurn, phase, validMoves, actions]);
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
// mode: 'local' (in the browser, against bots or hot-seat) | 'online' (server-driven)
// bots: seats the computer plays in local games
export function GameControllerProvider({ mode, bots = NO_BOTS, children }) {
  const isOnline = mode === 'online';
  const { state, actions } = useGameState();
  const multiplayer = useMultiplayer();
  const localBots = isOnline ? NO_BOTS : bots;

  useLocalTurnFlow(!isOnline, localBots);
  useServerSync(isOnline);

  const { currentPlayer } = state.turn;
  const localPlayerId = isOnline ? multiplayer.localPlayerId : null;
  const isMyTurn = isOnline ? localPlayerId === currentPlayer : !localBots.includes(currentPlayer);
  const { validMoves } = state.ui;

  // The camera faces the board from this seat: your own online and against bots,
  // whoever's turn it is when people share one screen
  const humanSeat = Object.keys(state.players).map(Number).find(id => !localBots.includes(id));
  const viewerId = isOnline ? localPlayerId : (localBots.length > 0 ? humanSeat : currentPlayer);

  const value = useMemo(() => ({
    isOnline,
    localPlayerId,
    isMyTurn,
    viewerId,
    isBot: (playerId) => localBots.includes(playerId),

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
  }), [isOnline, localPlayerId, isMyTurn, viewerId, localBots, validMoves, actions, multiplayer]);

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
