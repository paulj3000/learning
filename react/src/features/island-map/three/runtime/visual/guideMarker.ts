import {
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
  type Camera,
  type Object3D,
} from 'three';

/**
 * GitHub #221: the soft marker over the child's next activity. A glowing ring on the ground
 * around the entity and a small chevron floating above it, pointing down. The host decides
 * which entity (region play: the next unsolved, unlocked puzzle); the engine only draws it. It
 * never grades, decides progression or blocks anything: it is never raycast and has no collider.
 *
 * - **Pulse:** after a world change opens the way, the host pulses the marker for a few
 *   seconds (the ring swells and brightens).
 * - **Reduced motion:** no bob and no swelling; a pulse only brightens the marker.
 * - **Bearing:** where the target is on screen, for the HUD's edge arrow when it is off screen.
 */

export const GUIDE_MARKER_NAME = 'guide-marker';
export const DEFAULT_PULSE_SECONDS = 3;
const COLOUR = 0xffd166;
const RING_INNER = 0.55;
const RING_OUTER = 0.75;
const RING_LIFT = 0.03;
const CHEVRON_HEIGHT = 2.1;
const BOB_METRES = 0.12;
const BOB_HZ = 0.6;
const RESTING_OPACITY = 0.55;
const PULSE_OPACITY = 0.95;
/** Inside this share of the half-screen counts as on screen (no arrow at the very edge). */
const ON_SCREEN_LIMIT = 0.85;

export interface GuideBearing {
  /** The target is in front of the camera and inside the screen. */
  onScreen: boolean;
  /** Screen direction to the target from the centre: 0 is up, positive turns clockwise. */
  angle: number;
}

export interface GuideMarker {
  readonly group: Group;
  /** The object to mark (its world position, followed each frame), or `null` to hide. */
  setTarget(root: Object3D | null): void;
  /** Swells and brightens the marker for `seconds` (brightens only, under reduced motion). */
  pulse(seconds?: number): void;
  update(deltaSeconds: number): void;
  /** `null` with no target. */
  bearing(camera: Camera): GuideBearing | null;
  dispose(): void;
}

export function createGuideMarker(options: { reducedMotion: boolean }): GuideMarker {
  const group = new Group();
  group.name = GUIDE_MARKER_NAME;
  group.visible = false;
  const ringMaterial = new MeshBasicMaterial({
    color: COLOUR,
    transparent: true,
    opacity: RESTING_OPACITY,
    depthWrite: false,
    side: DoubleSide,
  });
  const ringGeometry = new RingGeometry(RING_INNER, RING_OUTER, 40);
  ringGeometry.rotateX(-Math.PI / 2);
  const ring = new Mesh(ringGeometry, ringMaterial);
  ring.position.y = RING_LIFT;
  ring.renderOrder = 2;
  const chevronMaterial = new MeshBasicMaterial({
    color: COLOUR,
    transparent: true,
    opacity: RESTING_OPACITY + 0.2,
    depthWrite: false,
  });
  const chevronGeometry = new ConeGeometry(0.18, 0.32, 4);
  chevronGeometry.rotateX(Math.PI); // point down at the entity
  const chevron = new Mesh(chevronGeometry, chevronMaterial);
  chevron.position.y = CHEVRON_HEIGHT;
  for (const mesh of [ring, chevron]) {
    mesh.raycast = () => undefined; // never focused, never blocks a ray
    group.add(mesh);
  }

  let target: Object3D | null = null;
  let elapsed = 0;
  let pulseLeft = 0;
  let pulseLength = 0;
  const where = new Vector3();
  const projected = new Vector3();

  function follow(): void {
    if (!target) return;
    target.getWorldPosition(where);
    group.position.set(where.x, where.y, where.z);
  }

  return {
    group,
    setTarget(root) {
      target = root;
      group.visible = Boolean(root);
      pulseLeft = 0;
      follow();
    },
    pulse(seconds = DEFAULT_PULSE_SECONDS) {
      if (!target) return;
      pulseLeft = Math.max(0, seconds);
      pulseLength = pulseLeft;
    },
    update(deltaSeconds) {
      if (!target) return;
      follow();
      elapsed += deltaSeconds;
      pulseLeft = Math.max(0, pulseLeft - deltaSeconds);
      const pulsing = pulseLeft > 0;
      const opacity = pulsing ? PULSE_OPACITY : RESTING_OPACITY;
      ringMaterial.opacity = opacity;
      chevronMaterial.opacity = Math.min(1, opacity + 0.2);
      if (options.reducedMotion) {
        ring.scale.setScalar(1);
        chevron.position.y = CHEVRON_HEIGHT;
        return;
      }
      chevron.position.y = CHEVRON_HEIGHT + Math.sin(elapsed * Math.PI * 2 * BOB_HZ) * BOB_METRES;
      // A swell that starts and ends at 1: two gentle beats a second while pulsing.
      const swell =
        pulsing && pulseLength > 0
          ? 1 + 0.35 * Math.abs(Math.sin((pulseLength - pulseLeft) * Math.PI * 2))
          : 1;
      ring.scale.setScalar(swell);
    },
    bearing(camera) {
      if (!target) return null;
      follow();
      projected.set(group.position.x, group.position.y + 1, group.position.z);
      camera.updateMatrixWorld();
      projected.project(camera);
      // Behind the camera, the projection mirrors: turn it back so the arrow points the right way.
      const behind = projected.z > 1;
      const x = behind ? -projected.x : projected.x;
      const y = behind ? -projected.y : projected.y;
      const onScreen = !behind && Math.abs(x) <= ON_SCREEN_LIMIT && Math.abs(y) <= ON_SCREEN_LIMIT;
      return { onScreen, angle: Math.atan2(x, y) };
    },
    dispose() {
      ringGeometry.dispose();
      chevronGeometry.dispose();
      ringMaterial.dispose();
      chevronMaterial.dispose();
      group.removeFromParent();
    },
  };
}
