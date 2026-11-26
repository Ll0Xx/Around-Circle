import React, { useState, useCallback } from 'react';
import { useGameState } from '../../context/GameContext';
import { TURN_PHASES } from 'around-circle-shared';

// How long an unusable roll stays on screen before the turn passes
const NO_MOVES_DELAY = 2000;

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

// Dice face representations using dots
const DiceFace = ({ value, used }) => {
  const dieStyle = {
    ...styles.die,
    ...(value === null ? styles.dieEmpty : {}),
    ...(used ? styles.dieUsed : {})
  };

  return (
    <div style={dieStyle}>
      {value !== null ? value : '?'}
    </div>
  );
};

function DicePanel({ multiplayer }) {
  const { state, actions } = useGameState();
  const { dice, turn, ui } = state;
  const [isHovered, setIsHovered] = useState(false);

  const isMyTurn = !multiplayer || (multiplayer.localPlayerId === turn.currentPlayer);
  const canRoll = turn.phase === TURN_PHASES.ROLL_DICE && isMyTurn;

  // Calculate how many of each die value have been used
  const getUsedCount = (value) => {
    return dice.usedDice.filter(d => d === value).length;
  };

  // Calculate how many of each die value are available
  const getAvailableCount = (value) => {
    const totalOfValue = (dice.availableDice || []).filter(d => d === value).length;
    const usedOfValue = getUsedCount(value);
    return totalOfValue - usedOfValue;
  };

  // Check if a specific die is fully used (for visual purposes)
  const isDieFullyUsed = (dieIndex) => {
    if (!dice.values[dieIndex]) return false;
    const value = dice.values[dieIndex];
    return getAvailableCount(value) === 0;
  };

  const handleRoll = useCallback(() => {
    if (!canRoll) return;

    if (multiplayer) {
      // Multiplayer: emit to server
      multiplayer.rollDice();
    } else {
      // Single player: local dispatch
      actions.rollDice();
    }
  }, [canRoll, actions, multiplayer]);

  // Single-player turn flow (in multiplayer the server drives this):
  // offer moves after a roll or move, hand over finished turns, pass unusable rolls
  const { resolveTurn, passTurn } = actions;
  React.useEffect(() => {
    if (multiplayer) return;

    const needsMoves = turn.phase === TURN_PHASES.SELECT_PIN && ui.validMoves.length === 0;
    if (needsMoves || turn.phase === TURN_PHASES.NEXT_TURN) {
      resolveTurn();
    } else if (turn.phase === TURN_PHASES.NO_MOVES) {
      const timer = setTimeout(passTurn, NO_MOVES_DELAY);
      return () => clearTimeout(timer);
    }
  }, [turn.phase, ui.validMoves, resolveTurn, passTurn, multiplayer]);

  const buttonStyle = {
    ...styles.rollButton,
    ...(canRoll ? {} : styles.rollButtonDisabled),
    ...(canRoll && isHovered ? styles.rollButtonHover : {})
  };

  return (
    <div style={styles.panel}>
      <div style={styles.diceContainer}>
        <DiceFace
          value={dice.values[0]}
          used={isDieFullyUsed(0)}
        />
        <DiceFace
          value={dice.values[1]}
          used={isDieFullyUsed(1)}
        />
      </div>

      <button
        style={buttonStyle}
        onClick={handleRoll}
        disabled={!canRoll}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {canRoll ? 'Roll Dice' : (isMyTurn ? 'Rolling...' : 'Not your turn')}
      </button>

      {turn.movesRemaining > 0 && (
        <div style={styles.info}>
          Moves remaining: {turn.movesRemaining}
        </div>
      )}

      {turn.hasRolledDoubles && (
        <div style={{ ...styles.info, color: '#ffcc00' }}>
          Doubles! (4 moves of {dice.values[0]})
        </div>
      )}
    </div>
  );
}

export default DicePanel;
