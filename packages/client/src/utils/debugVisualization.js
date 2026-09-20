import * as THREE from 'three';
import {
  getTrackPosition3D,
  getStartSlotPosition3D,
  getHomeSlotPosition3D
} from './positionCalculator';
import { BOARD_CONFIG, INNER_CORNERS } from 'around-circle-shared';

// Debug visualization settings
const DEBUG_CONFIG = {
  enabled: true, // Toggle debug visualization
  showGrid: true,
  showTrackPositions: true,
  showStartPositions: true,
  showHomePositions: true,
  showPositionLabels: true,
  trackMarkerSize: 0.04,
  startMarkerSize: 0.05,
  homeMarkerSize: 0.05,
  gridSize: 14,
  gridSpacing: 0.18,
};

// Colors for different position types
const DEBUG_COLORS = {
  grid: 0x444444,
  track: 0xff0000,        // Red for track positions
  trackInnerCorner: 0xffff00, // Yellow for inner corners (shortcuts)
  start: {
    1: 0x4488ff,  // Blue
    2: 0xffcc00,  // Yellow
    3: 0x44cc44,  // Green
    4: 0xff4444,  // Red
  },
  home: {
    1: 0x88aaff,  // Light blue
    2: 0xffdd44,  // Light yellow
    3: 0x88dd88,  // Light green
    4: 0xff8888,  // Light red
  }
};


/**
 * Create a debug grid showing the board coordinate system
 */
export function createDebugGrid(scene) {
  const gridGroup = new THREE.Group();
  gridGroup.name = 'debugGrid';

  const { gridSize, gridSpacing } = DEBUG_CONFIG;
  const halfSize = (gridSize * gridSpacing) / 2;

  // Create grid lines
  const material = new THREE.LineBasicMaterial({
    color: DEBUG_COLORS.grid,
    transparent: true,
    opacity: 0.5
  });

  // Vertical lines (along Z axis)
  for (let i = 0; i <= gridSize; i++) {
    const x = -halfSize + i * gridSpacing;
    const points = [
      new THREE.Vector3(x, 0.16, -halfSize),
      new THREE.Vector3(x, 0.16, halfSize)
    ];
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geometry, material);
    gridGroup.add(line);
  }

  // Horizontal lines (along X axis)
  for (let i = 0; i <= gridSize; i++) {
    const z = -halfSize + i * gridSpacing;
    const points = [
      new THREE.Vector3(-halfSize, 0.16, z),
      new THREE.Vector3(halfSize, 0.16, z)
    ];
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geometry, material);
    gridGroup.add(line);
  }

  // Add axis labels at corners
  const axisGeometry = new THREE.BufferGeometry();
  const axisPoints = [
    // X axis (red)
    new THREE.Vector3(0, 0.17, 0),
    new THREE.Vector3(0.5, 0.17, 0),
    // Z axis (blue)
    new THREE.Vector3(0, 0.17, 0),
    new THREE.Vector3(0, 0.17, 0.5),
  ];
  axisGeometry.setFromPoints(axisPoints);

  scene.add(gridGroup);
  return gridGroup;
}

/**
 * Create debug markers for all track positions
 */
export function createTrackPositionMarkers(scene) {
  const markersGroup = new THREE.Group();
  markersGroup.name = 'debugTrackMarkers';

  for (let i = 0; i < BOARD_CONFIG.MAIN_TRACK_LENGTH; i++) {
    const pos = getTrackPosition3D(i);
    const isInnerCorner = INNER_CORNERS.includes(i);

    // Create sphere marker
    const geometry = new THREE.SphereGeometry(DEBUG_CONFIG.trackMarkerSize, 16, 16);
    const material = new THREE.MeshBasicMaterial({
      color: isInnerCorner ? DEBUG_COLORS.trackInnerCorner : DEBUG_COLORS.track,
      transparent: true,
      opacity: 0.8
    });

    const marker = new THREE.Mesh(geometry, material);
    marker.position.set(pos.x, pos.y + 0.05, pos.z);
    marker.userData = { type: 'debugTrack', index: i, isInnerCorner };
    markersGroup.add(marker);

    // Create position number label (as a small ring around the marker)
    if (DEBUG_CONFIG.showPositionLabels) {
      const ringGeometry = new THREE.RingGeometry(
        DEBUG_CONFIG.trackMarkerSize * 1.2,
        DEBUG_CONFIG.trackMarkerSize * 1.5,
        16
      );
      const ringMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.6
      });
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.position.set(pos.x, pos.y + 0.06, pos.z);
      ring.rotation.x = -Math.PI / 2;
      markersGroup.add(ring);
    }
  }

  scene.add(markersGroup);
  console.log(`Created ${BOARD_CONFIG.MAIN_TRACK_LENGTH} track position markers`);
  return markersGroup;
}

/**
 * Create debug markers for start positions
 */
export function createStartPositionMarkers(scene) {
  const markersGroup = new THREE.Group();
  markersGroup.name = 'debugStartMarkers';

  for (let playerId = 1; playerId <= 4; playerId++) {
    for (let slot = 1; slot <= BOARD_CONFIG.START_SLOTS; slot++) {
      const pos = getStartSlotPosition3D(playerId, slot);

      // Create cube marker for start positions
      const geometry = new THREE.BoxGeometry(
        DEBUG_CONFIG.startMarkerSize,
        DEBUG_CONFIG.startMarkerSize,
        DEBUG_CONFIG.startMarkerSize
      );
      const material = new THREE.MeshBasicMaterial({
        color: DEBUG_COLORS.start[playerId],
        transparent: true,
        opacity: 0.6,
        wireframe: true
      });

      const marker = new THREE.Mesh(geometry, material);
      marker.position.set(pos.x, pos.y + 0.05, pos.z);
      marker.userData = { type: 'debugStart', playerId, slot };
      markersGroup.add(marker);
    }
  }

  scene.add(markersGroup);
  console.log('Created start position markers for all players');
  return markersGroup;
}

/**
 * Create debug markers for home positions
 */
export function createHomePositionMarkers(scene) {
  const markersGroup = new THREE.Group();
  markersGroup.name = 'debugHomeMarkers';

  for (let playerId = 1; playerId <= 4; playerId++) {
    for (let slot = 1; slot <= BOARD_CONFIG.HOME_SLOTS; slot++) {
      const pos = getHomeSlotPosition3D(playerId, slot);

      // Create diamond marker for home positions
      const geometry = new THREE.OctahedronGeometry(DEBUG_CONFIG.homeMarkerSize * 0.7);
      const material = new THREE.MeshBasicMaterial({
        color: DEBUG_COLORS.home[playerId],
        transparent: true,
        opacity: 0.6,
        wireframe: true
      });

      const marker = new THREE.Mesh(geometry, material);
      marker.position.set(pos.x, pos.y + 0.05, pos.z);
      marker.userData = { type: 'debugHome', playerId, slot };
      markersGroup.add(marker);
    }
  }

  scene.add(markersGroup);
  console.log('Created home position markers for all players');
  return markersGroup;
}

/**
 * Create text labels for track positions (using sprites)
 */
export function createPositionLabels(scene) {
  const labelsGroup = new THREE.Group();
  labelsGroup.name = 'debugLabels';

  // Create canvas-based labels for track positions
  for (let i = 0; i < BOARD_CONFIG.MAIN_TRACK_LENGTH; i++) {
    const pos = getTrackPosition3D(i);
    const label = createTextSprite(i.toString(), 0xffffff);
    label.position.set(pos.x, pos.y + 0.12, pos.z);
    label.scale.set(0.15, 0.075, 1);
    labelsGroup.add(label);
  }

  scene.add(labelsGroup);
  return labelsGroup;
}

/**
 * Create a text sprite
 */
function createTextSprite(text, color = 0xffffff) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  canvas.width = 128;
  canvas.height = 64;

  // Draw background
  context.fillStyle = 'rgba(0, 0, 0, 0.7)';
  context.fillRect(0, 0, canvas.width, canvas.height);

  // Draw text
  context.font = 'Bold 48px Arial';
  context.fillStyle = '#ffffff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true
  });

  return new THREE.Sprite(material);
}

/**
 * Initialize all debug visualization
 */
export function initDebugVisualization(scene) {
  if (!DEBUG_CONFIG.enabled) return null;

  const debugGroup = new THREE.Group();
  debugGroup.name = 'debugVisualization';

  if (DEBUG_CONFIG.showGrid) {
    createDebugGrid(debugGroup);
  }

  if (DEBUG_CONFIG.showTrackPositions) {
    createTrackPositionMarkers(debugGroup);
  }

  if (DEBUG_CONFIG.showStartPositions) {
    createStartPositionMarkers(debugGroup);
  }

  if (DEBUG_CONFIG.showHomePositions) {
    createHomePositionMarkers(debugGroup);
  }

  if (DEBUG_CONFIG.showPositionLabels) {
    createPositionLabels(debugGroup);
  }

  scene.add(debugGroup);
  console.log('Debug visualization initialized');
  return debugGroup;
}

/**
 * Remove all debug visualization
 */
export function removeDebugVisualization(scene) {
  const debugGroup = scene.getObjectByName('debugVisualization');
  if (debugGroup) {
    debugGroup.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (child.material.map) child.material.map.dispose();
        child.material.dispose();
      }
    });
    scene.remove(debugGroup);
    console.log('Debug visualization removed');
  }
}

/**
 * Toggle debug visualization on/off
 */
export function toggleDebugVisualization(scene) {
  const debugGroup = scene.getObjectByName('debugVisualization');
  if (debugGroup) {
    debugGroup.visible = !debugGroup.visible;
    return debugGroup.visible;
  }
  return false;
}

export { DEBUG_CONFIG };
