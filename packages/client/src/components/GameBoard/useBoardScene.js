import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { createCameraRig } from './cameraRig';
import { getStartSlotPosition3D } from '../../utils/positionCalculator';
import {
  initDebugVisualization,
  removeDebugVisualization,
  toggleDebugVisualization
} from '../../utils/debugVisualization';

import gameFieldModel from '../../assets/models/game_field.glb';
import gameFieldTexture from '../../assets/textures/Texture_Color.001.png';

// Board debug markers (press D) are a development aid only
export const DEBUG_AVAILABLE = process.env.NODE_ENV === 'development';

// Base camera distance relative to the board size, and how far the player may zoom from it
const VIEW_DISTANCE = 1.35;
const ZOOM_RANGE = [0.45, 1.6];
// Share of the screen (from the center to each edge) the whole board must fit in
const FIT_MARGIN = 0.94;

// Which board edge a player sits at: each start area lies along the edge of its own arm,
// so the dominant axis of the start slots' center points to that edge
const playerSide = (playerId) => {
  const slots = [1, 2, 3, 4, 5, 6].map(slot => getStartSlotPosition3D(playerId, slot));
  const x = slots.reduce((sum, p) => sum + p.x, 0);
  const z = slots.reduce((sum, p) => sum + p.z, 0);
  return Math.abs(x) > Math.abs(z) ? [Math.sign(x), 0] : [0, Math.sign(z)];
};

// Camera position behind `playerId`'s edge of the board (null = diagonal overview), 45° above it
const baseCameraPosition = (playerId, distance) => {
  const [ox, oz] = playerId ? playerSide(playerId) : [Math.SQRT1_2, Math.SQRT1_2];
  const ground = distance * Math.SQRT1_2;
  return new THREE.Vector3(ox * ground, ground, oz * ground);
};

// Camera distance, never closer than `minimum`, at which the whole board fits on screen when
// seen from a player's side. Narrow (portrait) screens need the camera further back.
const fitDistance = (camera, boardBox, minimum) => {
  const corners = [];
  for (const x of [boardBox.min.x, boardBox.max.x]) {
    for (const y of [boardBox.min.y, boardBox.max.y]) {
      for (const z of [boardBox.min.z, boardBox.max.z]) corners.push(new THREE.Vector3(x, y, z));
    }
  }
  const probe = camera.clone();
  const fits = () => corners.every(corner => {
    const p = corner.clone().project(probe);
    return Math.abs(p.x) <= FIT_MARGIN && Math.abs(p.y) <= FIT_MARGIN;
  });

  let distance = minimum;
  for (let i = 0; i < 60; i++, distance *= 1.04) {
    probe.position.copy(baseCameraPosition(1, distance)); // the board is square: any side will do
    probe.lookAt(0, 0, 0);
    probe.updateMatrixWorld();
    if (fits()) break;
  }
  return distance;
};

const loadTexture = () => new Promise((resolve) => {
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

const loadModel = () => new Promise((resolve, reject) => {
  new GLTFLoader().load(gameFieldModel, resolve, undefined, reject);
});

// Sets up the Three.js renderer, camera, lights and board model inside `containerRef`.
// The camera rests facing the board from `viewerPlayerId`'s side (null = default diagonal view)
// and turns smoothly when the viewer changes.
export function useBoardScene(containerRef, viewerPlayerId) {
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rigRef = useRef(null);
  const viewDistanceRef = useRef(null); // known once the model has loaded
  const frameBoardRef = useRef(null);   // sets the view distance for the current screen shape
  const [debugVisible, setDebugVisible] = useState(false);

  const viewerRef = useRef(viewerPlayerId);
  viewerRef.current = viewerPlayerId;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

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
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    container.appendChild(renderer.domElement);

    // Orbit Controls - only active while looking around (see cameraRig)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.maxPolarAngle = Math.PI / 2.2; // Prevent going below board
    const rig = createCameraRig(camera, controls);
    rigRef.current = rig;

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2);
    directionalLight.position.set(5, 10, 5);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    const directionalLight2 = new THREE.DirectionalLight(0xffffff, 0.5);
    directionalLight2.position.set(-5, 5, -5);
    scene.add(directionalLight2);

    let disposed = false;
    Promise.all([loadTexture(), loadModel()])
      .then(([texture, gltf]) => {
        if (disposed) return;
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

        const boardBox = new THREE.Box3().setFromObject(model);
        const baseDistance = maxDim * scale * VIEW_DISTANCE * Math.SQRT2;
        frameBoardRef.current = () => {
          const distance = fitDistance(camera, boardBox, baseDistance);
          viewDistanceRef.current = distance;
          controls.minDistance = distance * ZOOM_RANGE[0];
          controls.maxDistance = distance * ZOOM_RANGE[1];
          rig.setBase(baseCameraPosition(viewerRef.current, distance), { animate: false });
        };
        frameBoardRef.current();

        if (DEBUG_AVAILABLE) {
          const debugGroup = initDebugVisualization(scene);
          if (debugGroup) debugGroup.visible = false;
        }
      })
      .catch((error) => {
        console.error('Error loading assets:', error);
      });

    // Animation loop
    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      rig.update();
      renderer.render(scene, camera);
    };
    animate();

    // Handle window resize
    const handleResize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
      frameBoardRef.current?.(); // e.g. a phone turned between portrait and landscape
    };
    window.addEventListener('resize', handleResize);

    // Keyboard handler for debug toggle
    const handleKeyDown = (event) => {
      if (DEBUG_AVAILABLE && (event.key === 'd' || event.key === 'D')) {
        setDebugVisible(toggleDebugVisualization(scene));
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Cleanup
    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      removeDebugVisualization(scene);
      rig.dispose();
      controls.dispose();

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      sceneRef.current = null;
      cameraRef.current = null;
      rigRef.current = null;
      viewDistanceRef.current = null;
      frameBoardRef.current = null;
    };
  }, [containerRef]);

  // Turn to the new viewer's side (local games follow the current player)
  useEffect(() => {
    const distance = viewDistanceRef.current;
    if (rigRef.current && distance) {
      rigRef.current.setBase(baseCameraPosition(viewerPlayerId, distance), { animate: true });
    }
  }, [viewerPlayerId]);

  return { sceneRef, cameraRef, debugVisible };
}
