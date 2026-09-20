import React, { useState, useCallback } from 'react';
import { useGameState } from '../../context/GameContext';
import { TURN_PHASES, MoveValidator } from 'around-circle-shared';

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
  const { dice, turn } = state;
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

  // After dice are rolled in single-player mode, calculate valid moves locally
  React.useEffect(() => {
    // Skip move calculation in multiplayer - server handles it
    if (multiplayer) return;

    if (turn.phase === TURN_PHASES.SELECT_PIN && dice.values[0] !== null) {
      const validator = new MoveValidator(state);
      const moves = validator.getValidMoves();

      console.log('Dice rolled:', dice.values);
      console.log('Valid moves calculated:', moves.length, moves);

      actions.setValidMoves(moves);

      if (moves.length === 0) {
        if (turn.grantExtraRoll) {
          actions.setMessage('No valid moves! But double 6s - roll again!');
          setTimeout(() => {
            actions.setPhase(TURN_PHASES.ROLL_DICE);
          }, 2000);
        } else {
          actions.setMessage('No valid moves! Turn passes to next player.');
          setTimeout(() => {
            actions.nextTurn();
          }, 2000);
        }
      } else {
        const movablePinIds = [...new Set(moves.map(m => m.pinId))];
        actions.setMessage(`Select a pin to move (${movablePinIds.length} available)`);
      }
    }
  }, [turn.phase, dice.values[0], dice.values[1], multiplayer]);

  // Handle NEXT_TURN phase - automatically transition to next player (single-player only)
  React.useEffect(() => {
    if (multiplayer) return;

    if (turn.phase === TURN_PHASES.NEXT_TURN) {
      console.log('Transitioning to next player...');
      actions.nextTurn();
    }
  }, [turn.phase, actions, multiplayer]);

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
