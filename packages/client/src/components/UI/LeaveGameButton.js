import React, { useEffect, useRef, useState } from 'react';

const styles = {
  button: {
    alignSelf: 'flex-start',
    padding: '8px 14px',
    fontSize: '14px',
    fontWeight: 'bold',
    fontFamily: 'Arial, sans-serif',
    color: 'white',
    background: 'rgba(0, 0, 0, 0.7)',
    border: '1px solid rgba(255, 255, 255, 0.25)',
    borderRadius: '8px',
    cursor: 'pointer',
    pointerEvents: 'auto'
  },
  backdrop: {
    position: 'fixed',
    top: 0, left: 0, right: 0, bottom: 0,
    background: 'rgba(10, 10, 25, 0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    zIndex: 1000,
    pointerEvents: 'auto',
    fontFamily: 'Arial, sans-serif'
  },
  dialog: {
    width: '360px',
    maxWidth: '100%',
    background: '#22243d',
    color: '#eef0fa',
    border: '1px solid #34375a',
    borderRadius: '16px',
    padding: '24px',
    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)'
  },
  title: {
    fontSize: '20px',
    fontWeight: 'bold',
    margin: '0 0 8px'
  },
  text: {
    color: '#cfd2ea',
    fontSize: '15px',
    lineHeight: 1.5,
    margin: '0 0 20px'
  },
  actions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '8px'
  },
  actionButton: {
    padding: '10px 16px',
    fontSize: '14px',
    fontWeight: 'bold',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  stayButton: {
    background: 'rgba(255, 255, 255, 0.1)',
    color: '#c9cce4'
  },
  leaveButton: {
    background: '#ff4444',
    color: 'white'
  }
};

// "← Menu" button that asks before leaving: the demo game is lost, and online the seat is given up
function LeaveGameButton({ isOnline, onLeave }) {
  const [confirming, setConfirming] = useState(false);
  const stayRef = useRef(null);

  useEffect(() => {
    if (confirming) stayRef.current?.focus();
  }, [confirming]);

  const handleKeyDown = (event) => {
    // Keep keys away from the board while the dialog is open
    event.stopPropagation();
    if (event.key === 'Escape') setConfirming(false);
  };

  return (
    <>
      <button style={styles.button} onClick={() => setConfirming(true)}>← Menu</button>

      {confirming && (
        <div
          style={styles.backdrop}
          onClick={(event) => event.target === event.currentTarget && setConfirming(false)}
          onKeyDown={handleKeyDown}
        >
          <div style={styles.dialog} role="alertdialog" aria-modal="true" aria-labelledby="leave-title">
            <h2 id="leave-title" style={styles.title}>Leave the game?</h2>
            <p style={styles.text}>
              {isOnline
                ? 'You give up your seat and can’t rejoin this game.'
                : 'This game ends and its progress is lost.'}
            </p>
            <div style={styles.actions}>
              <button
                ref={stayRef}
                style={{ ...styles.actionButton, ...styles.stayButton }}
                onClick={() => setConfirming(false)}
              >
                Stay
              </button>
              <button style={{ ...styles.actionButton, ...styles.leaveButton }} onClick={onLeave}>
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default LeaveGameButton;
