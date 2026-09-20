import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import gameFieldModel from '../assets/models/game_field.glb';
import gameFieldTexture from '../assets/textures/Texture_Color.001.png';

function ThreeDemo() {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // If renderer already exists and is attached, skip
    if (rendererRef.current && container.contains(rendererRef.current.domElement)) {
      return;
    }

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);

    // Camera
    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / container.clientHeight,
      0.01,
      10000
    );
    camera.position.set(10, 10, 10);
    camera.lookAt(0, 0, 0);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    rendererRef.current = renderer;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    container.appendChild(renderer.domElement);

    // Orbit Controls for better camera interaction
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 0.5;
    controls.maxDistance = 100;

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

    // Add grid helper for reference
    const gridHelper = new THREE.GridHelper(10, 10, 0x444466, 0x333355);
    scene.add(gridHelper);


    // Load texture and model using Promises for proper sequencing
    const textureLoader = new THREE.TextureLoader();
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

    // Load both assets then set up the scene
    Promise.all([loadTexture(), loadModel()])
      .then(([texture, gltf]) => {
        const model = gltf.scene;

        // Get model bounds
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());

        // Apply texture to all meshes
        model.traverse((child) => {
          if (child.isMesh) {
            child.material = new THREE.MeshStandardMaterial({
              map: texture,
              metalness: 0.1,
              roughness: 0.8,
              side: THREE.DoubleSide,
            });
          }
        });

        // Center the model at origin
        model.position.set(-center.x, -center.y, -center.z);

        // Calculate scale to fit model in view
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 4 / maxDim;
        model.scale.setScalar(scale);

        scene.add(model);

        // Position camera to see the model
        const distance = maxDim * scale * 2;
        camera.position.set(distance, distance, distance);
        camera.lookAt(0, 0, 0);
        controls.target.set(0, 0, 0);
        controls.update();
      })
      .catch((error) => {
        console.error('Error loading assets:', error);
      });

    // Animation loop
    const animate = () => {
      requestAnimationFrame(animate);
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

    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize);
      controls.dispose();

      if (container && renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100vh',
        overflow: 'hidden',
        cursor: 'grab',
      }}
    />
  );
}

export default ThreeDemo;
