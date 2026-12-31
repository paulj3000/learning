import type { AnimationClip } from 'three';
import { CHARACTER_ANIMATION_STATES } from '../contracts/characterVocabulary';
import type { AnimationLibrary } from './animationLibrary';
import { jointMapFromRig } from './rigSpecAdapter';
import type { LoadedNpcModel } from './createNpcRuntime';

/**
 * The server's resolved appearance (cae.v0 section 16): what `GET children/<id>/avatar/` and an
 * NPC release snapshot carry under `appearance` when `LAI_CAE_ENABLED` is on and a composed
 * appearance is published (lai/apps/characters/selection.py `_document`).
 *
 * Untrusted: `parseServedAppearance` returns null for anything that is not that shape, so a bad
 * answer leaves the character drawn as before. Never throws.
 */

export interface ServedRig {
  key: string;
  version: number;
  /** Semantic joint to the file's joint name. */
  joints: Record<string, string>;
  sockets: Record<string, string>;
  /** Canonical socket to `{position metres, rotation Euler degrees, scale > 0}`. */
  socketOffsets: Record<string, unknown>;
  clips: {
    required: string[];
    optional: string[];
    /** State to the clip name inside the shared animation file (default: the state name). */
    names: Record<string, string>;
    /** The Asset Library id of the shared animation file, or null. */
    libraryRef: string | null;
  };
}

export interface ServedPart {
  slot: string;
  key: string;
  kind: string;
  /** Asset reference (`asset-id` or `asset-id@n`) to load through the asset resolver, or null. */
  ref: string | null;
  colour: string | null;
  socket: string | null;
}

export interface ServedAppearance {
  key: string;
  rig: ServedRig;
  baseRef: string | null;
  parts: ServedPart[];
}

type Fields = Record<string, unknown>;
const isObject = (v: unknown): v is Fields =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const strings = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every((s) => typeof s === 'string') ? (v as string[]) : null;
const stringMap = (v: unknown): Record<string, string> | null => {
  if (!isObject(v)) return null;
  return Object.values(v).every((s) => typeof s === 'string')
    ? (v as Record<string, string>)
    : null;
};

export function parseServedAppearance(raw: unknown): ServedAppearance | null {
  if (!isObject(raw) || typeof raw.key !== 'string' || !isObject(raw.rig)) return null;
  const rig = raw.rig;
  if (typeof rig.key !== 'string' || typeof rig.version !== 'number') return null;
  const joints = stringMap(rig.joints);
  const sockets = stringMap(rig.sockets ?? {});
  if (!joints || !sockets) return null;
  const clipsRaw = isObject(rig.clips) ? rig.clips : {};
  const names = stringMap(clipsRaw.names ?? {});
  const required = strings(clipsRaw.required ?? []);
  const optional = strings(clipsRaw.optional ?? []);
  if (!names || !required || !optional) return null;
  if (!Array.isArray(raw.parts)) return null;
  const parts: ServedPart[] = [];
  for (const entry of raw.parts) {
    if (!isObject(entry) || typeof entry.slot !== 'string' || typeof entry.key !== 'string') {
      return null;
    }
    parts.push({
      slot: entry.slot,
      key: entry.key,
      kind: typeof entry.kind === 'string' ? entry.kind : '',
      ref: typeof entry.ref === 'string' ? entry.ref : null,
      colour: typeof entry.colour === 'string' ? entry.colour : null,
      socket: typeof entry.socket === 'string' ? entry.socket : null,
    });
  }
  return {
    key: raw.key,
    baseRef: typeof raw.baseRef === 'string' ? raw.baseRef : null,
    parts,
    rig: {
      key: rig.key,
      version: rig.version,
      joints,
      sockets,
      socketOffsets: isObject(rig.socketOffsets) ? rig.socketOffsets : {},
      clips: {
        required,
        optional,
        names,
        libraryRef: typeof clipsRaw.libraryRef === 'string' ? clipsRaw.libraryRef : null,
      },
    },
  };
}

export type LoadAsset = (ref: string, signal?: AbortSignal) => Promise<LoadedNpcModel>;

/** The clip for a state in the shared file: the rig's `names` entry, else the state name; exact, then case-insensitive. */
function clipFor(
  clips: readonly AnimationClip[],
  rig: ServedRig,
  state: string,
): AnimationClip | undefined {
  const wanted = rig.clips.names[state] ?? state;
  return (
    clips.find((c) => c.name === wanted) ??
    clips.find((c) => c.name.toLowerCase() === wanted.toLowerCase())
  );
}

/**
 * Loads the rig's shared animation file (`clips.libraryRef`) and registers its clips in the
 * library under the rig's key, once per library and rig. The clips are CPU data, so the loaded
 * scene is released straight away. Returns the number of states registered; 0 (and a diagnostic
 * through the caller) when there is no library file, it fails to load, or it has no usable clip.
 */
export async function registerServedLibrary(
  library: AnimationLibrary,
  rig: ServedRig,
  load: LoadAsset,
  signal?: AbortSignal,
): Promise<number> {
  if (library.has(rig.key)) return library.states(rig.key).length;
  // Two characters on the same rig that ask at the same moment share one load: the second waits
  // for the first instead of fetching and parsing the same file again.
  let pending = inflight.get(library);
  if (!pending) inflight.set(library, (pending = new Map()));
  const running = pending.get(rig.key);
  if (running) {
    const registered = await running;
    if (registered > 0 || library.has(rig.key) || signal?.aborted) {
      return library.has(rig.key) ? library.states(rig.key).length : registered;
    }
    // The shared attempt gave nothing (it failed or its caller left): try once on our own.
    return loadAndRegister(library, rig, load, signal);
  }
  const attempt = loadAndRegister(library, rig, load, signal);
  pending.set(rig.key, attempt);
  try {
    return await attempt;
  } finally {
    pending.delete(rig.key);
  }
}

const inflight = new WeakMap<AnimationLibrary, Map<string, Promise<number>>>();

/** How many shared-library loads are running for a library right now. For tests: an entry must
 * clear when its load settles, success or failure, so a later request starts fresh. */
export function servedLibraryLoadsInFlight(library: AnimationLibrary): number {
  return inflight.get(library)?.size ?? 0;
}

async function loadAndRegister(
  library: AnimationLibrary,
  rig: ServedRig,
  load: LoadAsset,
  signal?: AbortSignal,
): Promise<number> {
  if (library.has(rig.key)) return library.states(rig.key).length;
  if (!rig.clips.libraryRef) return 0;
  let loaded: LoadedNpcModel;
  try {
    loaded = await load(rig.clips.libraryRef, signal);
  } catch {
    return 0;
  }
  try {
    if (signal?.aborted || library.has(rig.key)) return library.states(rig.key).length;
    const stateMap: Record<string, string> = {};
    for (const state of CHARACTER_ANIMATION_STATES) {
      const wanted = new Set([...rig.clips.required, ...rig.clips.optional]);
      if (!wanted.has(state)) continue;
      const clip = clipFor(loaded.animations, rig, state);
      if (clip) stateMap[state] = clip.name;
    }
    if (Object.keys(stateMap).length === 0) return 0;
    const jointMap = jointMapFromRig(rig.joints);
    library.register(rig.key, {
      clips: loaded.animations,
      stateMap,
      ...(jointMap ? { jointMap } : {}),
    });
    return Object.keys(stateMap).length;
  } finally {
    loaded.release?.();
  }
}
