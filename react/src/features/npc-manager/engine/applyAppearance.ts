import type { CharacterInstance, SkinnedPartSlot, SocketId } from './characterInstance';
import { SKINNED_PART_SLOTS, SOCKET_IDS } from './characterInstance';
import type { LoadAsset, ServedAppearance, ServedPart } from './servedAppearance';

/**
 * Applies the server's resolved appearance (the `parts` list) to a built character, through the
 * character's own `wear` and `setPart`. Cosmetic only: nothing here reads or changes movement,
 * scoring or difficulty.
 *
 * - A MESH part with a `socket` is worn there (canonical sockets only).
 * - A MESH part with no socket in a skinned slot (hair, face, top, pants, shoes) is bound to the
 *   character's own bones.
 * - A COLOUR part sets the colour of the material named for its role (`skin`, `hair`, `eyes`,
 *   `cloth`, `accent`, `body`); a slot with no role of its own uses the table below.
 * - TEXTURE and MATERIAL parts are refused (`unsupported_kind`) until the material pipeline lands.
 *
 * A part that cannot be applied is refused with a reason and the rest still apply; nothing throws
 * and nothing is guessed. Child-safe: reasons name a part key and a code, never a person.
 */

export interface ApplyReport {
  applied: string[];
  refused: { id: string; reason: string }[];
}

const COLOUR_ROLE_FOR_SLOT: Readonly<Record<string, string>> = {
  skin: 'skin',
  tone: 'skin',
  hair: 'hair',
  face: 'skin',
  top: 'cloth',
  pants: 'cloth',
  shoes: 'accent',
  hat: 'accent',
  backpack: 'accent',
  accessory: 'accent',
  held: 'accent',
};

function hex(colour: string): number | null {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(colour.trim());
  return m ? parseInt(m[1]!, 16) : null;
}

export async function applyAppearance(
  instance: CharacterInstance,
  appearance: ServedAppearance,
  load: LoadAsset,
  signal?: AbortSignal,
): Promise<ApplyReport> {
  const report: ApplyReport = { applied: [], refused: [] };
  const refuse = (part: ServedPart, reason: string) =>
    report.refused.push({ id: part.key, reason });

  for (const part of appearance.parts) {
    if (signal?.aborted) {
      refuse(part, 'aborted');
      continue;
    }
    if (part.kind === 'COLOUR') {
      const value = part.colour ? hex(part.colour) : null;
      const role = COLOUR_ROLE_FOR_SLOT[part.slot];
      if (value === null || !role) refuse(part, 'bad_colour');
      else if (instance.setColor(role, value)) report.applied.push(part.key);
      else refuse(part, 'no_material');
      continue;
    }
    if (part.kind !== 'MESH') {
      refuse(part, 'unsupported_kind');
      continue;
    }
    if (!part.ref) {
      refuse(part, 'no_asset');
      continue;
    }
    const socket = part.socket;
    const skinned = (SKINNED_PART_SLOTS as readonly string[]).includes(part.slot);
    if (socket !== null && !(SOCKET_IDS as readonly string[]).includes(socket)) {
      refuse(part, 'unknown_socket');
      continue;
    }
    if (socket === null && !skinned) {
      refuse(part, 'unknown_slot');
      continue;
    }
    let loaded;
    try {
      loaded = await load(part.ref, signal);
    } catch {
      refuse(part, 'load_failed');
      continue;
    }
    if (signal?.aborted) {
      loaded.release?.();
      refuse(part, 'aborted');
      continue;
    }
    const dispose = () => loaded.release?.();
    if (socket !== null) {
      const ok = instance.wear(socket as SocketId, { id: part.key, object: loaded.scene, dispose });
      if (ok) report.applied.push(part.key);
      else {
        dispose();
        refuse(part, 'socket_missing');
      }
    } else {
      const result = instance.setPart(part.slot as SkinnedPartSlot, {
        id: part.key,
        object: loaded.scene,
        dispose,
      });
      if (result.ok) report.applied.push(part.key);
      else {
        dispose();
        refuse(part, result.reason);
      }
    }
  }
  return report;
}
