import React, { useState } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { PLAYER_COLORS } from 'around-circle-shared';

const styles = {
  container: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    background: '#1a1a2e',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'Arial, sans-serif',
    color: 'white',
  },
  title: {
    fontSize: '48px',
    fontWeight: 'bold',
    marginBottom: '40px',
    background: 'linear-gradient(135deg, #4488ff, #ffcc00, #44cc44, #ff4444)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  card: {
    background: 'rgba(255,255,255,0.1)',
    borderRadius: '16px',
    padding: '30px',
    width: '360px',
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
  },
  input: {
    padding: '12px 16px',
    fontSize: '16px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.2)',
    background: 'rgba(255,255,255,0.1)',
    color: 'white',
    outline: 'none',
  },
  button: {
    padding: '14px',
    fontSize: '16px',
    fontWeight: 'bold',
    borderRadius: '8px',
    border: 'none',
    cursor: 'pointer',
    transition: 'opacity 0.2s',
  },
  createBtn: {
    background: '#44cc44',
    color: 'white',
  },
  joinBtn: {
    background: '#4488ff',
    color: 'white',
  },
  demoBtn: {
    background: 'rgba(255,255,255,0.15)',
    color: '#aaa',
    fontSize: '14px',
    padding: '10px',
  },
  divider: {
    textAlign: 'center',
    color: '#666',
    fontSize: '14px',
    margin: '5px 0',
  },
  error: {
    color: '#ff4444',
    fontSize: '14px',
    textAlign: 'center',
  },
};

function LobbyScreen({ onStartDemo }) {
  const { createRoom, joinRoom, error } = useMultiplayer();
  const [playerName, setPlayerName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [mode, setMode] = useState('menu'); // menu | join

  const handleCreate = () => {
    createRoom(playerName || 'Player');
  };

  const handleJoin = () => {
    if (joinCode.trim()) {
      joinRoom(joinCode.trim(), playerName || 'Player');
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.title}>Around Circle</div>

      <div style={styles.card}>
        <input
          style={styles.input}
          placeholder="Your name"
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          maxLength={20}
        />

        {mode === 'menu' && (
          <>
            <button
              style={{ ...styles.button, ...styles.createBtn }}
              onClick={handleCreate}
            >
              Create Room
            </button>

            <button
              style={{ ...styles.button, ...styles.joinBtn }}
              onClick={() => setMode('join')}
            >
              Join Room
            </button>

            <div style={styles.divider}>or</div>

            <button
              style={{ ...styles.button, ...styles.demoBtn }}
              onClick={onStartDemo}
            >
              Play Demo (Single Player)
            </button>
          </>
        )}

        {mode === 'join' && (
          <>
            <input
              style={{ ...styles.input, textAlign: 'center', letterSpacing: '4px', fontSize: '20px' }}
              placeholder="ROOM CODE"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={6}
            />

            <button
              style={{ ...styles.button, ...styles.joinBtn }}
              onClick={handleJoin}
            >
              Join
            </button>

            <button
              style={{ ...styles.button, ...styles.demoBtn }}
              onClick={() => setMode('menu')}
            >
              Back
            </button>
          </>
        )}

        {error && <div style={styles.error}>{error}</div>}
      </div>
    </div>
  );
}

export default LobbyScreen;
