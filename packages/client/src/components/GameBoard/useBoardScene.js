import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import {
  initDebugVisualization,
  removeDebugVisualization,
  toggleDebugVisualization
} from '../../utils/debugVisualization';

import gameFieldModel from '../../assets/models/game_field.glb';
import gameFieldTexture from '../../assets/textures/Texture_Color.001.png';

// Board debug markers (press D) are a development aid only
export const DEBUG_AVAILABLE = process.env.NODE_ENV === 'development';

// Camera XZ offset per player
// Blue  (1, NW) and Red  (4, SW) are both on the left side → both view from east (+X)
// Yellow(2, NE) and Green(3, SE) are both on the right side → Yellow from south, Green from west
const PLAYER_CAMERA_OFFSETS = {
  1: [ 1,  0], // Blue:   camera from east  → Blue appears upper-left
  2: [ 0,  1], // Yellow: camera from south
  3: [-1,  0], // Green:  camera from west
  4: [ 1,  0], // Red:    camera from east  → Red  appears upper-right (avoids Yellow territory)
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
// The camera faces the board from `viewerPlayerId`'s side (null = default diagonal view).
export function useBoardScene(containerRef, viewerPlayerId) {
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const [debugVisible, setDebugVisible] = useState(false);

  // Only read once the model has loaded; the board is not re-oriented mid-game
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

    // Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 2;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI / 2.2; // Prevent going below board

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

        const distance = maxDim * scale * 2;
        const [ox, oz] = PLAYER_CAMERA_OFFSETS[viewerRef.current] ?? [1, 1];
        camera.position.set(ox * distance, distance, oz * distance);
        camera.lookAt(0, 0, 0);
        controls.target.set(0, 0, 0);
        controls.update();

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
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Handle window resize
    const handleResize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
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
      controls.dispose();

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      sceneRef.current = null;
      cameraRef.current = null;
    };
  }, [containerRef]);

  return { sceneRef, cameraRef, debugVisible };
}
