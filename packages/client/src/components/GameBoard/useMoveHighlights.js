import { useEffect, useRef } from 'react';
import { getMoveTargetPosition3D } from '../../utils/positionCalculator';
import { createMoveHighlight } from './PinRenderer';

// Puts a marker on every destination of the selected pin; with `visible` off they are hidden
// but still clickable. Returns a ref of marker meshes, each carrying its move in userData
// (used for click raycasting).
export function useMoveHighlights(sceneRef, validMoves, selectedPin, visible = true) {
  const highlightsRef = useRef([]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !selectedPin) return;

    const highlights = validMoves
      .filter(move => move.pinId === selectedPin)
      .map(move => {
        const pos = getMoveTargetPosition3D(move.toLocation, move.toPosition, move.playerId);
        const highlight = createMoveHighlight(pos, { visible });
        highlight.userData = { type: 'moveTarget', move };
        scene.add(highlight);
        return highlight;
      });
    highlightsRef.current = highlights;

    return () => {
      highlights.forEach(mesh => {
        scene.remove(mesh);
        mesh.geometry?.dispose();
        mesh.material?.dispose();
      });
      highlightsRef.current = [];
    };
  }, [sceneRef, validMoves, selectedPin, visible]);

  return highlightsRef;
}
