import type { AnimationClip, Object3D } from 'three';
import type { RuntimeVariant } from '../contracts/types';
import type { AnimationState } from '../contracts/vocabulary';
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
}

function clipNames(clips: readonly AnimationClip[]): Set<string> {
  return new Set(clips.map((c) => c.name));
}

/** Wraps the loaded clone. The clone's release now belongs to the instance. */
export function buildNpcCharacter(
  loaded: LoadedNpcModel,
  variant: RuntimeVariant | null,
  options: NpcCharacterOptions,
  runtime: { reducedMotion: () => boolean; onFinished: (state: AnimationState) => void },
): BuiltCharacter {
  const ownMap: Partial<Record<AnimationState, string>> = { ...(variant?.animationMap ?? {}) };
  const animations: AnimationClip[] = [...loaded.animations];
  let animationMap = ownMap;
  let sockets: Partial<Record<SocketId, SocketSpec>> = {};
  let usedLibrary = false;

  const rigId = options.rigId ?? HUMANOID_RIG_ID;
  const report = checkHumanoidRig(loaded.scene);
  if (!report.ok) {
    options.onDiagnostic?.('rig_incompatible');
  } else {
    const joints = report.jointMap as JointMap;
    sockets = socketsFromJointMap(joints, options.socketOffsets);
    if (options.library?.has(rigId)) {
      const bound = options.library.bind(rigId, loaded.scene, { joints });
      const own = clipNames(animations);
      const merged = { ...animationMap };
      for (const [state, name] of Object.entries(bound.animationMap) as [
        AnimationState,
        string,
      ][]) {
        const hasOwn = ownMap[state] !== undefined && own.has(ownMap[state]!);
        if (hasOwn) continue; // the variant's own clip for that state wins
        if (own.has(name)) continue; // never shadow a differently-authored clip of the same name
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
    sockets,
  });
  return { instance, usedLibrary };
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
