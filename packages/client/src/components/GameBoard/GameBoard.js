import { useEffect, useRef, useCallback, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { useGameState } from '../../context/GameContext';
import { getPinPosition3D, getMoveTargetPosition3D } from '../../utils/positionCalculator';
import { TURN_PHASES } from 'around-circle-shared';
import {
  createPinMesh,
  highlightPin,
  animatePinMove,
  createMoveHighlight,
  disposePins
} from './PinRenderer';
import {
  initDebugVisualization,
  removeDebugVisualization,
  toggleDebugVisualization
} from '../../utils/debugVisualization';

import gameFieldModel from '../../assets/models/game_field.glb';
import gameFieldTexture from '../../assets/textures/Texture_Color.001.png';

// Camera XZ offset per player
// Blue  (1, NW) and Red  (4, SW) are both on the left side → both view from east (+X)
// Yellow(2, NE) and Green(3, SE) are both on the right side → Yellow from south, Green from west
const PLAYER_CAMERA_OFFSETS = {
  1: [ 1,  0], // Blue:   camera from east  → Blue appears upper-left
  2: [ 0,  1], // Yellow: camera from south
  3: [-1,  0], // Green:  camera from west
  4: [ 1,  0], // Red:    camera from east  → Red  appears upper-right (avoids Yellow territory)
};

function GameBoard({ multiplayer }) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const pinsRef = useRef({});
  const highlightsRef = useRef([]);
  const raycasterRef = useRef(new THREE.Raycaster());
  const mouseRef = useRef(new THREE.Vector2());
  const debugRef = useRef(null);
  const [debugVisible, setDebugVisible] = useState(true);
  // Keep a ref so async model-load callback sees the latest multiplayer value
  const multiplayerRef = useRef(multiplayer);
  multiplayerRef.current = multiplayer;

  const { state, actions } = useGameState();

  const isMyTurn = !multiplayer || (multiplayer.localPlayerId === state.turn.currentPlayer);

  // Handle pin click
  const handlePinClick = useCallback((pinId) => {
    const { turn, players, ui } = state;

    // Only allow selection during SELECT_PIN phase
    if (turn.phase !== TURN_PHASES.SELECT_PIN) {
      return;
    }

    // In multiplayer, only allow interaction on your turn
    if (!isMyTurn) {
      actions.setMessage("Not your turn!");
      return;
    }

    // Get the pin
    const currentPlayer = players[turn.currentPlayer];
    const pin = currentPlayer.pins.find(p => p.id === pinId);

    if (!pin) return;

    // Only current player can select their pins
    if (pin.playerId !== turn.currentPlayer) {
      actions.setMessage("Not your pin!");
      return;
    }

    // Check if this pin has any valid moves
    const pinMoves = ui.validMoves.filter(m => m.pinId === pinId);
    if (pinMoves.length === 0) {
      actions.setMessage("This pin cannot move!");
      return;
    }

    // In multiplayer, also notify server
    if (multiplayer) {
      multiplayer.selectPin(pinId);
    }

    // Select the pin and show its valid moves
    actions.selectPin(pinId);
    actions.setMessage(`Selected! Click a highlighted space to move.`);
  }, [state, actions, isMyTurn, multiplayer]);

  // Handle move target click
  const handleMoveClick = useCallback((move) => {
    if (multiplayer) {
      // Find the move index in validMoves
      const moveIndex = state.ui.validMoves.findIndex(m =>
        m.pinId === move.pinId &&
        m.toLocation === move.toLocation &&
        m.toPosition === move.toPosition &&
        m.diceUsed[0] === move.diceUsed[0]
      );
      if (moveIndex !== -1) {
        multiplayer.executeMove(moveIndex);
      }
    } else {
      actions.executeMove(move);
    }
  }, [actions, multiplayer, state.ui.validMoves]);

  // Setup Three.js scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (rendererRef.current && container.contains(rendererRef.current.domElement)) {
      return;
    }

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / container.clientHeight,
      0.01,
      10000
    );
    camera.position.set(10, 10, 10);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    rendererRef.current = renderer;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    container.appendChild(renderer.domElement);

    // Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 2;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI / 2.2; // Prevent going below board

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2);
    directionalLight.position.set(5, 10, 5);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    const directionalLight2 = new THREE.DirectionalLight(0xffffff, 0.5);
    directionalLight2.position.set(-5, 5, -5);
    scene.add(directionalLight2);

    // Load texture and model
    const gltfLoader = new GLTFLoader();

    const loadTexture = () => {
      return new Promise((resolve) => {
        const tex = new THREE.Texture();
        const image = new Image();
        image.onload = () => {
          tex.image = image;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.flipY = false;
          tex.needsUpdate = true;
          resolve(tex);
        };
        image.src = gameFieldTexture;
      });
    };

    const loadModel = () => {
      return new Promise((resolve, reject) => {
        gltfLoader.load(
          gameFieldModel,
          (gltf) => resolve(gltf),
          undefined,
          (error) => reject(error)
        );
      });
    };

    Promise.all([loadTexture(), loadModel()])
      .then(([texture, gltf]) => {
        const model = gltf.scene;

        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());

        model.traverse((child) => {
          if (child.isMesh) {
            child.material = new THREE.MeshStandardMaterial({
              map: texture,
              metalness: 0.1,
              roughness: 0.8,
              side: THREE.DoubleSide,
            });
            child.userData.type = 'board';
          }
        });

        model.position.set(-center.x, -center.y, -center.z);

        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 4 / maxDim;
        model.scale.setScalar(scale);

        scene.add(model);

        const distance = maxDim * scale * 2;
        const localPlayerId = multiplayerRef.current?.localPlayerId;
        const [ox, oz] = PLAYER_CAMERA_OFFSETS[localPlayerId] ?? [1, 1];
        camera.position.set(ox * distance, distance, oz * distance);
        camera.lookAt(0, 0, 0);
        controls.target.set(0, 0, 0);
        controls.update();

        // Initialize debug visualization after model loads
        debugRef.current = initDebugVisualization(scene);
        console.log('Debug visualization loaded - Press D to toggle');
      })
      .catch((error) => {
        console.error('Error loading assets:', error);
      });

    // Animation loop
    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    // Handle window resize
    const handleResize = () => {
      if (!container) return;
      const width = container.clientWidth;
      const height = container.clientHeight;

      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    window.addEventListener('resize', handleResize);

    // Keyboard handler for debug toggle
    const handleKeyDown = (event) => {
      if (event.key === 'd' || event.key === 'D') {
        const visible = toggleDebugVisualization(scene);
        setDebugVisible(visible);
        console.log(`Debug visualization: ${visible ? 'ON' : 'OFF'}`);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Cleanup
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      removeDebugVisualization(scene);
      controls.dispose();
      disposePins(scene, pinsRef);

      if (container && renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
    };
  }, []);

  // Create pins when players change
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Remove existing pins
    disposePins(scene, pinsRef);

    // Create pins for all players
    Object.values(state.players).forEach(player => {
      player.pins.forEach(pinState => {
        const mesh = createPinMesh(player.id, player.colorHex);
        mesh.userData = {
          pinId: pinState.id,
          playerId: player.id,
          type: 'pin'
        };

        const pos = getPinPosition3D(pinState);
        mesh.position.set(pos.x, pos.y, pos.z);

        scene.add(mesh);
        pinsRef.current[pinState.id] = mesh;
      });
    });
  }, [state.config.playerCount]);

  // Update pin positions when game state changes
  useEffect(() => {
    const { players, ui, turn } = state;

    // Skip if animating
    if (turn.phase === TURN_PHASES.ANIMATING) return;

    // Get list of pins that can move
    const movablePinIds = new Set(ui.validMoves.map(m => m.pinId));

    Object.values(players).forEach(player => {
      player.pins.forEach(pinState => {
        const mesh = pinsRef.current[pinState.id];
        if (mesh) {
          const pos = getPinPosition3D(pinState);
          mesh.position.set(pos.x, pos.y, pos.z);

          // Highlight selected pin or movable pins
          const isSelected = ui.selectedPin === pinState.id;
          const canMove = movablePinIds.has(pinState.id) &&
                          pinState.playerId === turn.currentPlayer;

          // Selected = bright highlight, movable = subtle highlight
          if (isSelected) {
            highlightPin(mesh, true);
          } else if (canMove && !ui.selectedPin) {
            // Only show movable highlight when no pin is selected yet
            mesh.material.emissiveIntensity = 0.3;
            mesh.scale.setScalar(1.1);
          } else {
            highlightPin(mesh, false);
          }
        }
      });
    });
  }, [state.players, state.ui.selectedPin, state.turn.phase, state.ui.validMoves, state.turn.currentPlayer]);

  // Handle move highlights
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Clear existing highlights
    highlightsRef.current.forEach(mesh => {
      scene.remove(mesh);
      mesh.geometry?.dispose();
      mesh.material?.dispose();
    });
    highlightsRef.current = [];

    // Only show highlights for selected pin's moves
    const selectedPin = state.ui.selectedPin;
    const movesToShow = selectedPin
      ? state.ui.validMoves.filter(m => m.pinId === selectedPin)
      : [];

    console.log('Highlight update - selectedPin:', selectedPin, 'movesToShow:', movesToShow.length);

    // Add highlights for valid moves
    movesToShow.forEach(move => {
      const pos = getMoveTargetPosition3D(move.toLocation, move.toPosition, move.playerId);
      console.log('Creating highlight at:', pos, 'for move:', move);
      const highlight = createMoveHighlight(pos);
      highlight.userData = { type: 'moveTarget', move };
      scene.add(highlight);
      highlightsRef.current.push(highlight);
    });
  }, [state.ui.validMoves, state.ui.selectedPin]);

  // Handle animations
  useEffect(() => {
    if (state.turn.phase !== TURN_PHASES.ANIMATING) return;

    const { ui, players } = state;

    // Find the pin being animated
    const animatingPinId = ui.animatingPin;
    if (!animatingPinId) {
      actions.endAnimation();
      return;
    }

    const mesh = pinsRef.current[animatingPinId];
    if (!mesh) {
      actions.endAnimation();
      return;
    }

    // Find current pin state
    let pinState = null;
    for (const player of Object.values(players)) {
      pinState = player.pins.find(p => p.id === animatingPinId);
      if (pinState) break;
    }

    if (!pinState) {
      actions.endAnimation();
      return;
    }

    const targetPos = getPinPosition3D(pinState);
    animatePinMove(mesh, targetPos, 400, () => {
      actions.endAnimation();
    });
  }, [state.turn.phase, state.ui.animatingPin, actions, state.players]);

  // Mouse click handler
  useEffect(() => {
    const container = containerRef.current;
    const camera = cameraRef.current;
    const scene = sceneRef.current;

    if (!container || !camera || !scene) return;

    const handleClick = (event) => {
      const rect = container.getBoundingClientRect();
      mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycasterRef.current.setFromCamera(mouseRef.current, camera);

      // Get all intersectable objects
      const pins = Object.values(pinsRef.current);
      const highlights = highlightsRef.current;

      // Check highlights first (move targets)
      const highlightIntersects = raycasterRef.current.intersectObjects(highlights);
      if (highlightIntersects.length > 0) {
        const hit = highlightIntersects[0].object;
        if (hit.userData.type === 'moveTarget' && hit.userData.move) {
          handleMoveClick(hit.userData.move);
          return;
        }
      }

      // Check pins
      const pinIntersects = raycasterRef.current.intersectObjects(pins);
      if (pinIntersects.length > 0) {
        const hit = pinIntersects[0].object;
        if (hit.userData.type === 'pin' && hit.userData.pinId) {
          handlePinClick(hit.userData.pinId);
          return;
        }
      }
    };

    container.addEventListener('click', handleClick);

    return () => {
      container.removeEventListener('click', handleClick);
    };
  }, [handlePinClick, handleMoveClick]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          cursor: 'grab',
        }}
      />
      {/* Debug mode indicator */}
      <div
        style={{
          position: 'absolute',
          top: '10px',
          left: '10px',
          padding: '8px 12px',
          backgroundColor: debugVisible ? 'rgba(255, 100, 100, 0.8)' : 'rgba(100, 100, 100, 0.6)',
          color: 'white',
          borderRadius: '4px',
          fontSize: '12px',
          fontFamily: 'monospace',
          pointerEvents: 'none',
          zIndex: 100,
        }}
      >
        DEBUG: {debugVisible ? 'ON' : 'OFF'} (Press D to toggle)
        <br />
        <span style={{ fontSize: '10px', opacity: 0.8 }}>
          Red = Track | Yellow = Inner Corners | Boxes = Start | Diamonds = Home
        </span>
      </div>
    </div>
  );
}

export default GameBoard;
