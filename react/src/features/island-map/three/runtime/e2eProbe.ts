import type { Object3D } from 'three';
import { Box3, Vector3 } from 'three';
import {
  CAE_CHARACTER_PLAY,
  CAE_CHARACTER_REPORT,
  type CaeCharacterReport,
} from '../../../npc-manager/engine/npcCharacter';

/**
 * A probe for the browser acceptance suites (`react/e2e/acceptance`), installed by
 * `createLocationEngine` only when Vite runs with `--mode e2e`. Every other build replaces
 * `import.meta.env.MODE` with its own mode, so the branch that installs it is removed.
 *
 * Playwright cannot steer a first-person walk to an exact spot from pixels, so the probe
 * reports where the player stands and can stand them in front of an entity, facing it. It
 * never interacts, grades or records anything: the test still presses E or taps the prompt,
 * and every outcome comes from the same engine events and server calls a child's would.
 */
export interface E2EProbe {
  player(): { x: number; z: number; yaw: number };
  entities(): { entityId: string; kind: string; x: number; z: number; focusable: boolean }[];
  /** The entity that has focus right now (the reticle or interaction assist), or null. */
  focused(): string | null;
  /** Stands the player `distance` metres from the entity on walkable ground, facing it. */
  standFacing(entityId: string, distance?: number): boolean;
  /**
   * Stands the player at a point facing `yaw` (forward is (sin yaw, cos yaw)); walls still hold.
   * `y` (default 0) is the feet height, to put the player on a raised platform top; the controller
   * still resolves gravity and support on its next step.
   */
  standAt(x: number, z: number, yaw: number, y?: number): void;
  /** The player's feet height in metres (0 on the ground, higher on a platform or mid-jump). */
  height(): number;
  /**
   * Every NPC Manager root in the scene (`npc:<placementKey>`), with what the runtime reports
   * about it (`NPC_DIAGNOSTICS` in features/npc-manager/engine/createNpcRuntime.ts).
   */
  npcs(): E2ENpc[];
  /**
   * Every character the Character and Avatar Engine built in the scene (NPCs and the player), as
   * it reports itself, with the named ancestors it hangs under. Empty with the flag off.
   */
  characters(): E2ECharacter[];
  /**
   * Plays `state` on the one built character whose ancestor names include `pathPart` (an `npc:`
   * placement or an entity label), as a realm would. False when none or several match.
   */
  playCharacter(pathPart: string, state: string): boolean;
  /**
   * The bone rotations (quaternion x, y, z, w per bone) of the one built character whose
   * ancestor names include `pathPart`: null when none or several match. Differs between frames
   * only when the skeleton is actually animated.
   */
  characterPose(pathPart: string): number[] | null;
  /** Tilts the view (radians, negative looks down), as dragging to look would. */
  look(pitch: number): void;
  /** Whether a manifest entity is drawn (false while the NPC Manager has taken it over). */
  entityVisible(entityId: string): boolean | null;
  /**
   * A named scene object (scenery and stand-ins are named by entity id; the bridge's crates and
   * logs are `engine.breakable.<id>`, `engine.roller.<id>` and `engine.roller.<id>.lane.<n>`):
   * whether it is drawn, where it is, and its world bounding box. `null` if there is none.
   */
  object(name: string): E2EObject | null;
  /** Every named node in the scene (to find what an entity is called). */
  objectNames(): string[];
  /**
   * LAI-ENV-04: the material on the first mesh under a named object, as drawn now: what the
   * Asset Library material builder applied, or the authored fallback. `null` if there is none.
   */
  material(name: string): E2EMaterial | null;
  /**
   * LAI-ENV-06: what the scene background is now: a flat colour, an equirectangular texture
   * (an Asset Library sky) or a cube texture, with its colour space.
   */
  background(): { kind: 'colour' | 'texture' | 'cube' | 'none'; colorSpace: string | null };
  /** The platform runtime's platforms: whether each is there and has been switched on. */
  platforms(): { id: string; present: boolean; active: boolean }[];
}

export interface E2EObject {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  box: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  } | null;
}

export interface E2ETexture {
  /** Three.js colour space: `srgb` for colour, empty for data (NoColorSpace). */
  colorSpace: string;
  repeat: [number, number];
}

export interface E2EMaterial {
  name: string;
  type: string;
  color: number | null;
  roughness: number | null;
  map: E2ETexture | null;
  normalMap: E2ETexture | null;
}

export interface E2ENpc {
  placementKey: string;
  npcId: string | null;
  x: number;
  z: number;
  yaw: number;
  visible: boolean;
  placeholder: boolean | null;
  animation: {
    base: string;
    overlay: { state: string; priority: number; mode: string } | null;
    clip: string | null;
  } | null;
}

export interface E2ECharacter extends CaeCharacterReport {
  /** Names of the ancestors from the scene down to the model (an entity or `npc:` root among them). */
  path: string[];
  visible: boolean;
  x: number;
  z: number;
}

export interface E2EProbeTarget {
  entityId: string;
  kind: string;
  root: Object3D;
  focusable: boolean;
}

interface E2EProbeDeps {
  controller: {
    position: { x: number; y?: number; z: number; set(x: number, y: number, z: number): void };
    yaw: number;
    pitch: number;
  };
  targets: readonly E2EProbeTarget[];
  walkable: (x: number, z: number) => boolean;
  focused: () => string | null;
  /** The scene graph, searched for NPC Manager roots. */
  scene?: Object3D;
  /** The platform runtime's platforms, read when asked. */
  platforms?: () => readonly { spec: { id: string }; present: boolean; active: boolean }[];
}

interface E2ETextureLike {
  colorSpace: string;
  repeat: { x: number; y: number };
}

function textureOf(texture: E2ETextureLike | null | undefined): E2ETexture | null {
  return texture
    ? { colorSpace: texture.colorSpace, repeat: [texture.repeat.x, texture.repeat.y] }
    : null;
}

const NPC_ROOT = /^npc:/;
const NPC_DIAGNOSTICS = 'npcDiagnostics';

function drawn(object: Object3D): boolean {
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (!node.visible) return false;
  }
  return true;
}

declare global {
  interface Window {
    __laiE2E?: E2EProbe;
  }
}

const DIRECTIONS = 16;

export function installE2EProbe(deps: E2EProbeDeps): () => void {
  const where = new Vector3();
  const probe: E2EProbe = {
    player: () => ({
      x: deps.controller.position.x,
      z: deps.controller.position.z,
      yaw: deps.controller.yaw,
    }),
    entities: () =>
      deps.targets.map((target) => {
        target.root.getWorldPosition(where);
        return {
          entityId: target.entityId,
          kind: target.kind,
          x: where.x,
          z: where.z,
          focusable: target.focusable,
        };
      }),
    focused: deps.focused,
    standFacing(entityId, distance = 1.6) {
      const target = deps.targets.find((candidate) => candidate.entityId === entityId);
      if (!target) return false;
      target.root.getWorldPosition(where);
      for (let step = 0; step < DIRECTIONS; step += 1) {
        const angle = (step / DIRECTIONS) * Math.PI * 2;
        const x = where.x + Math.sin(angle) * distance;
        const z = where.z + Math.cos(angle) * distance;
        if (!deps.walkable(x, z)) continue;
        deps.controller.position.set(x, 0, z);
        // The controller's forward at yaw 0 is +Z, so face along (target - player).
        deps.controller.yaw = Math.atan2(where.x - x, where.z - z);
        deps.controller.pitch = 0;
        return true;
      }
      return false;
    },
    standAt(x, z, yaw, y = 0) {
      deps.controller.position.set(x, y, z);
      deps.controller.yaw = yaw;
      deps.controller.pitch = 0;
    },
    height: () => deps.controller.position.y ?? 0,
    npcs() {
      const found: E2ENpc[] = [];
      deps.scene?.traverse((node) => {
        if (!NPC_ROOT.test(node.name)) return;
        node.getWorldPosition(where);
        const read = node.userData[NPC_DIAGNOSTICS] as
          | (() => {
              npcId: string;
              placeholder: boolean;
              animation: E2ENpc['animation'];
            })
          | undefined;
        const diagnostics = typeof read === 'function' ? read() : null;
        found.push({
          placementKey: node.name.slice(4),
          npcId: diagnostics?.npcId ?? null,
          x: where.x,
          z: where.z,
          yaw: node.rotation.y,
          visible: drawn(node),
          placeholder: diagnostics?.placeholder ?? null,
          animation: diagnostics?.animation ?? null,
        });
      });
      return found;
    },
    characters() {
      const found: E2ECharacter[] = [];
      deps.scene?.traverse((node) => {
        const read = node.userData[CAE_CHARACTER_REPORT] as (() => CaeCharacterReport) | undefined;
        if (typeof read !== 'function') return;
        node.getWorldPosition(where);
        const path: string[] = [];
        for (let up = node.parent; up; up = up.parent) if (up.name) path.unshift(up.name);
        found.push({ ...read(), path, visible: drawn(node), x: where.x, z: where.z });
      });
      return found;
    },
    playCharacter(pathPart, state) {
      const matches: ((s: string) => boolean)[] = [];
      deps.scene?.traverse((node) => {
        const play = node.userData[CAE_CHARACTER_PLAY] as ((s: string) => boolean) | undefined;
        if (typeof play !== 'function') return;
        for (let up: Object3D | null = node; up; up = up.parent) {
          if (up.name.includes(pathPart)) {
            matches.push(play);
            return;
          }
        }
      });
      return matches.length === 1 ? matches[0]!(state) : false;
    },
    characterPose(pathPart) {
      const roots: Object3D[] = [];
      deps.scene?.traverse((node) => {
        if (typeof node.userData[CAE_CHARACTER_REPORT] !== 'function') return;
        for (let up: Object3D | null = node; up; up = up.parent) {
          if (up.name.includes(pathPart)) {
            roots.push(node);
            return;
          }
        }
      });
      if (roots.length !== 1) return null;
      const pose: number[] = [];
      roots[0]!.traverse((node) => {
        if ((node as { isBone?: boolean }).isBone)
          pose.push(node.quaternion.x, node.quaternion.y, node.quaternion.z, node.quaternion.w);
      });
      return pose;
    },
    look(pitch) {
      deps.controller.pitch = pitch;
    },
    object(name) {
      const node = deps.scene?.getObjectByName(name);
      if (!node) return null;
      node.getWorldPosition(where);
      const box = new Box3().setFromObject(node);
      return {
        visible: drawn(node),
        x: where.x,
        y: where.y,
        z: where.z,
        box: box.isEmpty()
          ? null
          : {
              minX: box.min.x,
              maxX: box.max.x,
              minY: box.min.y,
              maxY: box.max.y,
              minZ: box.min.z,
              maxZ: box.max.z,
            },
      };
    },
    material(name) {
      const node = deps.scene?.getObjectByName(name);
      let found: E2EMaterial | null = null;
      node?.traverse((child) => {
        if (found) return;
        const material = (child as { material?: unknown }).material;
        if (!material || Array.isArray(material)) return;
        const m = material as {
          name: string;
          type: string;
          color?: { getHex(): number };
          roughness?: number;
          map?: E2ETextureLike | null;
          normalMap?: E2ETextureLike | null;
        };
        found = {
          name: m.name,
          type: m.type,
          color: m.color ? m.color.getHex() : null,
          roughness: typeof m.roughness === 'number' ? m.roughness : null,
          map: textureOf(m.map),
          normalMap: textureOf(m.normalMap),
        };
      });
      return found;
    },
    background() {
      const background = (deps.scene as { background?: unknown } | undefined)?.background as
        | { isColor?: boolean; isCubeTexture?: boolean; isTexture?: boolean; colorSpace?: string }
        | null
        | undefined;
      if (!background) return { kind: 'none', colorSpace: null };
      if (background.isColor) return { kind: 'colour', colorSpace: null };
      return {
        kind: background.isCubeTexture ? 'cube' : 'texture',
        colorSpace: background.colorSpace ?? null,
      };
    },
    objectNames() {
      const names: string[] = [];
      deps.scene?.traverse((node) => {
        if (node.name) names.push(node.name);
      });
      return names;
    },
    entityVisible(entityId) {
      const target = deps.targets.find((candidate) => candidate.entityId === entityId);
      return target ? drawn(target.root) : null;
    },
    platforms() {
      return (deps.platforms?.() ?? []).map((p) => ({
        id: p.spec.id,
        present: p.present,
        active: p.active,
      }));
    },
  };
  window.__laiE2E = probe;
  return () => {
    if (window.__laiE2E === probe) delete window.__laiE2E;
  };
}
