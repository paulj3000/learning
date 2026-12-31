import { describe, expect, it } from 'vitest';
import {
  BUILT_PLATE,
  D5_PLACEHOLDER_ASSET_ID,
  READY_PLATE,
  islandSlotView,
} from './islandSlotView';
import {
  FIXTURE_MODEL_ASSET_ID,
  SNAPSHOT_ALL_UNDEVELOPED,
  SNAPSHOT_LIBRARY_BUILT_ASSET,
  SNAPSHOT_LIGHTHOUSE_BUILT_PENDING,
  SNAPSHOT_LIGHTHOUSE_READY,
} from './islandSnapshot.fixtures';
import type { IslandSlotId, IslandSnapshot } from './snapshotTypes';

const view = (
  snapshot: IslandSnapshot | null,
  slotId: IslandSlotId,
  quality?: 'LOW' | 'MEDIUM' | 'HIGH',
) =>
  islandSlotView(
    snapshot?.slots.find((slot) => slot.slotId === slotId),
    slotId,
    { quality },
  );

describe('islandSlotView (MLI-06)', () => {
  it('draws the plain template for no snapshot and for undeveloped slots', () => {
    for (const slotId of ['lighthouse', 'library', 'museum'] as const) {
      expect(view(null, slotId)).toEqual({ slotId, overlayColor: null, modelAssetId: null });
      expect(view(SNAPSHOT_ALL_UNDEVELOPED, slotId)).toEqual({
        slotId,
        overlayColor: null,
        modelAssetId: null,
      });
    }
  });

  it('ready is a brighter plate: distinct from undeveloped, no model, nothing animated', () => {
    const ready = view(SNAPSHOT_LIGHTHOUSE_READY, 'lighthouse');
    expect(ready).toEqual({ slotId: 'lighthouse', overlayColor: READY_PLATE, modelAssetId: null });
    expect(ready.overlayColor).not.toBe(view(SNAPSHOT_ALL_UNDEVELOPED, 'lighthouse').overlayColor);
    expect(Object.keys(ready).sort()).toEqual(['modelAssetId', 'overlayColor', 'slotId']);
  });

  it('a built slot with a published asset shows the model on a settled plate', () => {
    expect(view(SNAPSHOT_LIBRARY_BUILT_ASSET, 'library')).toEqual({
      slotId: 'library',
      overlayColor: BUILT_PLATE,
      modelAssetId: FIXTURE_MODEL_ASSET_ID,
    });
  });

  it('LOW quality fetches no model and keeps the settled plate', () => {
    expect(view(SNAPSHOT_LIBRARY_BUILT_ASSET, 'library', 'LOW')).toEqual({
      slotId: 'library',
      overlayColor: BUILT_PLATE,
      modelAssetId: null,
    });
    expect(view(SNAPSHOT_LIBRARY_BUILT_ASSET, 'library', 'HIGH').modelAssetId).toBe(
      FIXTURE_MODEL_ASSET_ID,
    );
  });

  it('the pending lighthouse (D5) stays the calm site: no model, no stand-in, no plate', () => {
    expect(view(SNAPSHOT_LIGHTHOUSE_BUILT_PENDING, 'lighthouse')).toEqual({
      slotId: 'lighthouse',
      overlayColor: null,
      modelAssetId: null,
    });
  });

  it('is defensive: a missing slot, a mismatched slot and a built slot with no choice stay calm', () => {
    const calm = { overlayColor: null, modelAssetId: null };
    expect(islandSlotView(undefined, 'museum')).toMatchObject(calm);
    expect(
      islandSlotView({ slotId: 'library', state: 'built', chosen: null }, 'museum'),
    ).toMatchObject(calm);
    expect(
      islandSlotView({ slotId: 'museum', state: 'built', chosen: null }, 'museum'),
    ).toMatchObject(calm);
  });

  describe('the D5 placeholder lighthouse (local and QA only)', () => {
    const slot = SNAPSHOT_LIGHTHOUSE_BUILT_PENDING.slots.find((s) => s.slotId === 'lighthouse');

    it('resolves the pending lighthouse to the placeholder only when asked', () => {
      expect(islandSlotView(slot, 'lighthouse', { resolvePlaceholder: true })).toEqual({
        slotId: 'lighthouse',
        overlayColor: BUILT_PLATE,
        modelAssetId: D5_PLACEHOLDER_ASSET_ID,
      });
      expect(islandSlotView(slot, 'lighthouse', {}).modelAssetId).toBeNull();
      expect(
        islandSlotView(slot, 'lighthouse', { resolvePlaceholder: false }).modelAssetId,
      ).toBeNull();
    });

    it('LOW tier keeps the plate and fetches nothing', () => {
      expect(
        islandSlotView(slot, 'lighthouse', { resolvePlaceholder: true, quality: 'LOW' }),
      ).toEqual({ slotId: 'lighthouse', overlayColor: BUILT_PLATE, modelAssetId: null });
    });

    it('is only for the lighthouse and only for the D5 reason', () => {
      const wrongSlot = { ...slot!, slotId: 'museum' as const };
      expect(
        islandSlotView(wrongSlot, 'museum', { resolvePlaceholder: true }).modelAssetId,
      ).toBeNull();
      const otherReason = {
        ...slot!,
        chosen: {
          ...slot!.chosen!,
          assetRef: { kind: 'pending', pendingReason: 'OTHER' },
        },
      } as unknown as typeof slot;
      expect(
        islandSlotView(otherReason, 'lighthouse', { resolvePlaceholder: true }).modelAssetId,
      ).toBeNull();
    });
  });
});
