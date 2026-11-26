import { GameRoom } from '../GameRoom.js';

let socketSeq = 0;

// Minimal stand-in for a socket.io socket that records everything emitted to it
export const makeSocket = () => ({
  id: `socket-${++socketSeq}`,
  events: [],
  emit(event, data) { this.events.push([event, data]); },
  join() {},
  leave() {}
});

export const eventsOf = (socket, event) => socket.events.filter(([e]) => e === event).map(([, d]) => d);
export const lastEvent = (socket, event) => eventsOf(socket, event).at(-1);

// Room with `count` players in the lobby; the first socket is the host
export const lobby = (count) => {
  const room = new GameRoom('TEST');
  const sockets = Array.from({ length: count }, makeSocket);
  sockets.forEach((s, i) => room.addPlayer(s, `P${i + 1}`));
  return { room, sockets };
};

// Started game plus helpers to address players by seat
export const startedGame = (count) => {
  const { room, sockets } = lobby(count);
  room.startGame(sockets[0]);
  const bySeat = (playerId) => sockets.find(s => s.id === room.playerIdToSocket.get(playerId));
  const tokenOf = (socket) => lastEvent(socket, 'room:joined').reconnectToken;
  return { room, sockets, bySeat, tokenOf };
};

// Deterministic Math.random replacement (mulberry32) so random games are reproducible
export const seededRandom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
