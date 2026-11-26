import { useEffect, useRef } from 'react';
import * as THREE from 'three';

// Turns clicks on the canvas into onMoveClick(move) for move markers or onPinClick(pinId) for pins.
// Markers win over pins, since a marker can sit on top of a capturable pin.
export function useBoardClicks(containerRef, cameraRef, { pinsRef, highlightsRef, onPinClick, onMoveClick }) {
  // Handlers change with game state; keep the listener bound once and read the latest ones
  const handlersRef = useRef({ onPinClick, onMoveClick });
  handlersRef.current = { onPinClick, onMoveClick };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const handleClick = (event) => {
      const camera = cameraRef.current;
      if (!camera) return;

      const rect = container.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // World matrices are only refreshed on render; markers rebuilt or pins moved since the
      // last frame would otherwise still sit at their old (or initial) place for the raycast
      const markers = highlightsRef.current;
      const pins = Object.values(pinsRef.current);
      [...markers, ...pins].forEach(mesh => mesh.updateMatrixWorld());

      const [markerHit] = raycaster.intersectObjects(markers);
      if (markerHit?.object.userData.move) {
        handlersRef.current.onMoveClick(markerHit.object.userData.move);
        return;
      }

      const [pinHit] = raycaster.intersectObjects(pins);
      if (pinHit?.object.userData.pinId) {
        handlersRef.current.onPinClick(pinHit.object.userData.pinId);
      }
    };

    container.addEventListener('click', handleClick);
    return () => container.removeEventListener('click', handleClick);
  }, [containerRef, cameraRef, pinsRef, highlightsRef]);
}
