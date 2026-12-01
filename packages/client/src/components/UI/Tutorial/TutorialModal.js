import React, { useEffect, useRef, useState } from 'react';
import { TUTORIAL_STEPS } from './tutorialSteps';
import { useShortScreen } from '../useNarrowScreen';

const styles = {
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
  modal: {
    width: '460px',
    maxWidth: '100%',
    maxHeight: '100%',
    overflowY: 'auto',
    background: '#22243d',
    color: '#eef0fa',
    border: '1px solid #34375a',
    borderRadius: '16px',
    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)'
  },
  top: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '14px 18px 0'
  },
  count: {
    fontSize: '12px',
    color: '#a3a8c9',
    letterSpacing: '1px',
    textTransform: 'uppercase'
  },
  close: {
    background: 'none',
    border: 'none',
    color: '#a3a8c9',
    fontSize: '24px',
    lineHeight: 1,
    cursor: 'pointer',
    padding: '2px 6px'
  },
  figure: {
    display: 'flex',
    justifyContent: 'center',
    gap: '10px',
    padding: '12px 18px 0'
  },
  image: {
    display: 'block',
    minWidth: 0,
    maxWidth: '100%',
    maxHeight: '300px',
    objectFit: 'contain'
  },
  // Short, wide screens (phones in landscape): picture beside the text, so the buttons stay in view
  modalShort: {
    width: '720px'
  },
  columns: {
    display: 'flex',
    alignItems: 'center'
  },
  figureShort: {
    flex: '0 0 42%',
    paddingBottom: '18px'
  },
  imageShort: {
    maxHeight: 'calc(100vh - 110px)'
  },
  textColumn: {
    flex: 1,
    minWidth: 0
  },
  body: {
    padding: '16px 22px 4px',
    minHeight: '118px'
  },
  title: {
    fontSize: '22px',
    fontWeight: 'bold',
    margin: '0 0 8px'
  },
  text: {
    color: '#cfd2ea',
    fontSize: '15px',
    lineHeight: 1.5,
    margin: 0
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    padding: '14px 18px 18px'
  },
  dots: {
    display: 'flex',
    gap: '6px'
  },
  dot: {
    width: '7px',
    height: '7px',
    borderRadius: '4px',
    background: '#34375a'
  },
  dotActive: {
    width: '18px',
    background: '#4488ff'
  },
  actions: {
    display: 'flex',
    gap: '8px'
  },
  button: {
    padding: '10px 16px',
    fontSize: '14px',
    fontWeight: 'bold',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  backButton: {
    background: 'rgba(255, 255, 255, 0.1)',
    color: '#c9cce4'
  },
  nextButton: {
    background: '#4488ff',
    color: 'white'
  }
};

// "How to play" walkthrough of TUTORIAL_STEPS. Keys pressed inside it don't reach the board,
// so Space or D here won't move the camera or toggle debug markers.
function TutorialModal({ onClose }) {
  const [step, setStep] = useState(0);
  const nextRef = useRef(null);
  const isLast = step === TUTORIAL_STEPS.length - 1;
  const { title, text, images } = TUTORIAL_STEPS[step];
  const short = useShortScreen();

  useEffect(() => {
    nextRef.current?.focus();
  }, []);

  const goTo = (index) => setStep(Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, index)));

  const handleKeyDown = (event) => {
    event.stopPropagation();
    if (event.key === 'Escape') onClose();
    if (event.key === 'ArrowRight') goTo(step + 1);
    if (event.key === 'ArrowLeft') goTo(step - 1);
  };

  return (
    <div
      style={styles.backdrop}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      onKeyDown={handleKeyDown}
    >
      <div
        style={{ ...styles.modal, ...(short ? styles.modalShort : {}) }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-title"
      >
        <div style={styles.top}>
          <span style={styles.count}>How to play · {step + 1} / {TUTORIAL_STEPS.length}</span>
          <button style={styles.close} onClick={onClose} aria-label="Close tutorial">×</button>
        </div>

        <div style={short ? styles.columns : undefined}>
          <div style={{ ...styles.figure, ...(short ? styles.figureShort : {}) }}>
            {images.map(({ src, alt }) => (
              <img
                key={src}
                src={src}
                alt={alt}
                style={{ ...styles.image, ...(short ? styles.imageShort : {}), width: `${100 / images.length}%` }}
              />
            ))}
          </div>

          <div style={short ? styles.textColumn : undefined}>
            <div style={styles.body}>
              <h2 id="tutorial-title" style={styles.title}>{title}</h2>
              <p style={styles.text}>{text}</p>
            </div>

            <div style={styles.footer}>
              <div style={styles.dots} aria-hidden="true">
                {TUTORIAL_STEPS.map(({ id }, index) => (
                  <span key={id} style={{ ...styles.dot, ...(index === step ? styles.dotActive : {}) }} />
                ))}
              </div>
              <div style={styles.actions}>
                <button
                  style={{ ...styles.button, ...styles.backButton, opacity: step === 0 ? 0.35 : 1 }}
                  onClick={() => goTo(step - 1)}
                  disabled={step === 0}
                >
                  Back
                </button>
                <button
                  ref={nextRef}
                  style={{ ...styles.button, ...styles.nextButton }}
                  onClick={() => (isLast ? onClose() : goTo(step + 1))}
                >
                  {isLast ? 'Got it' : 'Next'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TutorialModal;
