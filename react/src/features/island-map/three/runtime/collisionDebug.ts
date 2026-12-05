import {
  Box3,
  Box3Helper,
  Color,
  CylinderGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Vector3,
  type Object3D,
} from 'three';

/**
 * A development-only collision view (Defect 2 follow-up). Off by default, never in a production
 * build, and never a child-facing control: it is switched on only by a developer, locally, with
 *
 * - `?debug` on the play URL (the whole debug mode: this view, the gameplay event log and the
 *   diagnostics; also `localStorage.setItem('lai.debug', '1')`), or
 * - `?collisionDebug=1` on the play URL (this view only), or
 * - `localStorage.setItem('lai.collisionDebug', '1')` in the browser console,
 *
 * and only when Vite serves a development build (`import.meta.env.DEV`; `vite build` replaces it
 * with `false`, so the branch that creates the overlay is removed from production bundles).
 *
 * It draws, in the 3D scene:
 * - the child's collision footprint as a cylinder (radius + skin, body height), green;
 * - the authoritative feet position (the controller's), a white dot;
 * - the avatar's render position, a magenta dot (on top of the white one when in sync);
 * - the camera's follow/aim point, a yellow dot;
 * - solid colliders within `NEARBY_METRES` as red boxes, jumpable ones as orange boxes;
 * - the manifest's trigger zones (walk-in areas, saved checkpoints) as blue rectangles;
 *
 * and a small text panel with the child's coordinates, facing, velocity, the zones the child
 * stands in, the movement state, gait speed and camera distance. It only reads the engine;
 * nothing it does can move the child or change a collider.
 */

export const COLLISION_DEBUG_QUERY = 'collisionDebug';
/** The whole debug mode: `?debug` (or `?debug=1`) on the play URL. */
export const DEBUG_QUERY = 'debug';
export const DEBUG_STORAGE_KEY = 'lai.debug';
export const COLLISION_DEBUG_STORAGE_KEY = 'lai.collisionDebug';
/** Colliders nearer than this to the child are drawn, metres. */
export const NEARBY_METRES = 6;
/** How often the nearby-collider set is rebuilt, seconds. */
const REFRESH_SECONDS = 0.25;

/**
 * Whether the overlay is on. Pure, so it is testable: `dev` is `import.meta.env.DEV`, `search`
 * the page's query string, `storage` the page's localStorage (absent or throwing: off).
 */
export function collisionDebugEnabled(
  dev: boolean,
  search: string,
  storage?: Pick<Storage, 'getItem'> | null,
): boolean {
  if (!dev) return false;
  try {
    if (new URLSearchParams(search).get(COLLISION_DEBUG_QUERY) === '1') return true;
  } catch {
    // an unreadable query string: fall through to storage
  }
  try {
    return storage?.getItem(COLLISION_DEBUG_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Whether the whole debug mode is on: `?debug`, `?debug=1` or `?debug=true` on the URL (not
 * `?debug=0` or `?debug=false`), or the `lai.debug` localStorage flag. Like the collision view,
 * a production build never turns it on (`dev` is `import.meta.env.DEV`). Pure; never throws.
 */
export function debugModeEnabled(
  dev: boolean,
  search: string,
  storage?: Pick<Storage, 'getItem'> | null,
): boolean {
  if (!dev) return false;
  try {
    const value = new URLSearchParams(search).get(DEBUG_QUERY);
    if (value !== null) return value !== '0' && value.toLowerCase() !== 'false';
  } catch {
    // an unreadable query string: fall through to storage
  }
  try {
    return storage?.getItem(DEBUG_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/** A trigger zone as the overlay draws it: a floor rectangle, x and z in metres. */
export interface DebugZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** How tall a zone's outline is drawn, metres (zones are floor rectangles). */
export const ZONE_OUTLINE_HEIGHT = 2;

const fixed = (value: number, digits = 2) => (Number.isFinite(value) ? value.toFixed(digits) : '?');

/** The coordinate line, e.g. `pos 1.25 0.00 -3.40 | yaw 90°`. Pure, for tests and the panel. */
export function formatDebugPosition(
  feet: { x: number; y: number; z: number },
  yawRadians?: number,
): string {
  const yaw =
    yawRadians === undefined || !Number.isFinite(yawRadians)
      ? ''
      : ` | yaw ${Math.round(((((yawRadians * 180) / Math.PI) % 360) + 360) % 360)}°`;
  return `pos ${fixed(feet.x)} ${fixed(feet.y)} ${fixed(feet.z)}${yaw}`;
}

export interface CollisionDebugFrame {
  feet: { x: number; y: number; z: number };
  avatar: { x: number; y: number; z: number } | null;
  aim: { x: number; y: number; z: number };
  radius: number;
  skin: number;
  bodyHeight: number;
  colliders: readonly Box3[];
  jumpable: ReadonlySet<Box3>;
  movementState: string;
  locomotionSpeed: number;
  cameraMode: string;
  cameraDistance: number;
  /** The controller's facing, radians. */
  yaw?: number;
  /** Horizontal and vertical velocity, m/s. */
  velocity?: { horizontal: number; vertical: number };
  grounded?: boolean;
  /** The manifest's trigger zones; drawn once, then only re-read for "in zones". */
  zones?: readonly DebugZone[];
}

export interface CollisionDebugOverlay {
  readonly root: Group;
  update(deltaSeconds: number, frame: CollisionDebugFrame): void;
  /** The status line, as last written (also shown in `label` when a parent was given). */
  readonly status: () => string;
  dispose(): void;
}

function dot(color: number, radius = 0.06): Mesh {
  const mesh = new Mesh(
    new SphereGeometry(radius, 8, 6),
    new MeshBasicMaterial({ color, depthTest: false }),
  );
  mesh.renderOrder = 999;
  return mesh;
}

export function createCollisionDebugOverlay(parent?: HTMLElement | null): CollisionDebugOverlay {
  const root = new Group();
  root.name = 'collision-debug';

  const footprint = new LineSegments(
    new EdgesGeometry(new CylinderGeometry(1, 1, 1, 24, 1, true)),
    new LineBasicMaterial({ color: 0x33dd55, depthTest: false }),
  );
  footprint.name = 'collision-debug:footprint';
  const feet = dot(0xffffff, 0.07);
  feet.name = 'collision-debug:feet';
  const avatar = dot(0xff33cc, 0.05);
  avatar.name = 'collision-debug:avatar';
  const aim = dot(0xffdd33);
  aim.name = 'collision-debug:aim';
  const boxes = new Group();
  boxes.name = 'collision-debug:colliders';
  const zoneGroup = new Group();
  zoneGroup.name = 'collision-debug:zones';
  root.add(footprint, feet, avatar, aim, boxes, zoneGroup);
  let drawnZones: readonly DebugZone[] | undefined;
  const zoneColor = new Color(0x4da6ff);

  let label: HTMLDivElement | null = null;
  if (parent) {
    label = document.createElement('div');
    label.setAttribute('data-testid', 'collision-debug');
    label.setAttribute('aria-hidden', 'true');
    Object.assign(label.style, {
      position: 'absolute',
      left: '8px',
      bottom: '8px',
      padding: '2px 6px',
      font: '12px monospace',
      color: '#fff',
      background: 'rgba(0,0,0,0.6)',
      pointerEvents: 'none',
      whiteSpace: 'pre',
      zIndex: '50',
    });
    parent.appendChild(label);
  }

  let sinceRefresh = Number.POSITIVE_INFINITY;
  let status = '';
  const solid = new Color(0xff3333);
  const hop = new Color(0xff9933);

  function clearGroup(group: Group): void {
    for (const child of [...group.children] as Object3D[]) {
      group.remove(child);
      const helper = child as Box3Helper;
      helper.geometry.dispose();
      (helper.material as LineBasicMaterial).dispose();
    }
  }
  const clearBoxes = () => clearGroup(boxes);

  function drawZones(zones: readonly DebugZone[], groundY: number): void {
    clearGroup(zoneGroup);
    drawnZones = zones;
    for (const zone of zones) {
      const helper = new Box3Helper(
        new Box3(
          new Vector3(zone.minX, groundY, zone.minZ),
          new Vector3(zone.maxX, groundY + ZONE_OUTLINE_HEIGHT, zone.maxZ),
        ),
        zoneColor,
      );
      helper.name = `collision-debug:zone:${zone.id}`;
      zoneGroup.add(helper);
    }
  }

  return {
    root,
    status: () => status,
    update(deltaSeconds, frame) {
      const reach = frame.radius + frame.skin;
      footprint.scale.set(reach, frame.bodyHeight, reach);
      footprint.position.set(frame.feet.x, frame.feet.y + frame.bodyHeight / 2, frame.feet.z);
      feet.position.set(frame.feet.x, frame.feet.y + 0.02, frame.feet.z);
      avatar.visible = frame.avatar !== null;
      if (frame.avatar) avatar.position.set(frame.avatar.x, frame.avatar.y + 0.05, frame.avatar.z);
      aim.position.set(frame.aim.x, frame.aim.y, frame.aim.z);

      // Zones are static: drawn once, at the height the child first stood on.
      if (frame.zones && frame.zones !== drawnZones) drawZones(frame.zones, frame.feet.y);

      sinceRefresh += Number.isFinite(deltaSeconds) ? deltaSeconds : 0;
      if (sinceRefresh >= REFRESH_SECONDS) {
        sinceRefresh = 0;
        clearBoxes();
        for (const box of frame.colliders) {
          const dx = Math.max(box.min.x - frame.feet.x, 0, frame.feet.x - box.max.x);
          const dz = Math.max(box.min.z - frame.feet.z, 0, frame.feet.z - box.max.z);
          if (Math.hypot(dx, dz) > NEARBY_METRES) continue;
          // A copy: the helper must never hold (or change) the controller's own box.
          boxes.add(new Box3Helper(box.clone(), frame.jumpable.has(box) ? hop : solid));
        }
      }

      const drift = frame.avatar
        ? Math.hypot(frame.avatar.x - frame.feet.x, frame.avatar.z - frame.feet.z)
        : 0;
      const inside = (frame.zones ?? [])
        .filter(
          (zone) =>
            frame.feet.x >= zone.minX &&
            frame.feet.x <= zone.maxX &&
            frame.feet.z >= zone.minZ &&
            frame.feet.z <= zone.maxZ,
        )
        .map((zone) => zone.id);
      const motion = frame.velocity
        ? ` | vel h ${fixed(frame.velocity.horizontal)} v ${fixed(frame.velocity.vertical)} m/s`
        : '';
      const ground = frame.grounded === undefined ? '' : frame.grounded ? ' | grounded' : ' | air';
      status =
        `${formatDebugPosition(frame.feet, frame.yaw)}${motion}${ground}\n` +
        (frame.zones ? `zones: ${inside.length > 0 ? inside.join(', ') : 'none'}\n` : '') +
        `${frame.movementState} ${frame.locomotionSpeed.toFixed(2)} m/s` +
        ` | r ${frame.radius.toFixed(2)}+${frame.skin.toFixed(2)}` +
        ` | avatar drift ${drift.toFixed(3)} m` +
        ` | ${frame.cameraMode} ${frame.cameraDistance.toFixed(2)} m`;
      if (label) label.textContent = status;
    },
    dispose() {
      clearBoxes();
      clearGroup(zoneGroup);
      root.parent?.remove(root);
      footprint.geometry.dispose();
      (footprint.material as LineBasicMaterial).dispose();
      for (const mesh of [feet, avatar, aim]) {
        mesh.geometry.dispose();
        (mesh.material as MeshBasicMaterial).dispose();
      }
      label?.remove();
    },
  };
}
