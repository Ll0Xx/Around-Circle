import React, { useEffect, useRef, useState } from 'react';
import TutorialModal from './TutorialModal';

const SEEN_KEY = 'aroundCircle.tutorialSeen';

const styles = {
  icon: {
    flexShrink: 0,
    width: '44px',
    height: '44px',
    borderRadius: '50%',
    border: '1px solid rgba(255, 255, 255, 0.25)',
    background: 'rgba(0, 0, 0, 0.7)',
    color: 'white',
    fontSize: '22px',
    fontWeight: 'bold',
    fontFamily: 'Arial, sans-serif',
    cursor: 'pointer',
    pointerEvents: 'auto'
  }
};

// Storage can be unavailable (private windows, blocked site data): then the tutorial
// simply counts as not seen yet
const wasSeen = () => {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

const markSeen = () => {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Nothing to remember it in; it will open again next time
  }
};

// Opens the tutorial: a round "?" icon by default, or a labelled button when given children and a style.
// With openFirstTime it also opens by itself the first time it is shown.
function TutorialButton({ openFirstTime = false, style, children }) {
  const [open, setOpen] = useState(() => openFirstTime && !wasSeen());
  const buttonRef = useRef(null);

  useEffect(() => {
    if (open) markSeen();
  }, [open]);

  const handleClose = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <>
      <button
        ref={buttonRef}
        style={children ? style : { ...styles.icon, ...style }}
        onClick={() => setOpen(true)}
        aria-label={children ? undefined : 'How to play'}
        title={children ? undefined : 'How to play'}
      >
        {children || '?'}
      </button>
      {open && <TutorialModal onClose={handleClose} />}
    </>
  );
}

export default TutorialButton;
