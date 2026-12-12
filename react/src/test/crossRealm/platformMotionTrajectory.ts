import { manifestForBand } from '../../features/island-map/three/runtime/manifestForBand';
import {
  applyTuning,
  type PlatformMotionSpec,
} from '../../features/island-map/three/platforms/platformSpec';
import { SERVER_REALMS } from './serverRealms';

/**
 * Golden trajectories for every authored moving platform in the server-built realms (LAI-14,
 * task 3). `platformMotion.golden.json` was recorded with the island map's own
 * `platforms/platformMotion.ts` before it was deleted in favour of the engine's `pathMotion`;
 * the parity test replays the same frames through the engine and expects the same numbers.
 */

/** The motion API both modules expose (the engine's is a byte-for-byte port). */
export interface MotionModule {
  createPathMotion: (
    path: PlatformMotionSpec['path'],
    mode?: 'LOOP' | 'PING_PONG' | 'ONCE',
    pause?: number,
  ) => unknown;
  initialMotionState: () => MotionState;
  copyMotionState: (source: MotionState, into: MotionState) => MotionState;
  advanceMotion: (
    motion: never,
    state: MotionState,
    seconds: number,
    speed: number,
    toStart?: boolean,
  ) => boolean;
  motionOffset: (
    motion: never,
    state: MotionState,
    out: { x: number; y: number; z: number },
  ) => { x: number; y: number; z: number };
  pathEnd: (motion: never) => { x: number; y: number; z: number };
}

interface MotionState {
  from: number;
  direction: 1 | -1;
  along: number;
  pauseLeft: number;
  finished: boolean;
}

export interface MovingPlatform {
  /** `<realm id>/<platform id>`. */
  key: string;
  motion: PlatformMotionSpec;
}

/** Island-map reduced motion runs platforms at this share of their speed (platformSystem). */
const SPEED_FACTORS = [1, 0.6] as const;
/** Uneven frames, a long hitch included, so frame splitting is covered. */
const FRAMES = [1 / 60, 1 / 30, 1 / 144, 1 / 60, 0.5, 1 / 90] as const;
const FORWARD = 480;
const RETURN = 240;
const AGAIN = 120;
const SAMPLE_EVERY = 8;

/** Every mode and edge the realms do not author today, so the parity covers the whole API. */
const SYNTHETIC: readonly MovingPlatform[] = [
  {
    key: 'synthetic/loop-square',
    motion: {
      path: [
        { x: 3, y: 0, z: 0 },
        { x: 3, y: 0, z: 3 },
        { x: 0, y: 0, z: 3 },
      ],
      speed: 1.2,
      mode: 'LOOP',
      pauseSeconds: 0.5,
    },
  },
  {
    key: 'synthetic/once-lift',
    motion: { path: [{ x: 0, y: 2.5, z: 0 }], speed: 0.8, mode: 'ONCE' },
  },
  {
    key: 'synthetic/once-multi',
    motion: {
      path: [
        { x: 2, y: 0, z: 0 },
        { x: 2, y: 1, z: 2 },
      ],
      speed: 1,
      mode: 'ONCE',
      pauseSeconds: 1,
    },
  },
  { key: 'synthetic/ping-pong-default', motion: { path: [{ x: 0, y: 0, z: 4 }], speed: 2 } },
  {
    key: 'synthetic/ping-pong-waypoints',
    motion: {
      path: [
        { x: 1, y: 0, z: 0 },
        { x: 1, y: 1, z: 1 },
        { x: 4, y: 1, z: 1 },
      ],
      speed: 1.5,
      pauseSeconds: 0.75,
    },
  },
  {
    key: 'synthetic/zero-leg',
    motion: {
      path: [
        { x: 0, y: 0, z: 0 },
        { x: 2, y: 0, z: 0 },
      ],
      speed: 1,
      mode: 'PING_PONG',
      pauseSeconds: 0.2,
    },
  },
  { key: 'synthetic/no-path', motion: { path: [], speed: 1 } },
  {
    key: 'synthetic/negative-pause',
    motion: { path: [{ x: 1, y: 0, z: 0 }], speed: 1, pauseSeconds: -1 },
  },
];

export async function movingPlatforms(): Promise<MovingPlatform[]> {
  const out: MovingPlatform[] = [...SYNTHETIC];
  for (const realm of SERVER_REALMS) {
    const built = await realm.build();
    const manifest = realm.band ? manifestForBand(built.manifest, realm.band) : built.manifest;
    if (!manifest.platforming) continue;
    for (const platform of applyTuning(manifest.platforming)) {
      if (platform.motion) out.push({ key: `${realm.id}/${platform.id}`, motion: platform.motion });
    }
  }
  return out;
}

const round = (value: number) => Math.round(value * 1e6) / 1e6;

/** Samples `[x, y, z, from, direction, along, pauseLeft, finished, moved]` along a fixed schedule. */
export function trajectory(module: MotionModule, motion: PlatformMotionSpec): number[][][] {
  const path = module.createPathMotion(
    motion.path,
    motion.mode ?? 'PING_PONG',
    motion.pauseSeconds ?? 0,
  ) as never;
  const end = module.pathEnd(path);
  return SPEED_FACTORS.map((factor) => {
    const speed = motion.speed * factor;
    const state = module.initialMotionState();
    const saved = module.initialMotionState();
    const offset = { x: 0, y: 0, z: 0 };
    const samples: number[][] = [[round(end.x), round(end.y), round(end.z)]];
    const total = FORWARD + RETURN + AGAIN;
    for (let frame = 0; frame < total; frame += 1) {
      const toStart = frame >= FORWARD && frame < FORWARD + RETURN;
      // platformSystem saves the state, advances, and may restore it (blocked by the child).
      module.copyMotionState(state, saved);
      const moved = module.advanceMotion(
        path,
        state,
        FRAMES[frame % FRAMES.length]!,
        speed,
        toStart,
      );
      if (frame % 97 === 13) module.copyMotionState(saved, state);
      if (frame % SAMPLE_EVERY !== 0) continue;
      module.motionOffset(path, state, offset);
      samples.push([
        round(offset.x),
        round(offset.y),
        round(offset.z),
        state.from,
        state.direction,
        round(state.along),
        round(state.pauseLeft),
        state.finished ? 1 : 0,
        moved ? 1 : 0,
      ]);
    }
    return samples;
  });
}
