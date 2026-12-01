import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import socketManager from '../network/SocketManager';
import { C2S, S2C, ROOM_STATES, DEFAULT_RULES } from 'around-circle-shared';

const MultiplayerContext = createContext(null);

// Seat in the current room, kept per browser tab so a dropped connection or reload can rejoin
const SESSION_KEY = 'around-circle:session';

const loadSession = () => {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
};

const saveSession = (session) => {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage unavailable (private mode etc.) - reconnecting just won't survive a reload
  }
};

export const MultiplayerProvider = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [roomCode, setRoomCode] = useState(null);
  const [localPlayerId, setLocalPlayerId] = useState(null);
  const [isHost, setIsHost] = useState(false);
  const [players, setPlayers] = useState([]);
  const [roomState, setRoomState] = useState(null); // LOBBY | PLAYING | FINISHED
  const [rules, setRulesState] = useState(DEFAULT_RULES); // optional rules the host picked
  const [error, setError] = useState(null);

  // Game state from server
  const [serverGameState, setServerGameState] = useState(null);
  const [validMoves, setValidMoves] = useState([]);
  const [lastMoveExecuted, setLastMoveExecuted] = useState(null);
  const [diceRolled, setDiceRolled] = useState(null);
  const [gameOverData, setGameOverData] = useState(null);
  const [noMovesData, setNoMovesData] = useState(null);
  const [disconnectedPlayer, setDisconnectedPlayer] = useState(null);

  const listenersAttached = useRef(false);

  const resetRoomState = useCallback(() => {
    saveSession(null);
    setRoomCode(null);
    setLocalPlayerId(null);
    setIsHost(false);
    setPlayers([]);
    setRoomState(null);
    setRulesState(DEFAULT_RULES);
    setServerGameState(null);
    setValidMoves([]);
    setGameOverData(null);
  }, []);

  // Connect and set up listeners
  const connectToServer = useCallback(() => {
    const socket = socketManager.connect();

    if (listenersAttached.current) return;
    listenersAttached.current = true;

    socket.on('connect', () => {
      setIsConnected(true);
      // Every (re)connect gets a new socket id - reclaim our seat if we had one
      const session = loadSession();
      if (session) {
        socket.emit(C2S.ROOM_JOIN, { roomCode: session.roomCode, reconnectToken: session.reconnectToken });
      }
    });
    socket.on('disconnect', () => setIsConnected(false));

    // Room events
    socket.on(S2C.ROOM_JOINED, ({ roomCode: code, playerId, isHost: host, reconnectToken }) => {
      saveSession({ roomCode: code, reconnectToken });
      setRoomCode(code);
      setLocalPlayerId(playerId);
      setIsHost(host);
      setError(null);
    });

    // Seat is gone (lobby left on disconnect, forfeited, or room closed)
    socket.on(S2C.ROOM_RECONNECT_FAILED, resetRoomState);

    socket.on(S2C.ROOM_UPDATED, ({ roomCode: code, roomState: rs, players: pl, rules: roomRules }) => {
      setRoomCode(code);
      setRoomState(rs);
      setPlayers(pl);
      if (roomRules) setRulesState(roomRules);
    });

    socket.on(S2C.ROOM_ERROR, ({ message }) => {
      setError(message);
      setTimeout(() => setError(null), 3000);
    });

    // Game events
    socket.on(S2C.GAME_STARTED, ({ state }) => {
      setRoomState(ROOM_STATES.PLAYING);
      setServerGameState(state);
    });

    socket.on(S2C.GAME_STATE, ({ state }) => {
      setServerGameState(state);
    });

    socket.on(S2C.GAME_DICE_ROLLED, ({ values }) => {
      setDiceRolled(values);
    });

    socket.on(S2C.GAME_VALID_MOVES, ({ moves, pinMoves, selectedPin }) => {
      setValidMoves(moves);
    });

    socket.on(S2C.GAME_MOVE_EXECUTED, ({ move, moveIndex }) => {
      setLastMoveExecuted({ move, moveIndex, timestamp: Date.now() });
    });

    socket.on(S2C.GAME_TURN_CHANGED, ({ state }) => {
      setServerGameState(state);
      setValidMoves([]);
      setDiceRolled(null);
    });

    socket.on(S2C.GAME_NO_MOVES, ({ playerId }) => {
      setNoMovesData({ playerId, timestamp: Date.now() });
    });

    socket.on(S2C.GAME_OVER, ({ winner, rankings }) => {
      setGameOverData({ winner, rankings });
    });

    socket.on(S2C.GAME_PLAYER_DISCONNECTED, ({ playerId, name }) => {
      setDisconnectedPlayer({ playerId, name, timestamp: Date.now() });
    });
  }, [resetRoomState]);

  // Rejoin a game this tab was part of before a reload
  useEffect(() => {
    if (loadSession()) connectToServer();
  }, [connectToServer]);

  // Room actions
  const createRoom = useCallback((playerName) => {
    connectToServer();
    socketManager.emit(C2S.ROOM_CREATE, { playerName });
  }, [connectToServer]);

  const joinRoom = useCallback((code, playerName) => {
    connectToServer();
    socketManager.emit(C2S.ROOM_JOIN, { roomCode: code, playerName });
  }, [connectToServer]);

  const leaveRoom = useCallback(() => {
    socketManager.emit(C2S.ROOM_LEAVE);
    resetRoomState();
  }, [resetRoomState]);

  const startGame = useCallback(() => {
    socketManager.emit(C2S.GAME_START);
  }, []);

  // Host only, before the game starts; the server confirms with a room update
  const setRules = useCallback((nextRules) => {
    socketManager.emit(C2S.ROOM_SET_RULES, nextRules);
  }, []);

  // Game actions
  const rollDice = useCallback(() => {
    socketManager.emit(C2S.GAME_ROLL_DICE);
  }, []);

  const selectPin = useCallback((pinId) => {
    socketManager.emit(C2S.GAME_SELECT_PIN, { pinId });
  }, []);

  const executeMove = useCallback((moveIndex) => {
    socketManager.emit(C2S.GAME_EXECUTE_MOVE, { moveIndex });
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      socketManager.disconnect();
      listenersAttached.current = false;
    };
  }, []);

  const value = useMemo(() => ({
    // Connection state
    isConnected,
    roomCode,
    localPlayerId,
    isHost,
    players,
    roomState,
    rules,
    error,

    // Game state from server
    serverGameState,
    validMoves,
    lastMoveExecuted,
    diceRolled,
    gameOverData,
    noMovesData,
    disconnectedPlayer,

    // Room actions
    connect: connectToServer,
    createRoom,
    joinRoom,
    leaveRoom,
    startGame,
    setRules,

    // Game actions
    rollDice,
    selectPin,
    executeMove,
  }), [
    isConnected, roomCode, localPlayerId, isHost, players, roomState, rules, error,
    serverGameState, validMoves, lastMoveExecuted, diceRolled, gameOverData, noMovesData, disconnectedPlayer,
    connectToServer, createRoom, joinRoom, leaveRoom, startGame, setRules,
    rollDice, selectPin, executeMove
  ]);

  return (
    <MultiplayerContext.Provider value={value}>
      {children}
    </MultiplayerContext.Provider>
  );
};

export const useMultiplayer = () => {
  const context = useContext(MultiplayerContext);
  if (!context) {
    throw new Error('useMultiplayer must be used within a MultiplayerProvider');
  }
  return context;
};
