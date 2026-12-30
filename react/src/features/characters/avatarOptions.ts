/**
 * The child's avatar options and selection (CAE-03, `docs/cae/CAE-CONTRACTS.md` sections 7 and 8,
 * provisional `cae.v0` on feature/CAE-01-character-infrastructure).
 *
 * The server decides everything: only published, unlocked options are listed, and a selection is
 * validated on write and on read. This module only parses what the server says, drops anything it
 * does not recognise, and never invents an option. Appearance never touches scoring, movement,
 * difficulty or hints, so nothing here is read by gameplay code.
 */
import {
  parseServedAppearance,
  type ServedAppearance,
} from '../npc-manager/engine/servedAppearance';
import { getAccessToken } from '../../api/auth';
import { createApiClient, type ApiClient } from '../../api/client';
import { DJANGO_API_CONFIG, type DjangoApiConfig } from '../../api/config';
import { ApiError } from '../../api/errors';

/** The slots a part can fill, in the order a child sees them. */
export const APPEARANCE_SLOTS = [
  'skin',
  'tone',
  'hair',
  'face',
  'top',
  'pants',
  'shoes',
  'hat',
  'backpack',
  'accessory',
  'held',
] as const;
export type AppearanceSlot = (typeof APPEARANCE_SLOTS)[number];

const SLOT_LABELS: Record<AppearanceSlot, string> = {
  skin: 'Skin',
  tone: 'Colour',
  hair: 'Hair',
  face: 'Face',
  top: 'Top',
  pants: 'Bottoms',
  shoes: 'Shoes',
  hat: 'Hat',
  backpack: 'Backpack',
  accessory: 'Extras',
  held: 'Holding',
};

export function slotLabel(slot: AppearanceSlot): string {
  return SLOT_LABELS[slot];
}

/**
 * What the runtime needs to draw one option (cae.v0 addition, optional): the served-part fields
 * without slot and key. Absent from older servers; nothing previews from it until it is relied on.
 */
export interface OptionPart {
  kind: 'MESH' | 'TEXTURE' | 'MATERIAL' | 'COLOUR';
  ref: string | null;
  colour: string | null;
  socket: string | null;
}

export interface AvatarOption {
  key: string;
  label: string;
  /** A short child-readable line shown when the option is locked ("Finish the Castle story"). */
  lockedHint: string | null;
  locked: boolean;
  part: OptionPart | null;
}

export interface SlotOptions {
  slot: AppearanceSlot;
  /** The slot's default: always present, always first, never locked. */
  defaultKey: string;
  options: AvatarOption[];
}

export interface AvatarOptions {
  slots: SlotOptions[];
}

/** The chosen part per slot. A slot with no entry shows its default. */
export type AvatarSelection = Partial<Record<AppearanceSlot, string>>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isSlot = (value: unknown): value is AppearanceSlot =>
  typeof value === 'string' && (APPEARANCE_SLOTS as readonly string[]).includes(value);

const PART_KINDS = ['MESH', 'TEXTURE', 'MATERIAL', 'COLOUR'] as const;
const text = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

function parsePart(value: unknown): OptionPart | null {
  if (!isRecord(value)) return null;
  const kind = (PART_KINDS as readonly unknown[]).includes(value.kind)
    ? (value.kind as OptionPart['kind'])
    : null;
  if (!kind) return null;
  return { kind, ref: text(value.ref), colour: text(value.colour), socket: text(value.socket) };
}

function parseOption(value: unknown): AvatarOption | null {
  if (!isRecord(value)) return null;
  const { key, label, locked, lockedHint } = value;
  if (typeof key !== 'string' || !key || typeof label !== 'string' || !label) return null;
  return {
    key,
    label,
    locked: locked === true,
    lockedHint: typeof lockedHint === 'string' && lockedHint ? lockedHint : null,
    part: parsePart(value.part),
  };
}

/** `null` for anything that is not a usable answer, so the picker shows nothing rather than guess. */
export function parseAvatarOptions(data: unknown): AvatarOptions | null {
  if (!isRecord(data) || !Array.isArray(data.slots)) return null;
  const slots: SlotOptions[] = [];
  for (const raw of data.slots) {
    if (!isRecord(raw) || !isSlot(raw.slot) || typeof raw.defaultKey !== 'string') continue;
    const slot = raw.slot;
    const defaultKey = raw.defaultKey;
    if (!defaultKey || !Array.isArray(raw.options)) continue;
    const options = raw.options.map(parseOption).filter((o): o is AvatarOption => o !== null);
    if (!options.some((o) => o.key === defaultKey && !o.locked)) continue;
    if (slots.some((s) => s.slot === slot)) continue;
    slots.push({ slot, defaultKey, options });
  }
  slots.sort((a, b) => APPEARANCE_SLOTS.indexOf(a.slot) - APPEARANCE_SLOTS.indexOf(b.slot));
  return slots.length > 0 ? { slots } : null;
}

export function parseAvatarSelection(data: unknown): AvatarSelection {
  const source = isRecord(data) && isRecord(data.parts) ? data.parts : {};
  const selection: AvatarSelection = {};
  for (const [slot, key] of Object.entries(source)) {
    if (isSlot(slot) && typeof key === 'string' && key) selection[slot] = key;
  }
  return selection;
}

export const avatarOptionsPath = (childId: string): string =>
  `children/${encodeURIComponent(childId)}/avatar/options/`;
export const avatarSelectionPath = (childId: string): string =>
  `children/${encodeURIComponent(childId)}/avatar/selection/`;

/** The parent's per-child switch (Option 2, 2026-12-30): may the child change their own look? */
export interface Customization {
  childMayChange: boolean;
}

export interface AvatarOptionsAnswer {
  options: AvatarOptions;
  /** Absent from an older server; `null` then, and the parent UI shows no switch. */
  customization: Customization | null;
  /** The child's served appearance (cae.v0 addition, optional): what the preview draws on. */
  appearance: ServedAppearance | null;
  selection: AvatarSelection;
}

/** The server's code when a child session asks while the parent's switch is off. */
export const CUSTOMIZATION_OFF_CODE = 'avatar_customization_off';

export type OptionsResult =
  | { status: 'ok'; answer: AvatarOptionsAnswer }
  /** A child session, and the parent has not turned changing on. Not an error: nothing is shown. */
  | { status: 'off' }
  /** The feature is off, signed out, or the answer was unusable. */
  | { status: 'unavailable' };

export function parseCustomization(value: unknown): Customization | null {
  return isRecord(value) && typeof value.childMayChange === 'boolean'
    ? { childMayChange: value.childMayChange }
    : null;
}

/** Options and the current selection. `null` when the feature is off or the answer is unusable. */
export async function fetchAvatarOptions(
  client: ApiClient,
  childId: string,
  signal?: AbortSignal,
): Promise<AvatarOptionsAnswer | null> {
  const result = await fetchAvatarOptionsResult(client, childId, signal);
  return result.status === 'ok' ? result.answer : null;
}

/** As `fetchAvatarOptions`, but tells "your grown-up has not turned this on" from "not available". */
export async function fetchAvatarOptionsResult(
  client: ApiClient,
  childId: string,
  signal?: AbortSignal,
): Promise<OptionsResult> {
  try {
    const response = await client.request(
      'GET',
      avatarOptionsPath(childId),
      signal ? { signal } : {},
    );
    const options = parseAvatarOptions(response.data);
    if (!options) return { status: 'unavailable' };
    const data = response.data as Record<string, unknown>;
    return {
      status: 'ok',
      answer: {
        options,
        customization: parseCustomization(data.customization),
        appearance: parseServedAppearance(data.appearance),
        selection: parseAvatarSelection(data.selection ?? { parts: {} }),
      },
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 403 && error.code === CUSTOMIZATION_OFF_CODE)
      return { status: 'off' };
    return { status: 'unavailable' };
  }
}

/** A child-safe message for a refused selection; never the server's wording or any identifier. */
export const SELECTION_REFUSED = 'That one is not ready yet. Try another.';
export const SELECTION_FAILED = 'We could not save that. Your avatar is the same as before.';

export type SaveResult = { ok: true; selection: AvatarSelection } | { ok: false; message: string };

export async function saveAvatarSelection(
  client: ApiClient,
  childId: string,
  selection: AvatarSelection,
): Promise<SaveResult> {
  try {
    const response = await client.request('PUT', avatarSelectionPath(childId), {
      body: { parts: selection },
    });
    return { ok: true, selection: parseAvatarSelection(response.data) };
  } catch (error) {
    const refused = error instanceof ApiError && (error.status === 400 || error.status === 409);
    return { ok: false, message: refused ? SELECTION_REFUSED : SELECTION_FAILED };
  }
}

export async function resetAvatarSelection(
  client: ApiClient,
  childId: string,
): Promise<SaveResult> {
  try {
    await client.request('DELETE', avatarSelectionPath(childId));
    return { ok: true, selection: {} };
  } catch {
    return { ok: false, message: SELECTION_FAILED };
  }
}

export const avatarCustomizationPath = (childId: string): string =>
  `children/${encodeURIComponent(childId)}/avatar/customization/`;

export const SWITCH_FAILED = 'We could not change that. It is the same as before.';

export type SwitchResult = { ok: true; childMayChange: boolean } | { ok: false; message: string };

/** Parent token only: the server refuses a child session (401), so a child never reaches this. */
export async function saveCustomizationSwitch(
  client: ApiClient,
  childId: string,
  childMayChange: boolean,
): Promise<SwitchResult> {
  try {
    const response = await client.request('PUT', avatarCustomizationPath(childId), {
      body: { childMayChange },
    });
    const saved = parseCustomization(response.data);
    return saved ? { ok: true, ...saved } : { ok: false, message: SWITCH_FAILED };
  } catch {
    return { ok: false, message: SWITCH_FAILED };
  }
}

export function avatarClientFor(config: DjangoApiConfig = DJANGO_API_CONFIG): ApiClient {
  return createApiClient({ baseUrl: config.baseUrl, getAccessToken });
}
