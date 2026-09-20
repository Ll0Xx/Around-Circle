import React from 'react';
import { TURN_PHASES, BOARD_CONFIG } from 'around-circle-shared';

const styles = {
  panel: {
    background: 'rgba(0, 0, 0, 0.8)',
    padding: '15px 20px',
    borderRadius: '10px',
    pointerEvents: 'auto',
    minWidth: '180px'
  },
  playerName: {
    fontSize: '20px',
    fontWeight: 'bold',
    marginBottom: '8px'
  },
  turnInfo: {
    color: '#aaa',
    fontSize: '14px',
    marginBottom: '5px'
  },
  pinsInfo: {
    color: 'white',
    fontSize: '14px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  pinIndicator: {
    width: '12px',
    height: '12px',
    borderRadius: '50%',
    display: 'inline-block'
  },
  phaseText: {
    color: '#88ff88',
    fontSize: '12px',
    marginTop: '8px',
    fontStyle: 'italic'
  }
};

const getPhaseText = (phase) => {
  switch (phase) {
    case TURN_PHASES.ROLL_DICE:
      return 'Roll the dice';
    case TURN_PHASES.SELECT_PIN:
      return 'Select a pin to move';
    case TURN_PHASES.SELECT_MOVE:
      return 'Select where to move';
    case TURN_PHASES.ANIMATING:
      return 'Moving...';
    case TURN_PHASES.NEXT_TURN:
      return 'Next player...';
    default:
      return '';
  }
};

function PlayerPanel({ player, phase, movesRemaining }) {
  const pinsHome = player.pins.filter(p => p.location === 'home').length;
  const pinsOnTrack = player.pins.filter(p => p.location === 'track').length;
  const pinsInStart = player.pins.filter(p => p.location === 'start').length;

  return (
    <div style={styles.panel}>
      <div style={{ ...styles.playerName, color: player.colorCss }}>
        {player.color}'s Turn
      </div>

      <div style={styles.turnInfo}>
        <div style={styles.pinsInfo}>
          <span
            style={{
              ...styles.pinIndicator,
              background: player.colorCss
            }}
          />
          <span>
            Home: {pinsHome}/{BOARD_CONFIG.PINS_PER_PLAYER}
          </span>
        </div>
      </div>

      <div style={{ ...styles.turnInfo, fontSize: '12px', color: '#888' }}>
        On track: {pinsOnTrack} | In start: {pinsInStart}
      </div>

      <div style={styles.phaseText}>
        {getPhaseText(phase)}
      </div>
    </div>
  );
}

export default PlayerPanel;
