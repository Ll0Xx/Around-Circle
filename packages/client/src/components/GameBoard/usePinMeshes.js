import { useEffect, useRef } from 'react';
import { TURN_PHASES } from 'around-circle-shared';
import { getPinPosition3D } from '../../utils/positionCalculator';
import { createPinMesh, highlightPin, animatePinMove, disposePins } from './PinRenderer';

const findPin = (players, pinId) => {
  for (const player of Object.values(players)) {
    const pin = player.pins.find(p => p.id === pinId);
    if (pin) return pin;
  }
  return null;
};

// Keeps one mesh per pin in the scene: positions, selection highlights and move animations.
// Returns a ref of pinId -> mesh (used for click raycasting).
export function usePinMeshes(sceneRef, state, onAnimationEnd) {
  const pinsRef = useRef({});
  const { players, ui, turn } = state;

  const playersRef = useRef(players);
  playersRef.current = players;
  const seatKey = Object.keys(players).join(',');

  // (Re)create meshes when the set of seated players changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    Object.values(playersRef.current).forEach(player => {
      player.pins.forEach(pinState => {
        const mesh = createPinMesh(player.id, player.colorHex);
        mesh.userData = { pinId: pinState.id, playerId: player.id, type: 'pin' };

        const pos = getPinPosition3D(pinState);
        mesh.position.set(pos.x, pos.y, pos.z);

        scene.add(mesh);
        pinsRef.current[pinState.id] = mesh;
      });
    });

    return () => disposePins(scene, pinsRef);
  }, [sceneRef, seatKey]);

  // Place pins and highlight the selectable ones (an animation owns the pin while it runs)
  useEffect(() => {
    if (turn.phase === TURN_PHASES.ANIMATING) return;

    const movablePinIds = new Set(ui.validMoves.map(m => m.pinId));

    Object.values(players).forEach(player => {
      player.pins.forEach(pinState => {
        const mesh = pinsRef.current[pinState.id];
        if (!mesh) return;

        const pos = getPinPosition3D(pinState);
        mesh.position.set(pos.x, pos.y, pos.z);

        const canMove = movablePinIds.has(pinState.id) && pinState.playerId === turn.currentPlayer;
        if (ui.selectedPin === pinState.id) {
          highlightPin(mesh, true);
        } else if (canMove && !ui.selectedPin) {
          // Subtle highlight for movable pins until one is selected
          mesh.material.emissiveIntensity = 0.3;
          mesh.scale.setScalar(1.1);
        } else {
          highlightPin(mesh, false);
        }
      });
    });
  }, [players, ui.selectedPin, ui.validMoves, turn.phase, turn.currentPlayer]);

  // Animate the moved pin, then let the game continue
  useEffect(() => {
    if (turn.phase !== TURN_PHASES.ANIMATING) return;

    const pinState = findPin(players, ui.animatingPin);
    const mesh = pinsRef.current[ui.animatingPin];
    if (!pinState || !mesh) {
      onAnimationEnd();
      return;
    }

    animatePinMove(mesh, getPinPosition3D(pinState), 400, onAnimationEnd);
  }, [turn.phase, ui.animatingPin, players, onAnimationEnd]);

  return pinsRef;
}
