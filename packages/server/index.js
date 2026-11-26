import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { GameRoom } from './GameRoom.js';
import { generateRoomCode, releaseRoomCode } from './roomCodes.js';
import { C2S, S2C, ROOM_STATES } from 'around-circle-shared';

const PORT = process.env.PORT || 3001;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',')
  : ['http://localhost:3000', 'http://127.0.0.1:3000'];

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST']
  }
});

// Room storage
const rooms = new Map();         // roomCode -> GameRoom
const socketToRoom = new Map();  // socketId -> roomCode

// Health check endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    rooms: rooms.size,
    connections: io.engine.clientsCount
  });
});

// Socket.IO connection handler
io.on('connection', (socket) => {
  console.log(`[connect] ${socket.id}`);

  // Create room
  socket.on(C2S.ROOM_CREATE, ({ playerName } = {}) => {
    // Leave any existing room first
    leaveCurrentRoom(socket);

    const code = generateRoomCode();
    const room = new GameRoom(code);
    rooms.set(code, room);
    socketToRoom.set(socket.id, code);

    room.addPlayer(socket, playerName);
    console.log(`[room:create] ${socket.id} created room ${code}`);
  });

  // Join room
  socket.on(C2S.ROOM_JOIN, ({ roomCode, playerName, reconnectPlayerId } = {}) => {
    const code = (roomCode || '').toUpperCase().trim();
    const room = rooms.get(code);

    if (!room) {
      socket.emit(S2C.ROOM_ERROR, { message: 'Room not found' });
      return;
    }

    // Reconnection attempt
    if (reconnectPlayerId) {
      const success = room.reconnectPlayer(socket, reconnectPlayerId);
      if (success) {
        leaveCurrentRoom(socket); // leave old room mapping
        socketToRoom.set(socket.id, code);
        console.log(`[room:reconnect] ${socket.id} reconnected to ${code} as player ${reconnectPlayerId}`);
      }
      return;
    }

    // Leave any existing room
    leaveCurrentRoom(socket);

    socketToRoom.set(socket.id, code);
    room.addPlayer(socket, playerName);
    console.log(`[room:join] ${socket.id} joined room ${code}`);
  });

  // Leave room
  socket.on(C2S.ROOM_LEAVE, () => {
    leaveCurrentRoom(socket);
  });

  // Start game
  socket.on(C2S.GAME_START, () => {
    const room = getRoomForSocket(socket);
    if (room) {
      room.startGame(socket);
      console.log(`[game:start] Room ${room.code}`);
    }
  });

  // Roll dice
  socket.on(C2S.GAME_ROLL_DICE, () => {
    const room = getRoomForSocket(socket);
    if (room) {
      room.handleRollDice(socket);
    }
  });

  // Select pin
  socket.on(C2S.GAME_SELECT_PIN, ({ pinId } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) {
      room.handleSelectPin(socket, pinId);
    }
  });

  // Execute move
  socket.on(C2S.GAME_EXECUTE_MOVE, ({ moveIndex } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) {
      room.handleExecuteMove(socket, moveIndex);
    }
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log(`[disconnect] ${socket.id}`);
    const roomCode = socketToRoom.get(socket.id);
    if (roomCode) {
      const room = rooms.get(roomCode);
      if (room) {
        room.removePlayer(socket);
      }
      socketToRoom.delete(socket.id);
    }
  });
});

// Helper: get room for a socket
function getRoomForSocket(socket) {
  const code = socketToRoom.get(socket.id);
  if (!code) {
    socket.emit(S2C.ROOM_ERROR, { message: 'Not in a room' });
    return null;
  }
  const room = rooms.get(code);
  if (!room) {
    socket.emit(S2C.ROOM_ERROR, { message: 'Room not found' });
    socketToRoom.delete(socket.id);
    return null;
  }
  return room;
}

// Helper: leave current room
function leaveCurrentRoom(socket) {
  const code = socketToRoom.get(socket.id);
  if (!code) return;

  const room = rooms.get(code);
  if (room) {
    room.removePlayer(socket);

    // Clean up empty lobby rooms
    if (room.isEmpty && room.state === ROOM_STATES.LOBBY) {
      room.destroy();
      rooms.delete(code);
      releaseRoomCode(code);
      console.log(`[room:cleanup] Removed empty room ${code}`);
    }
  }

  socket.leave(code);
  socketToRoom.delete(socket.id);
}

// Periodic cleanup of stale rooms
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const emptyTimeout = 5 * 60 * 1000;   // 5 min for empty rooms
    const finishedTimeout = 10 * 60 * 1000; // 10 min for finished games

    const isStale =
      (room.isEmpty && now - room.lastActivity > emptyTimeout) ||
      (room.state === ROOM_STATES.FINISHED && now - room.lastActivity > finishedTimeout);

    if (isStale) {
      room.destroy();
      rooms.delete(code);
      releaseRoomCode(code);
      console.log(`[cleanup] Removed stale room ${code}`);
    }
  }
}, 60_000); // Check every minute

httpServer.listen(PORT, () => {
  console.log(`Around Circle game server listening on port ${PORT}`);
});
