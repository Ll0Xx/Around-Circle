import React from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { PLAYER_COLORS } from 'around-circle-shared';
import StartHelpSelect, { startHelpLabel } from './StartHelpSelect';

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
  card: {
    background: 'rgba(255,255,255,0.1)',
    borderRadius: '16px',
    padding: '30px',
    width: '400px',
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
  },
  header: {
    textAlign: 'center',
    marginBottom: '10px',
  },
  roomCode: {
    fontSize: '36px',
    fontWeight: 'bold',
    letterSpacing: '6px',
    color: '#ffcc00',
  },
  subtitle: {
    fontSize: '14px',
    color: '#888',
    marginTop: '5px',
  },
  playerList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  playerItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 15px',
    borderRadius: '8px',
    background: 'rgba(255,255,255,0.05)',
  },
  colorDot: {
    width: '20px',
    height: '20px',
    borderRadius: '50%',
  },
  emptySlot: {
    padding: '10px 15px',
    borderRadius: '8px',
    border: '1px dashed rgba(255,255,255,0.2)',
    color: '#555',
    textAlign: 'center',
    fontSize: '14px',
  },
  button: {
    padding: '14px',
    fontSize: '16px',
    fontWeight: 'bold',
    borderRadius: '8px',
    border: 'none',
    cursor: 'pointer',
  },
  startBtn: {
    background: '#44cc44',
    color: 'white',
  },
  startBtnDisabled: {
    background: '#333',
    color: '#666',
    cursor: 'not-allowed',
  },
  leaveBtn: {
    background: 'rgba(255,255,255,0.1)',
    color: '#aaa',
    fontSize: '14px',
    padding: '10px',
  },
};

function WaitingRoom() {
  const { roomCode, isHost, players, rules, setRules, startGame, leaveRoom } = useMultiplayer();

  const canStart = isHost && players.length >= 2;

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.roomCode}>{roomCode}</div>
          <div style={styles.subtitle}>Share this code with friends to join</div>
        </div>

        <div style={styles.playerList}>
          {players.map((p, idx) => {
            const color = PLAYER_COLORS[p.playerId];
            return (
              <div key={p.playerId} style={styles.playerItem}>
                <div style={{ ...styles.colorDot, background: color?.css || '#888' }} />
                <span style={{ flex: 1 }}>
                  {p.name}
                  {p.isHost && <span style={{ color: '#ffcc00', marginLeft: '8px', fontSize: '12px' }}>(Host)</span>}
                </span>
                <span style={{ color: color?.css || '#888', fontSize: '12px' }}>
                  {color?.name || `Player ${p.playerId}`}
                </span>
              </div>
            );
          })}

          {Array.from({ length: 4 - players.length }).map((_, idx) => (
            <div key={`empty-${idx}`} style={styles.emptySlot}>
              Waiting for player...
            </div>
          ))}
        </div>

        {isHost ? (
          <StartHelpSelect
            id="room-start-help"
            value={rules.startHelp}
            onChange={(startHelp) => setRules({ ...rules, startHelp })}
          />
        ) : (
          <div style={{ textAlign: 'center', color: '#aaa', fontSize: '14px' }}>
            Easy start: {startHelpLabel(rules.startHelp)}
          </div>
        )}

        {isHost && (
          <button
            style={{
              ...styles.button,
              ...(canStart ? styles.startBtn : styles.startBtnDisabled),
            }}
            onClick={canStart ? startGame : undefined}
            disabled={!canStart}
          >
            {canStart ? 'Start Game' : `Need at least 2 players (${players.length}/2)`}
          </button>
        )}

        {!isHost && (
          <div style={{ textAlign: 'center', color: '#888', fontSize: '14px' }}>
            Waiting for host to start the game...
          </div>
        )}

        <button style={{ ...styles.button, ...styles.leaveBtn }} onClick={leaveRoom}>
          Leave Room
        </button>
      </div>
    </div>
  );
}

export default WaitingRoom;
