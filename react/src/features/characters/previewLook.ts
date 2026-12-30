import type { ServedAppearance, ServedPart } from '../npc-manager/engine/servedAppearance';
import type { AvatarOptions, AvatarSelection } from './avatarOptions';

/**
 * The look to draw for the picker's pending (unconfirmed) choices: the child's served appearance
 * with each chosen slot's part swapped for the option's own part data. A slot whose chosen option
 * has no part data (an older server, a locked or unknown key) keeps what the base shows, so the
 * preview never invents or draws something the server did not offer. Pure; never mutates its input.
 */
export function pendingLook(
  base: ServedAppearance,
  options: AvatarOptions,
  selection: AvatarSelection,
): ServedAppearance {
  const parts = new Map<string, ServedPart>(base.parts.map((part) => [part.slot, part]));
  for (const slotOptions of options.slots) {
    const key = selection[slotOptions.slot];
    if (!key) continue;
    const option = slotOptions.options.find((o) => o.key === key && !o.locked);
    if (!option?.part) continue;
    parts.set(slotOptions.slot, {
      slot: slotOptions.slot,
      key: option.key,
      kind: option.part.kind,
      ref: option.part.ref,
      colour: option.part.colour,
      socket: option.part.socket,
    });
  }
  return { ...base, parts: [...parts.values()] };
}
