import { useEffect, useRef } from 'react';
import { TURN_PHASES } from 'around-circle-shared';
import { getPinPosition3D } from '../../utils/positionCalculator';
import { createPinMesh, highlightPin, animatePinMove, disposePins } from './PinRenderer';

const MOVE_DURATION = 400; // ms for a pin's hop to its new place

const samePlace = (a, b) => a.x === b.x && a.z === b.z;

// Hop a pin to `pos`. The hop owns the pin until it lands; then the pin takes the highlight
// level it was given meanwhile (userData.level), or hops on if its place changed again.
const hopPin = (mesh, pos, onLanded) => {
  mesh.userData.restAt = pos;
  mesh.userData.target = pos;
  mesh.userData.moving = true;
  animatePinMove(mesh, pos, MOVE_DURATION, () => {
    mesh.userData.moving = false;
    if (!samePlace(mesh.userData.target, pos)) {
      hopPin(mesh, mesh.userData.target, onLanded);
      return;
    }
    highlightPin(mesh, mesh.userData.level);
    onLanded?.();
  });
};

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

  // Place pins and highlight the selectable ones. A pin whose place changed hops there: online
  // games only receive the new positions, and knocked-out pins hop back to Start in both modes.
  useEffect(() => {
    if (turn.phase === TURN_PHASES.ANIMATING) return;

    const movablePinIds = new Set(ui.validMoves.map(m => m.pinId));

    Object.values(players).forEach(player => {
      player.pins.forEach(pinState => {
        const mesh = pinsRef.current[pinState.id];
        if (!mesh) return;

        const canMove = movablePinIds.has(pinState.id) && pinState.playerId === turn.currentPlayer;
        // Subtle highlight for movable pins until one is selected
        const level = ui.selectedPin === pinState.id ? 'selected' : (canMove && !ui.selectedPin ? 'movable' : 'none');
        const pos = getPinPosition3D(pinState);
        mesh.userData.level = level;
        mesh.userData.target = pos;
        if (mesh.userData.moving) return;

        const { restAt } = mesh.userData;
        if (restAt && !samePlace(restAt, pos)) {
          hopPin(mesh, pos);
          return;
        }

        mesh.userData.restAt = pos;
        mesh.position.set(pos.x, pos.y, pos.z);
        highlightPin(mesh, level);
      });
    });
  }, [players, ui.selectedPin, ui.validMoves, turn.phase, turn.currentPlayer]);

  // Local games: animate the moved pin, then let the game continue
  useEffect(() => {
    if (turn.phase !== TURN_PHASES.ANIMATING) return;

    const pinState = findPin(players, ui.animatingPin);
    const mesh = pinsRef.current[ui.animatingPin];
    if (!pinState || !mesh) {
      onAnimationEnd();
      return;
    }

    mesh.userData.level = 'none';
    hopPin(mesh, getPinPosition3D(pinState), onAnimationEnd);
  }, [turn.phase, ui.animatingPin, players, onAnimationEnd]);

  return pinsRef;
}
