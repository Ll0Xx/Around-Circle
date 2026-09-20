import { ServerGameEngine } from './ServerGameEngine.js';
import { S2C } from './protocol.js';
import { TURN_PHASES } from 'around-circle-shared';

const ROOM_STATES = {
  LOBBY: 'LOBBY',
  PLAYING: 'PLAYING',
  FINISHED: 'FINISHED'
};

const RECONNECT_TIMEOUT = 60_000;  // 60 seconds
const TURN_TIMEOUT = 30_000;       // 30 seconds for disconnected players

export class GameRoom {
  constructor(code) {
    this.code = code;
    this.state = ROOM_STATES.LOBBY;
    this.players = new Map(); // socketId -> { socket, playerId, name, connected }
    this.playerIdToSocket = new Map(); // playerId -> socketId
    this.nextPlayerId = 1;
    this.hostSocketId = null;
    this.gameState = null;
    this.validMoves = []; // server-side valid moves for current turn
    this.reconnectTimers = new Map();
    this.turnTimer = null;
    this.createdAt = Date.now();
    this.lastActivity = Date.now();
  }

  get playerCount() {
    return this.players.size;
  }

  get isEmpty() {
    // Room is empty if all players disconnected
    for (const p of this.players.values()) {
      if (p.connected) return false;
    }
    return this.players.size === 0 || (this.state !== ROOM_STATES.PLAYING);
  }

  // Add a player to the room
  addPlayer(socket, playerName) {
    if (this.state !== ROOM_STATES.LOBBY) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Game already in progress' });
      return null;
    }

    if (this.playerCount >= 4) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Room is full' });
      return null;
    }

    const playerId = this.nextPlayerId++;
    const playerInfo = {
      socket,
      playerId,
      name: playerName || `Player ${playerId}`,
      connected: true
    };

    this.players.set(socket.id, playerInfo);
    this.playerIdToSocket.set(playerId, socket.id);

    if (this.playerCount === 1) {
      this.hostSocketId = socket.id;
    }

    socket.join(this.code);
    this.lastActivity = Date.now();

    // Notify the joining player
    socket.emit(S2C.ROOM_JOINED, {
      roomCode: this.code,
      playerId,
      isHost: socket.id === this.hostSocketId
    });

    // Notify all players of room update
    this._broadcastRoomUpdate();

    return playerId;
  }

  // Remove a player (leave or permanent disconnect)
  removePlayer(socket) {
    const player = this.players.get(socket.id);
    if (!player) return;

    if (this.state === ROOM_STATES.PLAYING) {
      // Mark as disconnected, start reconnect timer
      player.connected = false;
      player.socket = null;

      this._broadcastToAll(S2C.GAME_PLAYER_DISCONNECTED, {
        playerId: player.playerId,
        name: player.name
      });

      // Start reconnect timer
      const timer = setTimeout(() => {
        this._forfeitPlayer(player.playerId);
      }, RECONNECT_TIMEOUT);
      this.reconnectTimers.set(player.playerId, timer);

      // If it's this player's turn, start turn timeout
      if (this.gameState && this.gameState.turn.currentPlayer === player.playerId) {
        this._startTurnTimeout();
      }
    } else {
      // In lobby, just remove the player
      this.players.delete(socket.id);
      this.playerIdToSocket.delete(player.playerId);
      socket.leave(this.code);

      // Reassign host if needed
      if (socket.id === this.hostSocketId && this.players.size > 0) {
        const [newHostId] = this.players.keys();
        this.hostSocketId = newHostId;
      }

      this._broadcastRoomUpdate();
    }

    this.lastActivity = Date.now();
  }

  // Handle reconnection
  reconnectPlayer(socket, playerId) {
    const oldSocketId = this.playerIdToSocket.get(playerId);
    const player = oldSocketId ? this.players.get(oldSocketId) : null;

    if (!player || player.connected) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Cannot reconnect' });
      return false;
    }

    // Clear reconnect timer
    const timer = this.reconnectTimers.get(playerId);
    if (timer) {
      clearTimeout(timer);
      this.reconnectTimers.delete(playerId);
    }

    // Update socket mapping
    this.players.delete(oldSocketId);
    player.socket = socket;
    player.connected = true;
    this.players.set(socket.id, player);
    this.playerIdToSocket.set(playerId, socket.id);

    socket.join(this.code);

    // Send current state
    socket.emit(S2C.ROOM_JOINED, {
      roomCode: this.code,
      playerId,
      isHost: socket.id === this.hostSocketId
    });

    if (this.gameState) {
      socket.emit(S2C.GAME_STATE, {
        state: ServerGameEngine.getStateForClient(this.gameState, playerId)
      });
    }

    this._broadcastRoomUpdate();
    this.lastActivity = Date.now();
    return true;
  }

  // Start the game
  startGame(socket) {
    if (socket.id !== this.hostSocketId) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Only the host can start the game' });
      return;
    }

    if (this.playerCount < 2) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Need at least 2 players' });
      return;
    }

    // For 2-player games, assign diagonal positions [1, 4] instead of [1, 2]
    let playerIds;
    if (this.playerCount === 2) {
      const sorted = [...this.players.values()].sort((a, b) => a.playerId - b.playerId);
      playerIds = [1, 4];
      sorted.forEach((playerInfo, i) => {
        const oldId = playerInfo.playerId;
        const newId = playerIds[i];
        if (oldId !== newId) {
          playerInfo.playerId = newId;
          this.playerIdToSocket.delete(oldId);
          this.playerIdToSocket.set(newId, playerInfo.socket.id);
          // Notify this player of their new ID
          playerInfo.socket.emit(S2C.ROOM_JOINED, {
            roomCode: this.code,
            playerId: newId,
            isHost: playerInfo.socket.id === this.hostSocketId
          });
        }
      });
    } else {
      playerIds = Array.from({ length: this.playerCount }, (_, i) => i + 1);
    }

    this.state = ROOM_STATES.PLAYING;
    this.gameState = ServerGameEngine.createGame(playerIds);
    this.lastActivity = Date.now();

    // Broadcast game started with initial state
    this._broadcastGameState(S2C.GAME_STARTED);
  }

  // Handle dice roll request
  handleRollDice(socket) {
    const player = this.players.get(socket.id);
    if (!player || !this.gameState) return;

    // Validate it's this player's turn and correct phase
    if (this.gameState.turn.currentPlayer !== player.playerId) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Not your turn' });
      return;
    }

    if (this.gameState.turn.phase !== TURN_PHASES.ROLL_DICE) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Cannot roll dice now' });
      return;
    }

    // Roll dice server-side
    const { state: newState, values } = ServerGameEngine.rollDice(this.gameState);
    this.gameState = newState;

    // Compute valid moves
    this.validMoves = ServerGameEngine.getValidMoves(this.gameState);

    // Broadcast dice roll to all
    this._broadcastToAll(S2C.GAME_DICE_ROLLED, { values });

    if (this.validMoves.length === 0) {
      // No valid moves - handle auto-skip
      this._broadcastToAll(S2C.GAME_NO_MOVES, {
        playerId: player.playerId
      });

      setTimeout(() => {
        if (this.gameState.turn.grantExtraRoll) {
          // Double 6s grant extra roll even with no moves
          this.gameState = ServerGameEngine.setPhase(this.gameState, TURN_PHASES.ROLL_DICE);
          this.gameState = {
            ...this.gameState,
            turn: { ...this.gameState.turn, grantExtraRoll: false }
          };
        } else {
          this.gameState = ServerGameEngine.advanceTurn(this.gameState);
        }
        this._broadcastGameState(S2C.GAME_TURN_CHANGED);
      }, 1500);
    } else {
      // Send valid moves ONLY to the active player
      const activeSocketId = this.playerIdToSocket.get(player.playerId);
      const activePlayer = this.players.get(activeSocketId);
      if (activePlayer && activePlayer.socket) {
        activePlayer.socket.emit(S2C.GAME_VALID_MOVES, {
          moves: this.validMoves
        });
      }

      // Send state to all
      this._broadcastGameState(S2C.GAME_STATE);
    }

    this.lastActivity = Date.now();
  }

  // Handle pin selection - filter moves for that pin
  handleSelectPin(socket, pinId) {
    const player = this.players.get(socket.id);
    if (!player || !this.gameState) return;

    if (this.gameState.turn.currentPlayer !== player.playerId) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Not your turn' });
      return;
    }

    // Filter moves for the selected pin
    const pinMoves = this.validMoves.filter(m => m.pinId === pinId);
    socket.emit(S2C.GAME_VALID_MOVES, {
      moves: this.validMoves,
      pinMoves,
      selectedPin: pinId
    });
  }

  // Handle move execution - client sends moveIndex
  handleExecuteMove(socket, moveIndex) {
    const player = this.players.get(socket.id);
    if (!player || !this.gameState) return;

    if (this.gameState.turn.currentPlayer !== player.playerId) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Not your turn' });
      return;
    }

    // Validate moveIndex
    if (typeof moveIndex !== 'number' || moveIndex < 0 || moveIndex >= this.validMoves.length) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Invalid move' });
      return;
    }

    const move = this.validMoves[moveIndex];

    // Broadcast the move being executed (so clients can animate)
    this._broadcastToAll(S2C.GAME_MOVE_EXECUTED, {
      move,
      moveIndex
    });

    // Execute on server (skips ANIMATING)
    this.gameState = ServerGameEngine.executeMove(this.gameState, move);

    // Check for game over
    if (this.gameState.result.isGameOver) {
      this.state = ROOM_STATES.FINISHED;
      this._broadcastToAll(S2C.GAME_OVER, {
        winner: this.gameState.result.winner,
        rankings: this.gameState.result.rankings
      });
      this._broadcastGameState(S2C.GAME_STATE);
      this._clearTimers();
      return;
    }

    // Check if more moves remain or turn should advance
    if (this.gameState.turn.phase === TURN_PHASES.SELECT_PIN) {
      // More moves remain - recalculate valid moves
      this.validMoves = ServerGameEngine.getValidMoves(this.gameState);

      if (this.validMoves.length === 0) {
        // No more valid moves with remaining dice
        if (this.gameState.turn.grantExtraRoll) {
          this.gameState = ServerGameEngine.setPhase(this.gameState, TURN_PHASES.ROLL_DICE);
          this.gameState = {
            ...this.gameState,
            turn: { ...this.gameState.turn, grantExtraRoll: false }
          };
          this._broadcastGameState(S2C.GAME_TURN_CHANGED);
        } else {
          this.gameState = ServerGameEngine.advanceTurn(this.gameState);
          this._broadcastGameState(S2C.GAME_TURN_CHANGED);
        }
      } else {
        // Send valid moves to active player
        const activeSocketId = this.playerIdToSocket.get(player.playerId);
        const activePlayerInfo = this.players.get(activeSocketId);
        if (activePlayerInfo && activePlayerInfo.socket) {
          activePlayerInfo.socket.emit(S2C.GAME_VALID_MOVES, {
            moves: this.validMoves
          });
        }
        this._broadcastGameState(S2C.GAME_STATE);
      }
    } else if (this.gameState.turn.phase === TURN_PHASES.ROLL_DICE) {
      // Extra roll granted (double 6s)
      this._broadcastGameState(S2C.GAME_TURN_CHANGED);
    } else if (this.gameState.turn.phase === TURN_PHASES.NEXT_TURN) {
      // Turn ended, advance
      this.gameState = ServerGameEngine.advanceTurn(this.gameState);
      this._broadcastGameState(S2C.GAME_TURN_CHANGED);
    }

    this.lastActivity = Date.now();
  }

  // Broadcast game state to all players (each gets their own filtered view)
  _broadcastGameState(eventName) {
    for (const [, playerInfo] of this.players) {
      if (playerInfo.connected && playerInfo.socket) {
        const clientState = ServerGameEngine.getStateForClient(
          this.gameState,
          playerInfo.playerId
        );
        playerInfo.socket.emit(eventName, { state: clientState });
      }
    }
  }

  // Broadcast a message to all connected players
  _broadcastToAll(event, data) {
    for (const [, playerInfo] of this.players) {
      if (playerInfo.connected && playerInfo.socket) {
        playerInfo.socket.emit(event, data);
      }
    }
  }

  // Broadcast room update (lobby info)
  _broadcastRoomUpdate() {
    const playerList = [];
    for (const [socketId, playerInfo] of this.players) {
      playerList.push({
        playerId: playerInfo.playerId,
        name: playerInfo.name,
        connected: playerInfo.connected,
        isHost: socketId === this.hostSocketId
      });
    }

    this._broadcastToAll(S2C.ROOM_UPDATED, {
      roomCode: this.code,
      roomState: this.state,
      players: playerList,
      playerCount: this.playerCount
    });
  }

  // Start turn timeout for disconnected player
  _startTurnTimeout() {
    this._clearTurnTimer();
    this.turnTimer = setTimeout(() => {
      if (!this.gameState) return;

      // Auto-skip the disconnected player's turn
      if (this.gameState.turn.phase === TURN_PHASES.ROLL_DICE ||
          this.gameState.turn.phase === TURN_PHASES.SELECT_PIN) {
        this.gameState = ServerGameEngine.advanceTurn(this.gameState);
        this._broadcastGameState(S2C.GAME_TURN_CHANGED);
      }
    }, TURN_TIMEOUT);
  }

  // Forfeit a player who didn't reconnect
  _forfeitPlayer(playerId) {
    if (!this.gameState) return;

    // Mark player as inactive
    if (this.gameState.players[playerId]) {
      this.gameState = {
        ...this.gameState,
        players: {
          ...this.gameState.players,
          [playerId]: {
            ...this.gameState.players[playerId],
            isActive: false
          }
        }
      };
    }

    // Remove from room
    const socketId = this.playerIdToSocket.get(playerId);
    if (socketId) {
      this.players.delete(socketId);
      this.playerIdToSocket.delete(playerId);
    }
    this.reconnectTimers.delete(playerId);

    // Check if only one player remains
    const activePlayers = Object.values(this.gameState.players).filter(p => p.isActive);
    if (activePlayers.length <= 1) {
      // Game over - last remaining player wins
      this.state = ROOM_STATES.FINISHED;
      const winner = activePlayers[0]?.id || null;
      if (winner) {
        this._broadcastToAll(S2C.GAME_OVER, { winner, rankings: [winner] });
      }
      this._clearTimers();
      return;
    }

    // If it was the forfeited player's turn, advance
    if (this.gameState.turn.currentPlayer === playerId) {
      this.gameState = ServerGameEngine.advanceTurn(this.gameState);
      this._broadcastGameState(S2C.GAME_TURN_CHANGED);
    }

    this._broadcastRoomUpdate();
  }

  _clearTurnTimer() {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
  }

  _clearTimers() {
    this._clearTurnTimer();
    for (const timer of this.reconnectTimers.values()) {
      clearTimeout(timer);
    }
    this.reconnectTimers.clear();
  }

  destroy() {
    this._clearTimers();
  }
}
