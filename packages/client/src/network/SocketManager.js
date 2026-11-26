import { io } from 'socket.io-client';

const SERVER_URL = process.env.REACT_APP_SERVER_URL || 'http://localhost:3001';

class SocketManager {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
  }

  connect() {
    // Reuse the socket while it is still connecting; socket.io handles reconnection itself
    if (this.socket) return this.socket;

    this.socket = io(SERVER_URL, {
      autoConnect: true,
      reconnection: true,
      // Keep trying: a free-tier server can take a minute to wake up
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    this.socket.on('connect', () => {
      console.log('[socket] connected:', this.socket.id);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[socket] disconnected:', reason);
    });

    this.socket.on('connect_error', (err) => {
      console.log('[socket] connection error:', err.message);
    });

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  // socket.io buffers events until the connection is up
  emit(event, data) {
    this.socket?.emit(event, data);
  }

  on(event, callback) {
    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  off(event, callback) {
    if (this.socket) {
      this.socket.off(event, callback);
    }
  }

  get connected() {
    return this.socket?.connected || false;
  }

  get id() {
    return this.socket?.id || null;
  }
}

// Singleton
const socketManager = new SocketManager();
export default socketManager;
