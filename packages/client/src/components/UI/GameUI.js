import React from 'react';
import { TURN_PHASES } from 'around-circle-shared';
import { useGameState } from '../../context/GameContext';
import { useGameController } from '../../context/GameControllerContext';
import { useMultiplayer } from '../../context/MultiplayerContext';
import DicePanel from './DicePanel';
import PlayerPanel from './PlayerPanel';
import TutorialButton from './Tutorial/TutorialButton';
import LeaveGameButton from './LeaveGameButton';
import { useNarrowScreen } from './useNarrowScreen';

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
  buttonRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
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
  bottomMessage: {
    background: 'rgba(0, 0, 0, 0.7)',
    color: 'white',
    padding: '10px 20px',
    borderRadius: '8px',
    fontSize: '16px',
    textAlign: 'center',
    maxWidth: '100%',
    boxSizing: 'border-box',
    pointerEvents: 'auto'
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
  },
  menuButton: {
    background: 'rgba(255, 255, 255, 0.15)'
  },
  gameOverActions: {
    display: 'flex',
    justifyContent: 'center',
    gap: '12px'
  },
  banners: {
    position: 'absolute',
    top: '20px',
    left: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    width: 'max-content',
    maxWidth: 'calc(100% - 40px)'
  },
  bannersNarrow: {
    top: 'auto',
    bottom: '64px'
  },
  gameOverModalNarrow: {
    padding: '28px 24px',
    width: 'max-content',
    maxWidth: 'calc(100% - 32px)',
    boxSizing: 'border-box'
  },
  banner: {
    background: 'rgba(120, 30, 30, 0.9)',
    color: 'white',
    padding: '10px 16px',
    borderRadius: '8px',
    fontSize: '14px',
    lineHeight: 1.4,
    textAlign: 'center'
  }
};

function GameUI({ onLeaveGame }) {
  const { state, actions } = useGameState();
  const { isOnline, isBot } = useGameController();
  const { players: roomPlayers } = useMultiplayer();
  const narrow = useNarrowScreen();
  const { turn, result, ui, players } = state;

  // Online seats whose player lost connection (the server holds them open for a while)
  const disconnected = isOnline ? roomPlayers.filter(p => !p.connected && players[p.playerId]) : [];

  const currentPlayer = players[turn.currentPlayer];

  // Opens by itself on the first local game; online it would cover the board mid-turn
  const tutorialButton = <TutorialButton openFirstTime={!isOnline} />;

  // Show game over modal
  if (result.isGameOver) {
    const winner = players[result.winner];
    return (
      <div style={styles.overlay}>
        <div style={{ ...styles.gameOverModal, ...(narrow ? styles.gameOverModalNarrow : {}) }}>
          <div style={{ ...styles.winnerText, color: winner.colorCss }}>
            {winner.color} Wins!
          </div>
          <div style={styles.gameOverActions}>
            {!isOnline && (
              <button style={styles.playAgainButton} onClick={() => actions.resetGame()}>
                Play Again
              </button>
            )}
            <button
              style={{ ...styles.playAgainButton, ...(isOnline ? {} : styles.menuButton) }}
              onClick={onLeaveGame}
            >
              {isOnline ? 'Back to Lobby' : 'Menu'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...styles.overlay, ...(narrow ? { padding: '12px' } : {}) }}>
      {disconnected.length > 0 && (
        <div style={{ ...styles.banners, ...(narrow ? styles.bannersNarrow : {}) }} role="status">
          {disconnected.map(p => (
            <div key={p.playerId} style={styles.banner}>
              <b style={{ color: players[p.playerId].colorCss }}>{players[p.playerId].color}</b> ({p.name}) lost
              connection. Their turns are skipped after 30 s, and they leave the game if they
              aren't back within a minute.
            </div>
          ))}
        </div>
      )}

      {/* Narrow screens keep the "?" next to Menu, so the panels below fit side by side */}
      <div style={{ ...styles.topRow, ...(narrow ? { gap: '8px' } : {}) }}>
        <div style={styles.topLeft}>
          {narrow ? (
            <div style={styles.buttonRow}>
              <LeaveGameButton isOnline={isOnline} onLeave={onLeaveGame} />
              {tutorialButton}
            </div>
          ) : (
            <LeaveGameButton isOnline={isOnline} onLeave={onLeaveGame} />
          )}
          <PlayerPanel
            player={currentPlayer}
            phase={turn.phase}
            movesRemaining={turn.movesRemaining}
            isBot={isBot(turn.currentPlayer)}
            compact={narrow}
          />
        </div>
        <div style={styles.topRight}>
          {!narrow && tutorialButton}
          <DicePanel compact={narrow} />
        </div>
      </div>

      <div style={styles.bottomRow}>
        <div style={{ ...styles.bottomMessage, ...(narrow ? { fontSize: '14px', padding: '8px 14px' } : {}) }}>
          {isBot(turn.currentPlayer) && turn.phase === TURN_PHASES.SELECT_PIN
            ? `${currentPlayer.color} is choosing a move…`
            : ui.message}
        </div>
      </div>
    </div>
  );
}

export default GameUI;
