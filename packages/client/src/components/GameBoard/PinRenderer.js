import * as THREE from 'three';
import { PIN_HEIGHT, PIN_RADIUS } from '../../utils/positionCalculator';

// Create a pin mesh for a player
export function createPinMesh(playerId, colorHex) {
  // Create a simple cone shape for the pin
  const geometry = new THREE.ConeGeometry(PIN_RADIUS, PIN_HEIGHT, 16);

  // Offset geometry so base is at y=0
  geometry.translate(0, PIN_HEIGHT / 2, 0);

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

// Create all pins for a player and add to scene
export function createPlayerPins(scene, player, pinsRef, getPosition3D) {
  const pins = [];

  player.pins.forEach(pinState => {
    const mesh = createPinMesh(player.id, player.colorHex);

    // Store pin ID in userData for raycasting
    mesh.userData = {
      pinId: pinState.id,
      playerId: player.id,
      type: 'pin'
    };

    // Set initial position
    const pos = getPosition3D(pinState);
    mesh.position.set(pos.x, pos.y, pos.z);

    scene.add(mesh);
    pinsRef.current[pinState.id] = mesh;
    pins.push(mesh);
  });

  return pins;
}

// Update pin positions based on game state
export function updatePinPositions(pinsRef, players, getPosition3D) {
  Object.values(players).forEach(player => {
    player.pins.forEach(pinState => {
      const mesh = pinsRef.current[pinState.id];
      if (mesh) {
        const pos = getPosition3D(pinState);
        mesh.position.set(pos.x, pos.y, pos.z);
      }
    });
  });
}

// Highlight a pin (for selection)
export function highlightPin(mesh, highlight = true) {
  if (!mesh || !mesh.material) return;

  if (highlight) {
    mesh.material.emissiveIntensity = 0.5;
    mesh.scale.setScalar(1.2);
  } else {
    mesh.material.emissiveIntensity = 0.1;
    mesh.scale.setScalar(1.0);
  }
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
export function createMoveHighlight(position, color = 0x00ff00) {
  // Create a glowing cylinder as highlight
  const geometry = new THREE.CylinderGeometry(0.12, 0.12, 0.02, 32);

  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position.x, position.y - 0.05, position.z);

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
