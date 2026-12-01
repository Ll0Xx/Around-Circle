import { randomUUID } from 'node:crypto';
import { ServerGameEngine } from './ServerGameEngine.js';
import { S2C, ROOM_STATES, TURN_PHASES, BOARD_CONFIG, DEFAULT_RULES, normalizeRules } from 'around-circle-shared';

const RECONNECT_TIMEOUT = 60_000;  // 60 seconds
const TURN_TIMEOUT = 30_000;       // 30 seconds for disconnected players
const NO_MOVES_DELAY = 1_500;      // pause before passing an unusable roll
const AUTO_ROLL_DELAY = 800;       // pause at the start of a turn before the dice roll themselves
const MAX_NAME_LENGTH = 20;

export class GameRoom {
  constructor(code) {
    this.code = code;
    this.state = ROOM_STATES.LOBBY;
    this.players = new Map(); // socketId -> { socket, playerId, name, connected, reconnectToken }
    this.playerIdToSocket = new Map(); // playerId -> socketId
    this.hostSocketId = null;
    this.gameState = null;
    this.rules = { ...DEFAULT_RULES }; // optional rules the host picks before the game
    this.reconnectTimers = new Map();
    this.turnTimer = null;
    this.turnTimerPlayer = null;
    this.autoRollTimer = null;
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

    if (this.playerCount >= BOARD_CONFIG.MAX_PLAYERS) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Room is full' });
      return null;
    }

    // Reuse ids freed by players who left, so every id maps to a board seat
    let playerId = 1;
    while (this.playerIdToSocket.has(playerId)) playerId++;

    const playerInfo = {
      socket,
      playerId,
      name: String(playerName ?? '').trim().slice(0, MAX_NAME_LENGTH) || `Player ${playerId}`,
      connected: true,
      reconnectToken: randomUUID()
    };

    this.players.set(socket.id, playerInfo);
    this.playerIdToSocket.set(playerId, socket.id);

    if (this.playerCount === 1) {
      this.hostSocketId = socket.id;
    }

    socket.join(this.code);
    this.lastActivity = Date.now();

    this._sendJoined(playerInfo);
    this._broadcastRoomUpdate();

    return playerId;
  }

  // Remove a player. Mid-game a dropped connection keeps the seat open for a reconnect,
  // while leaving on purpose (forfeit) gives it up right away.
  removePlayer(socket, { forfeit = false } = {}) {
    const player = this.players.get(socket.id);
    if (!player) return;

    if (this.state === ROOM_STATES.PLAYING && forfeit) {
      socket.leave(this.code);
      this._forfeitPlayer(player.playerId);
    } else if (this.state === ROOM_STATES.PLAYING) {
      // Mark as disconnected, start reconnect timer
      player.connected = false;
      player.socket = null;

      this._broadcastToAll(S2C.GAME_PLAYER_DISCONNECTED, {
        playerId: player.playerId,
        name: player.name
      });

      const timer = setTimeout(() => {
        this._forfeitPlayer(player.playerId);
      }, RECONNECT_TIMEOUT);
      this.reconnectTimers.set(player.playerId, timer);

      this._updateTurnTimer();
      this._scheduleAutoRoll();
      this._broadcastRoomUpdate();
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

  // Handle reconnection of a disconnected player, identified by the token sent on join
  reconnectPlayer(socket, reconnectToken) {
    const player = reconnectToken
      ? [...this.players.values()].find(p => p.reconnectToken === reconnectToken)
      : null;

    if (!player || player.connected) {
      socket.emit(S2C.ROOM_RECONNECT_FAILED, { message: 'Cannot reconnect' });
      return false;
    }

    const { playerId } = player;
    clearTimeout(this.reconnectTimers.get(playerId));
    this.reconnectTimers.delete(playerId);

    // Update socket mapping
    const oldSocketId = this.playerIdToSocket.get(playerId);
    this.players.delete(oldSocketId);
    player.socket = socket;
    player.connected = true;
    this.players.set(socket.id, player);
    this.playerIdToSocket.set(playerId, socket.id);
    if (this.hostSocketId === oldSocketId) {
      this.hostSocketId = socket.id;
    }

    socket.join(this.code);
    this._sendJoined(player);

    if (this.gameState) {
      socket.emit(S2C.GAME_STATE, {
        state: ServerGameEngine.getStateForClient(this.gameState, playerId)
      });
    }

    this._updateTurnTimer();
    this._scheduleAutoRoll();
    this._broadcastRoomUpdate();
    this.lastActivity = Date.now();
    return true;
  }

  // Host changes the optional rules while the room is still in the lobby
  setRules(socket, rules) {
    if (socket.id !== this.hostSocketId) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Only the host can change the rules' });
      return;
    }
    if (this.state !== ROOM_STATES.LOBBY) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Rules can only change before the game starts' });
      return;
    }

    this.rules = normalizeRules(rules);
    this.lastActivity = Date.now();
    this._broadcastRoomUpdate();
  }

  // Start the game
  startGame(socket) {
    if (socket.id !== this.hostSocketId) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Only the host can start the game' });
      return;
    }

    if (this.playerCount < BOARD_CONFIG.MIN_PLAYERS) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Need at least 2 players' });
      return;
    }

    // Seat players in join order; 2-player games sit diagonally ([1, 4] instead of [1, 2])
    const seats = this.playerCount === 2
      ? [1, 4]
      : Array.from({ length: this.playerCount }, (_, i) => i + 1);

    this.playerIdToSocket.clear();
    [...this.players.values()].forEach((playerInfo, i) => {
      const changed = playerInfo.playerId !== seats[i];
      playerInfo.playerId = seats[i];
      this.playerIdToSocket.set(seats[i], playerInfo.socket.id);
      if (changed) this._sendJoined(playerInfo);
    });

    this.state = ROOM_STATES.PLAYING;
    this.gameState = ServerGameEngine.createGame(seats, this.rules);
    this.lastActivity = Date.now();

    // Broadcast game started with initial state
    this._broadcastGameState(S2C.GAME_STARTED);
    this._scheduleAutoRoll();
  }

  // Handle dice roll request. Turns roll by themselves (see _scheduleAutoRoll); a request
  // only rolls sooner.
  handleRollDice(socket) {
    const player = this._getActivePlayer(socket);
    if (!player) return;

    if (this.gameState.turn.phase !== TURN_PHASES.ROLL_DICE) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Cannot roll dice now' });
      return;
    }

    this._rollDice();
  }

  _rollDice() {
    this._clearAutoRollTimer();
    const { state: newState, values } = ServerGameEngine.rollDice(this.gameState);
    this.gameState = newState;
    this._broadcastToAll(S2C.GAME_DICE_ROLLED, { values });

    // Give players a moment to see an unusable roll before the turn passes
    this._resolveTurn({ passDelay: NO_MOVES_DELAY });
    this.lastActivity = Date.now();
  }

  // Handle pin selection - filter moves for that pin
  handleSelectPin(socket, pinId) {
    const player = this._getActivePlayer(socket);
    if (!player) return;

    const { validMoves } = this.gameState.ui;
    socket.emit(S2C.GAME_VALID_MOVES, {
      moves: validMoves,
      pinMoves: validMoves.filter(m => m.pinId === pinId),
      selectedPin: pinId
    });
  }

  // Handle move execution - client sends moveIndex
  handleExecuteMove(socket, moveIndex) {
    const player = this._getActivePlayer(socket);
    if (!player) return;

    // Moves only exist while the player is choosing one, so stale indices are rejected
    const { validMoves } = this.gameState.ui;
    if (typeof moveIndex !== 'number' || moveIndex < 0 || moveIndex >= validMoves.length) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Invalid move' });
      return;
    }

    const move = validMoves[moveIndex];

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

    this._resolveTurn();
    this.lastActivity = Date.now();
  }

  // Returns the sender's player info if it is their turn in a running game
  _getActivePlayer(socket) {
    const player = this.players.get(socket.id);
    if (!player || !this.gameState) return null;

    if (this.gameState.turn.currentPlayer !== player.playerId) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Not your turn' });
      return null;
    }
    return player;
  }

  // After a roll or a move: offer the next moves, or move the game on.
  // An unusable roll is passed after `passDelay` ms (immediately if 0).
  _resolveTurn({ passDelay = 0 } = {}) {
    this.gameState = ServerGameEngine.resolveTurn(this.gameState);
    const { phase, currentPlayer } = this.gameState.turn;

    if (phase === TURN_PHASES.NO_MOVES) {
      if (!passDelay) {
        this._passTurn();
        return;
      }
      this._broadcastToAll(S2C.GAME_NO_MOVES, { playerId: currentPlayer });
      this._broadcastGameState(S2C.GAME_STATE);
      setTimeout(() => {
        // The turn may have moved on meanwhile (forfeit / turn timeout)
        if (this.gameState?.turn.phase === TURN_PHASES.NO_MOVES) {
          this._passTurn();
        }
      }, passDelay);
      return;
    }

    if (phase === TURN_PHASES.SELECT_PIN) {
      this._emitToPlayer(currentPlayer, S2C.GAME_VALID_MOVES, {
        moves: this.gameState.ui.validMoves
      });
      this._broadcastGameState(S2C.GAME_STATE);
      return;
    }

    // Turn handed to the next player, or double 6s earned another roll
    this._turnChanged();
  }

  _passTurn() {
    this.gameState = ServerGameEngine.passTurn(this.gameState);
    this._turnChanged();
  }

  _emitToPlayer(playerId, event, data) {
    const playerInfo = this.players.get(this.playerIdToSocket.get(playerId));
    if (playerInfo && playerInfo.socket) {
      playerInfo.socket.emit(event, data);
    }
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
      playerCount: this.playerCount,
      rules: this.rules
    });
  }

  // Tell a player which seat they have and how to reclaim it after a disconnect
  _sendJoined(playerInfo) {
    playerInfo.socket.emit(S2C.ROOM_JOINED, {
      roomCode: this.code,
      playerId: playerInfo.playerId,
      isHost: playerInfo.socket.id === this.hostSocketId,
      reconnectToken: playerInfo.reconnectToken
    });
  }

  _turnChanged() {
    this._broadcastGameState(S2C.GAME_TURN_CHANGED);
    this._updateTurnTimer();
    this._scheduleAutoRoll();
  }

  // Roll for the current player shortly after their turn starts, so everyone first sees whose
  // turn it is. Disconnected players are left to the turn timeout instead.
  _scheduleAutoRoll() {
    this._clearAutoRollTimer();
    const { phase, currentPlayer } = this.gameState?.turn ?? {};
    const current = this.players.get(this.playerIdToSocket.get(currentPlayer));
    if (this.state !== ROOM_STATES.PLAYING || phase !== TURN_PHASES.ROLL_DICE || !current?.connected) return;

    this.autoRollTimer = setTimeout(() => {
      this.autoRollTimer = null;
      if (this.state === ROOM_STATES.PLAYING && this.gameState.turn.phase === TURN_PHASES.ROLL_DICE) {
        this._rollDice();
      }
    }, AUTO_ROLL_DELAY);
  }

  _clearAutoRollTimer() {
    if (this.autoRollTimer) {
      clearTimeout(this.autoRollTimer);
      this.autoRollTimer = null;
    }
  }

  // Skip the current player's turn if they stay disconnected for TURN_TIMEOUT
  _updateTurnTimer() {
    const skippedPlayer = this.gameState?.turn.currentPlayer;
    const current = this.players.get(this.playerIdToSocket.get(skippedPlayer));
    const shouldRun = this.state === ROOM_STATES.PLAYING && !current?.connected;

    // Keep a running countdown when someone else (dis)connects
    if (shouldRun && this.turnTimer && this.turnTimerPlayer === skippedPlayer) return;
    this._clearTurnTimer();
    if (!shouldRun) return;

    this.turnTimerPlayer = skippedPlayer;
    this.turnTimer = setTimeout(() => {
      this.turnTimer = null;
      const { phase, currentPlayer } = this.gameState.turn;
      // NO_MOVES passes on its own; anything else means the turn already moved on
      if (currentPlayer === skippedPlayer &&
          (phase === TURN_PHASES.ROLL_DICE || phase === TURN_PHASES.SELECT_PIN)) {
        this.gameState = ServerGameEngine.advanceTurn(this.gameState);
        this._turnChanged();
      }
    }, TURN_TIMEOUT);
  }

  // Forfeit a player who didn't reconnect
  _forfeitPlayer(playerId) {
    if (!this.gameState) return;

    const previousPlayer = this.gameState.turn.currentPlayer;
    this.gameState = ServerGameEngine.forfeitPlayer(this.gameState, playerId);

    // Remove from room
    const socketId = this.playerIdToSocket.get(playerId);
    if (socketId) {
      this.players.delete(socketId);
      this.playerIdToSocket.delete(playerId);
    }
    this.reconnectTimers.delete(playerId);

    if (this.gameState.result.isGameOver) {
      // Last remaining player wins
      this.state = ROOM_STATES.FINISHED;
      this._broadcastToAll(S2C.GAME_OVER, {
        winner: this.gameState.result.winner,
        rankings: this.gameState.result.rankings
      });
      this._broadcastGameState(S2C.GAME_STATE);
      this._clearTimers();
    } else if (this.gameState.turn.currentPlayer !== previousPlayer) {
      this._turnChanged();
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
    this._clearAutoRollTimer();
    for (const timer of this.reconnectTimers.values()) {
      clearTimeout(timer);
    }
    this.reconnectTimers.clear();
  }

  destroy() {
    this._clearTimers();
  }
}
