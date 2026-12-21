import { SOCKET_IDS, type SocketId, type SocketSpec } from './characterInstance';
import { SEMANTIC_JOINTS, type JointMap } from './rigCompatibility';

/**
 * Turns the server's rig answer (`appearance.rig`, cae.v0 section 16) into runtime inputs.
 * Untrusted shape: anything malformed is dropped, never thrown, so a bad answer leaves the
 * model on its own clips and default sockets.
 */
const DEG = Math.PI / 180;

function vec3(value: unknown): [number, number, number] | null {
  if (!Array.isArray(value) || value.length !== 3) return null;
  return value.every((n) => typeof n === 'number' && Number.isFinite(n))
    ? [value[0] as number, value[1] as number, value[2] as number]
    : null;
}

/** Offsets keyed by canonical socket; rotation arrives in Euler degrees, the runtime wants radians. */
export function socketOffsetsFromRig(
  raw: unknown,
): Partial<Record<SocketId, Omit<SocketSpec, 'node'>>> {
  const out: Partial<Record<SocketId, Omit<SocketSpec, 'node'>>> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const id of SOCKET_IDS) {
    const entry = (raw as Record<string, unknown>)[id];
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const position = vec3(e.position);
    const rotation = vec3(e.rotation);
    const scale = vec3(e.scale);
    const spec: Omit<SocketSpec, 'node'> = {
      ...(position ? { position } : {}),
      ...(rotation
        ? { rotation: [rotation[0] * DEG, rotation[1] * DEG, rotation[2] * DEG] as const }
        : {}),
      ...(scale && scale.every((n) => n > 0) ? { scale } : {}),
    };
    out[id] = spec;
  }
  return out;
}

/** The stored joint map, or null unless all 17 semantic joints name a file joint. */
export function jointMapFromRig(raw: unknown): JointMap | null {
  if (!raw || typeof raw !== 'object') return null;
  const map: Record<string, string> = {};
  for (const joint of SEMANTIC_JOINTS) {
    const name = (raw as Record<string, unknown>)[joint];
    if (typeof name !== 'string' || name.trim() === '') return null;
    map[joint] = name;
  }
  return map as JointMap;
}
