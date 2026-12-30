import type { AnimationClip, Object3D } from 'three';
import type { RuntimeVariant } from '../contracts/types';
import { ANIMATION_STATES, type AnimationState } from '../contracts/vocabulary';
import type { AnimationLibrary } from './animationLibrary';
import {
  createCharacterInstance,
  SOCKET_IDS,
  type CharacterInstance,
  type SocketId,
  type SocketSpec,
} from './characterInstance';
import type { LoadedNpcModel, NpcModelLoader } from './createNpcRuntime';
import {
  HUMANOID_RIG_ID,
  checkHumanoidRig,
  type JointMap,
  type SemanticJoint,
} from './rigCompatibility';

/**
 * An NPC through the Character and Avatar Engine (CAE-02, cae.v0 rev 2).
 *
 * `createNpcRuntime` calls this only when it was given `options.character`; without it the
 * runtime is exactly what it was. The model, the animator and the loader are the existing ones:
 * this wraps the loaded clone in a `CharacterInstance`, lets the shared animation library fill
 * the states the variant has no clip for, and attaches the variant's ACCESSORY extras to
 * canonical sockets. Every step has a fallback: an incompatible rig keeps the model's own clips,
 * an extra that fails to load or has an unknown socket is skipped, and none of it ever blocks
 * the NPC from appearing or being talked to.
 *
 * Diagnostics are stable codes only: no asset id, path, name or child data.
 */

export interface NpcCharacterOptions {
  /** Shared clips by rig id. Without it (or without the rig) the model plays its own clips. */
  library?: AnimationLibrary;
  /** Default `LAI-Humanoid-v1`. */
  rigId?: string;
  /** Per-socket offsets from the rig spec, keyed by canonical socket id. */
  socketOffsets?: Partial<Record<SocketId, Omit<SocketSpec, 'node'>>>;
  /** Called with a stable code when a fallback was taken. */
  onDiagnostic?: (code: CharacterDiagnostic, subject?: string) => void;
}

export type CharacterDiagnostic =
  | 'rig_incompatible'
  | 'rig_library_missing'
  | 'extra_unknown_socket'
  | 'extra_load_failed'
  | 'extra_refused';

/** `hand.left`, `hand_left` and `Hand-Left` all name the socket `hand_left`. */
export function normaliseAttachPoint(value: string): SocketId | null {
  const key = value
    .trim()
    .toLowerCase()
    .replace(/[.\- ]/g, '_');
  return (SOCKET_IDS as readonly string[]).includes(key) ? (key as SocketId) : null;
}

const SOCKET_JOINT: Readonly<Record<SocketId, SemanticJoint>> = {
  head: 'head',
  back: 'chest',
  hand_left: 'leftHand',
  hand_right: 'rightHand',
  feet: 'leftFoot',
};

/** The socket table for a rig: each canonical socket on the joint the joint map names. */
export function socketsFromJointMap(
  joints: Readonly<Partial<Record<SemanticJoint, string>>>,
  offsets: NpcCharacterOptions['socketOffsets'] = {},
): Partial<Record<SocketId, SocketSpec>> {
  const out: Partial<Record<SocketId, SocketSpec>> = {};
  for (const id of SOCKET_IDS) {
    const node = joints[SOCKET_JOINT[id]];
    if (node) out[id] = { node, ...offsets[id] };
  }
  return out;
}

export interface BuiltCharacter {
  instance: CharacterInstance;
  /** The rig matched and the library supplied clips. */
  usedLibrary: boolean;
  /** State to clip name after the library filled the gaps; what the animator was given. */
  animationMap: Partial<Record<AnimationState, string>>;
}

function clipNames(clips: readonly AnimationClip[]): Set<string> {
  return new Set(clips.map((c) => c.name));
}

/**
 * The one place a character is built, for NPCs and the player alike. Wraps the loaded clone
 * (whose release now belongs to the instance). `ownMap` is the model's own state-to-clip map;
 * the library only fills states it leaves out. `sockets` replace the rig-derived socket for the
 * same id (a model whose customization names its own attach nodes).
 */
export function buildCharacter(
  loaded: LoadedNpcModel,
  ownMap: Partial<Record<AnimationState, string>>,
  options: NpcCharacterOptions,
  runtime: { reducedMotion: () => boolean; onFinished?: (state: AnimationState) => void },
  sockets: Partial<Record<SocketId, SocketSpec>> = {},
): BuiltCharacter {
  const animations: AnimationClip[] = [...loaded.animations];
  let animationMap: Partial<Record<AnimationState, string>> = { ...ownMap };
  let rigSockets: Partial<Record<SocketId, SocketSpec>> = {};
  let usedLibrary = false;

  const rigId = options.rigId ?? HUMANOID_RIG_ID;
  const report = checkHumanoidRig(loaded.scene);
  if (!report.ok) {
    options.onDiagnostic?.('rig_incompatible');
  } else {
    const joints = report.jointMap as JointMap;
    rigSockets = socketsFromJointMap(joints, options.socketOffsets);
    if (options.library?.has(rigId)) {
      const bound = options.library.bind(rigId, loaded.scene, { joints });
      const own = clipNames(animations);
      const merged = { ...animationMap };
      for (const [state, name] of Object.entries(bound.animationMap) as [
        AnimationState,
        string,
      ][]) {
        if (!(ANIMATION_STATES as readonly string[]).includes(state)) continue; // not an NPC state
        const hasOwn = ownMap[state] !== undefined && own.has(ownMap[state]!);
        if (hasOwn) continue; // the model's own clip for that state wins
        if (own.has(name)) {
          // The model authors a clip of that very name: never shadow it with the library's, but
          // the state still plays it (a variant map that does not list the state is not a veto).
          merged[state] = name;
          continue;
        }
        const clip = bound.animations.find((c) => c.name === name);
        if (!clip) continue;
        if (!animations.includes(clip)) animations.push(clip);
        merged[state] = name;
        usedLibrary = true;
      }
      animationMap = merged;
    } else if (options.library) {
      options.onDiagnostic?.('rig_library_missing');
    }
  }
  const instance = createCharacterInstance({
    model: { ...loaded, animations },
    animationMap,
    reducedMotion: runtime.reducedMotion,
    onFinished: runtime.onFinished,
    sockets: { ...rigSockets, ...sockets },
  });
  // What a browser check reads (the e2e probe's `characters()`); never used by gameplay.
  instance.root.userData[CAE_CHARACTER_REPORT] = (): CaeCharacterReport => {
    let skeleton: string | null = null;
    instance.root.traverse((node) => {
      const skin = node as { isSkinnedMesh?: boolean; skeleton?: { uuid: string } };
      if (skeleton === null && skin.isSkinnedMesh && skin.skeleton) skeleton = skin.skeleton.uuid;
    });
    const snapshot = instance.animator.snapshot();
    return {
      rigCompatible: report.ok,
      usedLibrary,
      skeleton,
      base: snapshot.base,
      clip: snapshot.clip,
      clips: instance.clips.map((clip) => clip.name),
      parts: instance.parts(),
      worn: instance.worn(),
    };
  };
  instance.root.userData[CAE_CHARACTER_PLAY] = (state: AnimationState) =>
    instance.animator.play(state);
  return { instance, usedLibrary, animationMap };
}

/** `userData` key under which a built character reports itself to the e2e probe. */
export const CAE_CHARACTER_REPORT = 'caeCharacter';
/** And the key of the e2e-only command that plays a state on it (the probe's `playCharacter`). */
export const CAE_CHARACTER_PLAY = 'caeCharacterPlay';

export interface CaeCharacterReport {
  rigCompatible: boolean;
  usedLibrary: boolean;
  /** The uuid of the character's own skeleton (two characters never share one). */
  skeleton: string | null;
  base: string;
  clip: string | null;
  clips: string[];
  parts: Record<string, string | undefined>;
  worn: Record<string, string | undefined>;
}

export interface AttachReport {
  attached: number;
  skipped: number;
}

/**
 * Loads and wears the variant's ACCESSORY extras through the same loader (so they share its
 * cache). A failure skips that one extra. `isLive` is asked after each await: if the NPC went
 * away meanwhile the late extra is released instead of attached.
 */
export async function attachAccessories(
  instance: CharacterInstance,
  extras: RuntimeVariant['extras'],
  loadModel: NpcModelLoader,
  signal: AbortSignal,
  options: Pick<NpcCharacterOptions, 'onDiagnostic'> = {},
): Promise<AttachReport> {
  const report: AttachReport = { attached: 0, skipped: 0 };
  for (const extra of extras) {
    if (extra.role !== 'ACCESSORY') continue;
    const socket = normaliseAttachPoint(extra.attachPoint);
    if (!socket) {
      report.skipped += 1;
      options.onDiagnostic?.('extra_unknown_socket');
      continue;
    }
    let loaded: LoadedNpcModel;
    try {
      loaded = await loadModel(extra.asset, signal);
    } catch {
      report.skipped += 1;
      options.onDiagnostic?.('extra_load_failed');
      continue;
    }
    const object: Object3D | undefined = loaded?.scene;
    const release = () => loaded?.release?.();
    if (!object) {
      release();
      report.skipped += 1;
      options.onDiagnostic?.('extra_load_failed');
      continue;
    }
    if (signal.aborted) {
      release();
      return report;
    }
    const worn = instance.wear(socket, { id: extra.asset.assetId, object, dispose: release });
    if (!worn) {
      release();
      report.skipped += 1;
      options.onDiagnostic?.('extra_refused');
      continue;
    }
    report.attached += 1;
  }
  return report;
}
