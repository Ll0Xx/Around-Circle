import * as THREE from 'three';
import { HOLE_RADIUS } from '../../utils/positionCalculator';

// Barrel pins, like the 3D-printed ones: a little narrower than the board's holes and sunk
// into them by PIN_SINK of their height
const PIN_HEIGHT = 0.26;
const PIN_SINK = 0.3;
const PIN_BELLY_RADIUS = HOLE_RADIUS - 0.0015;
const PIN_END_RADIUS = HOLE_RADIUS - 0.009;

// How far selectable / selected pins rise out of their hole, and how much they glow
const LIFT = { none: 0, movable: 0.03, selected: 0.07 };
const GLOW = { none: 0.1, movable: 0.3, selected: 0.5 };

// Outline from the bottom center to the top center, turned around the y axis.
// y = 0 is the board surface, so the bottom PIN_SINK of the barrel is inside the hole.
function barrelProfile() {
  const points = [new THREE.Vector2(0, 0), new THREE.Vector2(PIN_END_RADIUS, 0)];
  const steps = 16;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const radius = PIN_END_RADIUS + (PIN_BELLY_RADIUS - PIN_END_RADIUS) * Math.sin(Math.PI * t);
    points.push(new THREE.Vector2(radius, t * PIN_HEIGHT));
  }
  // Rounded top rim
  points.push(new THREE.Vector2(PIN_END_RADIUS, PIN_HEIGHT - 0.004));
  points.push(new THREE.Vector2(PIN_END_RADIUS - 0.004, PIN_HEIGHT));
  points.push(new THREE.Vector2(0, PIN_HEIGHT));
  return points.map(p => new THREE.Vector2(p.x, p.y - PIN_HEIGHT * PIN_SINK));
}

// Every player has the barrel for now; a shape per player would be chosen here
function createPinGeometry(playerId) {
  return new THREE.LatheGeometry(barrelProfile(), 32);
}

// Create a pin mesh for a player
export function createPinMesh(playerId, colorHex) {
  const geometry = createPinGeometry(playerId);

  const material = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.3,
    roughness: 0.6,
    emissive: colorHex,
    emissiveIntensity: 0.1
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  return mesh;
}

// Raise a pin out of its hole and make it glow. level: 'none' | 'movable' | 'selected'.
// Call right after placing the pin, since the lift is added to its current height.
export function highlightPin(mesh, level = 'none') {
  if (!mesh || !mesh.material) return;

  mesh.material.emissiveIntensity = GLOW[level];
  mesh.position.y += LIFT[level];
}

// Animate pin movement from current position to target
export function animatePinMove(mesh, targetPos, duration = 500, onComplete) {
  if (!mesh) {
    onComplete?.();
    return;
  }

  const startPos = {
    x: mesh.position.x,
    y: mesh.position.y,
    z: mesh.position.z
  };

  const startTime = performance.now();

  const animate = () => {
    const elapsed = performance.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);

    // Ease in-out
    const eased = progress < 0.5
      ? 2 * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;

    // Add arc to movement (hop)
    const arcHeight = 0.3;
    const arc = Math.sin(progress * Math.PI) * arcHeight;

    mesh.position.x = startPos.x + (targetPos.x - startPos.x) * eased;
    mesh.position.y = startPos.y + (targetPos.y - startPos.y) * eased + arc;
    mesh.position.z = startPos.z + (targetPos.z - startPos.z) * eased;

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      // Ensure final position is exact
      mesh.position.set(targetPos.x, targetPos.y, targetPos.z);
      onComplete?.();
    }
  };

  animate();
}

// Create highlight markers for valid move destinations
// Hidden markers still take clicks, so moves work the same without them on screen.
export function createMoveHighlight(position, { visible = true, color = 0x00ff00 } = {}) {
  // Create a glowing cylinder as highlight
  const geometry = new THREE.CylinderGeometry(0.12, 0.12, 0.02, 32);

  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    visible
  });

  const mesh = new THREE.Mesh(geometry, material);
  // Lies on the board surface, around the pin
  mesh.position.set(position.x, position.y + 0.011, position.z);

  // Add pulsing animation
  mesh.userData.baseScale = 1;
  mesh.userData.pulseTime = Math.random() * Math.PI * 2;

  return mesh;
}

// Dispose of pin meshes
export function disposePins(scene, pinsRef) {
  Object.values(pinsRef.current).forEach(mesh => {
    if (mesh) {
      scene.remove(mesh);
      mesh.geometry?.dispose();
      mesh.material?.dispose();
    }
  });
  pinsRef.current = {};
}
