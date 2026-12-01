import React from 'react';
import { TURN_PHASES } from 'around-circle-shared';
import { useGameState } from '../../context/GameContext';
import { useGameController } from '../../context/GameControllerContext';
import DicePanel from './DicePanel';
import PlayerPanel from './PlayerPanel';
import TutorialButton from './Tutorial/TutorialButton';
import LeaveGameButton from './LeaveGameButton';

const styles = {
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    padding: '20px',
    fontFamily: 'Arial, sans-serif'
  },
  topRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start'
  },
  topLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  topRight: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px'
  },
  bottomRow: {
    marginTop: 'auto',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: '20px'
  },
  message: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    background: 'rgba(0, 0, 0, 0.8)',
    color: 'white',
    padding: '20px 40px',
    borderRadius: '10px',
    fontSize: '24px',
    fontWeight: 'bold',
    textAlign: 'center',
    pointerEvents: 'auto'
  },
  gameOverModal: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    background: 'rgba(0, 0, 0, 0.95)',
    color: 'white',
    padding: '40px 60px',
    borderRadius: '20px',
    textAlign: 'center',
    pointerEvents: 'auto'
  },
  winnerText: {
    fontSize: '32px',
    fontWeight: 'bold',
    marginBottom: '20px'
  },
  playAgainButton: {
    padding: '15px 30px',
    fontSize: '18px',
    background: '#4488ff',
    color: 'white',
    border: 'none',
    borderRadius: '10px',
    cursor: 'pointer',
    fontWeight: 'bold'
  }
};

function GameUI({ onLeaveGame }) {
  const { state, actions } = useGameState();
  const { isOnline, isBot } = useGameController();
  const { turn, result, ui, players } = state;

  const currentPlayer = players[turn.currentPlayer];

  // Show game over modal
  if (result.isGameOver) {
    const winner = players[result.winner];
    return (
      <div style={styles.overlay}>
        <div style={styles.gameOverModal}>
          <div style={{ ...styles.winnerText, color: winner.colorCss }}>
            {winner.color} Wins!
          </div>
          <button
            style={styles.playAgainButton}
            onClick={() => (isOnline ? onLeaveGame() : actions.resetGame())}
          >
            {isOnline ? 'Back to Lobby' : 'Play Again'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.overlay}>
      <div style={styles.topRow}>
        <div style={styles.topLeft}>
          <LeaveGameButton isOnline={isOnline} onLeave={onLeaveGame} />
          <PlayerPanel
            player={currentPlayer}
            phase={turn.phase}
            movesRemaining={turn.movesRemaining}
            isBot={isBot(turn.currentPlayer)}
          />
        </div>
        <div style={styles.topRight}>
          {/* Opens by itself on the first demo game; online it would cover the board mid-turn */}
          <TutorialButton openFirstTime={!isOnline} />
          <DicePanel />
        </div>
      </div>

      <div style={styles.bottomRow}>
        <div style={{
          background: 'rgba(0, 0, 0, 0.7)',
          color: 'white',
          padding: '10px 20px',
          borderRadius: '8px',
          fontSize: '16px',
          pointerEvents: 'auto'
        }}>
          {isBot(turn.currentPlayer) && turn.phase === TURN_PHASES.SELECT_PIN
            ? `${currentPlayer.color} is choosing a move…`
            : ui.message}
        </div>
      </div>
    </div>
  );
}

export default GameUI;
