import { useRef } from 'react';
import { TURN_PHASES } from 'around-circle-shared';

import { useGameState } from '../../context/GameContext';
import { useGameController } from '../../context/GameControllerContext';
import { useBoardScene, DEBUG_AVAILABLE } from './useBoardScene';
import { usePinMeshes } from './usePinMeshes';
import { useMoveHighlights } from './useMoveHighlights';
import { useBoardClicks } from './useBoardClicks';

const debugBadgeStyle = (visible) => ({
  position: 'absolute',
  bottom: '44px',
  left: '20px',
  padding: '8px 12px',
  backgroundColor: visible ? 'rgba(255, 100, 100, 0.8)' : 'rgba(100, 100, 100, 0.6)',
  color: 'white',
  borderRadius: '4px',
  fontSize: '12px',
  fontFamily: 'monospace',
  pointerEvents: 'none',
  zIndex: 100,
});

const hintStyle = {
  position: 'absolute',
  left: '20px',
  bottom: '20px',
  color: 'rgba(255, 255, 255, 0.6)',
  fontSize: '12px',
  fontFamily: 'Arial, sans-serif',
  pointerEvents: 'none',
};

function GameBoard() {
  const containerRef = useRef(null);
  const { state, actions } = useGameState();
  const controller = useGameController();

  // Online: your own side. Local (one screen): whoever's turn it is
  const viewerId = controller.isOnline ? controller.localPlayerId : state.turn.currentPlayer;
  const { sceneRef, cameraRef, debugVisible } = useBoardScene(containerRef, viewerId);
  const pinsRef = usePinMeshes(sceneRef, state, actions.endAnimation);
  const highlightsRef = useMoveHighlights(sceneRef, state.ui.validMoves, state.ui.selectedPin);

  const handlePinClick = (pinId) => {
    const { turn, players, ui } = state;

    // Only allow selection during SELECT_PIN phase
    if (turn.phase !== TURN_PHASES.SELECT_PIN) return;

    if (!controller.isMyTurn) {
      actions.setMessage('Not your turn!');
      return;
    }

    if (!players[turn.currentPlayer].pins.some(p => p.id === pinId)) {
      actions.setMessage('Not your pin!');
      return;
    }

    if (!ui.validMoves.some(m => m.pinId === pinId)) {
      actions.setMessage('This pin cannot move!');
      return;
    }

    controller.selectPin(pinId);
    actions.setMessage('Selected! Click a highlighted space to move.');
  };

  useBoardClicks(containerRef, cameraRef, {
    pinsRef,
    highlightsRef,
    onPinClick: handlePinClick,
    onMoveClick: controller.executeMove
  });

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          overflow: 'hidden',
        }}
      />
      <div style={hintStyle}>Hold right mouse button or Space and drag to look around · Scroll to zoom</div>
      {DEBUG_AVAILABLE && (
        <div style={debugBadgeStyle(debugVisible)}>
          DEBUG: {debugVisible ? 'ON' : 'OFF'} (Press D to toggle)
          <br />
          <span style={{ fontSize: '10px', opacity: 0.8 }}>
            Red = Track | Yellow = Inner Corners | Boxes = Start | Diamonds = Home
          </span>
        </div>
      )}
    </div>
  );
}

export default GameBoard;
