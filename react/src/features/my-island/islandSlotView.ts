import type { RenderQuality } from '../island-map/three/runtime/visual/renderQuality';
import type { IslandSlotId, IslandSlotSnapshot } from './snapshotTypes';

/**
 * MLI-06: what one landmark site looks like for one snapshot slot. Pure and free of `three`, so
 * the rules are unit-tested without a renderer. Presentation only: it reads the snapshot and
 * decides nothing about eligibility, choice or progress (the server does).
 *
 * - `undeveloped`: the manifest's own flat site plate stands alone. Nothing is added.
 * - `ready`: a brighter plate. No animation, no timer, no count (it must not read as "missing" for
 *   `undeveloped`, and it must not pressure the child). The cue is presentation only and is not
 *   part of the snapshot (LAI-10, contract).
 * - `built` with a published asset: the model, on a settled plate. On the LOW render tier the
 *   model is not fetched and the settled plate alone shows (the low-performance fallback).
 * - `built` with the `pending` reference (D5, the lighthouse): the calm undeveloped site and
 *   nothing else, unless the caller resolves the placeholder (local and QA only), which shows the
 *   original placeholder lighthouse.
 */
export interface IslandSlotView {
  slotId: IslandSlotId;
  /** The overlay plate colour, or null when the manifest's own plate stands alone. */
  overlayColor: number | null;
  /** The asset to load and stand on the site, or null. */
  modelAssetId: string | null;
}

/**
 * The ORIGINAL placeholder lighthouse (owner decision D5, local development and QA only). It
 * stands in for the pending D5 reference and nothing else; see
 * `docs/assets/ISLAND-LIGHTHOUSE-PLACEHOLDER-PROVENANCE.md`.
 */
export const D5_PLACEHOLDER_ASSET_ID = 'island-lighthouse-placeholder';

export const READY_PLATE = 0xeaf6c6;
export const BUILT_PLATE = 0xd8c8a4;

export function islandSlotView(
  slot: Pick<IslandSlotSnapshot, 'slotId' | 'state' | 'chosen'> | undefined,
  slotId: IslandSlotId,
  options: { quality?: RenderQuality; resolvePlaceholder?: boolean } = {},
): IslandSlotView {
  const calm: IslandSlotView = { slotId, overlayColor: null, modelAssetId: null };
  if (!slot || slot.slotId !== slotId) return calm;
  if (slot.state === 'ready') return { slotId, overlayColor: READY_PLATE, modelAssetId: null };
  if (slot.state !== 'built') return calm;
  const ref = slot.chosen?.assetRef;
  // A built slot with no choice, or a pending reference, stays the calm site: never a stand-in.
  if (!ref) return calm;
  let assetId: string;
  if (ref.kind === 'asset') {
    assetId = ref.assetId;
  } else if (
    options.resolvePlaceholder === true &&
    slotId === 'lighthouse' &&
    ref.pendingReason === 'D5_LIGHTHOUSE_ASSET'
  ) {
    // Local and QA builds only (the caller decides): the original placeholder, never a stand-in
    // from anywhere else, and it is visibly marked as a placeholder in the model itself.
    assetId = D5_PLACEHOLDER_ASSET_ID;
  } else {
    return calm;
  }
  return {
    slotId,
    overlayColor: BUILT_PLATE,
    modelAssetId: options.quality === 'LOW' ? null : assetId,
  };
}
