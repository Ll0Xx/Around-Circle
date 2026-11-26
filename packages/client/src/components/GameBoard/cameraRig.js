import * as THREE from 'three';

const RETURN_DURATION = 500; // ms to glide back to the base view

const lerp = (a, b, t) => a + (b - a) * t;

// Signed angle from a to b, wrapped to (-PI, PI], so returning takes the short way round
const shortestAngle = (a, b) => {
  const d = (b - a) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};

// Holds the camera on a fixed "base" view of the board. Looking around only works while the
// player holds the right mouse button or Space (two fingers on touch); letting go glides back to
// the base angle. Zoom (wheel / pinch) works any time and is kept when gliding back.
// Left clicks and single taps are left to the game.
export function createCameraRig(camera, controls) {
  const target = controls.target;
  let base = null;            // base view as a THREE.Spherical around the target
  let gestureActive = false;  // OrbitControls is rotating right now
  let spaceHeld = false;
  let returning = null;       // { from: Spherical, start: ms } while gliding back

  controls.enableDamping = false; // inertia would keep spinning while we glide back
  controls.enablePan = false;
  controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE };

  const sphericalOf = (position) => new THREE.Spherical().setFromVector3(position.clone().sub(target));

  const glideBack = () => {
    if (!base || gestureActive || spaceHeld) return;
    returning = { from: sphericalOf(camera.position), start: performance.now() };
  };

  const onStart = () => {
    gestureActive = true;
    returning = null;
  };
  const onEnd = () => {
    gestureActive = false;
    glideBack();
  };
  controls.addEventListener('start', onStart);
  controls.addEventListener('end', onEnd);

  const setSpace = (held) => {
    spaceHeld = held;
    controls.mouseButtons.LEFT = held ? THREE.MOUSE.ROTATE : null;
    if (!held) glideBack();
  };
  const onKeyDown = (event) => {
    if (event.code !== 'Space') return;
    event.preventDefault(); // no page scroll / focused button press
    if (!event.repeat) setSpace(true);
  };
  const onKeyUp = (event) => {
    if (event.code !== 'Space') return;
    event.preventDefault();
    setSpace(false);
  };
  const onBlur = () => spaceHeld && setSpace(false);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    // Move the base view; `animate` glides there (unless the player is looking around)
    setBase(position, { animate }) {
      base = sphericalOf(position);
      if (animate) {
        glideBack();
      } else {
        returning = null;
        camera.position.copy(position);
        camera.lookAt(target);
      }
    },

    // Call once per frame
    update() {
      if (returning) {
        const t = Math.min((performance.now() - returning.start) / RETURN_DURATION, 1);
        const k = 1 - Math.pow(1 - t, 3); // ease-out
        const { from } = returning;
        // Radius stays: the player's zoom is kept, only the angle returns
        const view = new THREE.Spherical(
          from.radius,
          lerp(from.phi, base.phi, k),
          from.theta + shortestAngle(from.theta, base.theta) * k
        );
        camera.position.setFromSpherical(view).add(target);
        camera.lookAt(target);
        if (t === 1) returning = null;
      }
      controls.update();
    },

    dispose() {
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    }
  };
}
