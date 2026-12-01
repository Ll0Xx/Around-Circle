import React, { useState } from 'react';
import { useGameState } from '../../context/GameContext';
import { useGameController } from '../../context/GameControllerContext';
import { TURN_PHASES } from 'around-circle-shared';

const styles = {
  panel: {
    background: 'rgba(0, 0, 0, 0.8)',
    padding: '20px',
    borderRadius: '15px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '15px',
    pointerEvents: 'auto',
    minWidth: '150px'
  },
  diceContainer: {
    display: 'flex',
    gap: '15px'
  },
  die: {
    width: '60px',
    height: '60px',
    background: 'white',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '32px',
    fontWeight: 'bold',
    color: '#333',
    boxShadow: '0 4px 8px rgba(0,0,0,0.3)'
  },
  panelCompact: {
    padding: '10px',
    gap: '8px',
    minWidth: 0
  },
  dieCompact: {
    width: '44px',
    height: '44px',
    fontSize: '24px',
    borderRadius: '8px'
  },
  dieEmpty: {
    background: '#666',
    color: '#999'
  },
  dieUsed: {
    background: '#444',
    color: '#888',
    textDecoration: 'line-through'
  },
  rollButton: {
    padding: '12px 30px',
    fontSize: '18px',
    fontWeight: 'bold',
    background: '#44cc44',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'background 0.2s'
  },
  rollButtonDisabled: {
    background: '#666',
    cursor: 'not-allowed'
  },
  rollButtonHover: {
    background: '#55dd55'
  },
  info: {
    color: 'white',
    fontSize: '14px',
    textAlign: 'center'
  }
};

// Dice roll by themselves at the start of each turn; the manual button is kept for later
const SHOW_ROLL_BUTTON = false;

// Dice face representations using dots
const DiceFace = ({ value, used, compact }) => {
  const dieStyle = {
    ...styles.die,
    ...(compact ? styles.dieCompact : {}),
    ...(value === null ? styles.dieEmpty : {}),
    ...(used ? styles.dieUsed : {})
  };

  return (
    <div style={dieStyle}>
      {value !== null ? value : '?'}
    </div>
  );
};

// compact: smaller version for narrow screens
function DicePanel({ compact = false }) {
  const { state } = useGameState();
  const { isMyTurn, rollDice } = useGameController();
  const { dice, turn } = state;
  const [isHovered, setIsHovered] = useState(false);

  const canRoll = turn.phase === TURN_PHASES.ROLL_DICE && isMyTurn;

  // A die is spent once every copy of its value has been used (doubles give four)
  const isDieFullyUsed = (dieIndex) => {
    const value = dice.values[dieIndex];
    if (!value) return false;
    const total = dice.availableDice.filter(d => d === value).length;
    const used = dice.usedDice.filter(d => d === value).length;
    return total - used === 0;
  };

  const handleRoll = () => {
    if (canRoll) rollDice();
  };

  const infoStyle = { ...styles.info, ...(compact ? { fontSize: '12px' } : {}) };

  const buttonStyle = {
    ...styles.rollButton,
    ...(canRoll ? {} : styles.rollButtonDisabled),
    ...(canRoll && isHovered ? styles.rollButtonHover : {})
  };

  return (
    <div style={{ ...styles.panel, ...(compact ? styles.panelCompact : {}) }}>
      <div style={{ ...styles.diceContainer, ...(compact ? { gap: '8px' } : {}) }}>
        <DiceFace
          value={dice.values[0]}
          used={isDieFullyUsed(0)}
          compact={compact}
        />
        <DiceFace
          value={dice.values[1]}
          used={isDieFullyUsed(1)}
          compact={compact}
        />
      </div>

      {SHOW_ROLL_BUTTON && <button
        style={buttonStyle}
        onClick={handleRoll}
        disabled={!canRoll}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {canRoll ? 'Roll Dice' : (isMyTurn ? 'Rolling...' : 'Not your turn')}
      </button>}

      {!SHOW_ROLL_BUTTON && turn.phase === TURN_PHASES.ROLL_DICE && (
        <div style={infoStyle}>Rolling...</div>
      )}

      {turn.movesRemaining > 0 && (
        <div style={infoStyle}>
          {compact ? 'Moves left' : 'Moves remaining'}: {turn.movesRemaining}
        </div>
      )}

      {turn.hasRolledDoubles && (
        <div style={{ ...infoStyle, color: '#ffcc00' }}>
          {compact ? 'Doubles!' : `Doubles! (4 moves of ${dice.values[0]})`}
        </div>
      )}
    </div>
  );
}

export default DicePanel;
