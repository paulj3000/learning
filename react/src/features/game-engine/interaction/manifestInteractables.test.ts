import { describe, expect, it } from 'vitest';
import { PIRATE_BUILDER_BAY_MANIFEST } from '../../island-map/three/runtime/manifests/pirateBuilderBay';
import { focusPrompt } from '../../island-map/three/runtime/manifestBindings';
import { manifestInteractableSpecs, MANIFEST_FOCUS_RADIUS } from './manifestInteractables';
import { readOieEnabled } from './oieConfig';
import type { ThreeLocationManifest } from '../../island-map/three/runtime/locationManifest';

describe('OIE flag (VITE_LAI_OIE_ENABLED)', () => {
  it('is off unless the value is exactly "true"', () => {
    expect(readOieEnabled({})).toBe(false);
    for (const value of ['', 'TRUE', 'True', '1', 'yes', 'false', ' true']) {
      expect(readOieEnabled({ VITE_LAI_OIE_ENABLED: value })).toBe(false);
    }
    expect(readOieEnabled({ VITE_LAI_OIE_ENABLED: 'true' })).toBe(true);
  });
});

describe('the bay manifest as OIE interactables (observation only)', () => {
  const specs = manifestInteractableSpecs(PIRATE_BUILDER_BAY_MANIFEST);

  it('describes every NPC, prop and collectible the scene can focus, once each', () => {
    const entityIds = [
      ...PIRATE_BUILDER_BAY_MANIFEST.npcs.map((n) => n.entityId),
      ...PIRATE_BUILDER_BAY_MANIFEST.props.map((p) => p.entityId),
      ...PIRATE_BUILDER_BAY_MANIFEST.collectibles.map((c) => c.entityId),
    ];
    expect(specs.length).toBeGreaterThan(0);
    expect(new Set(specs.map((s) => s.id)).size).toBe(specs.length);
    expect(specs.map((s) => s.id).sort()).toEqual([...new Set(entityIds)].sort());
  });

  it('gives each the same label and action word the scene prompt shows', () => {
    for (const s of specs) {
      const prompt = focusPrompt(PIRATE_BUILDER_BAY_MANIFEST, s.id);
      expect(prompt).not.toBeNull();
      expect(s.label).toBe(prompt?.label);
      expect(s.verb).toBe(prompt?.action);
      expect(s.focusRadius).toBe(MANIFEST_FOCUS_RADIUS);
      expect(s.locked).toBeUndefined();
    }
  });

  it('carries only authored words and ground positions: no child data, no world state', () => {
    for (const s of specs) {
      expect(Object.keys(s).sort()).toEqual(
        ['focusRadius', 'id', 'label', 'position', 'type', 'verb'].sort(),
      );
      expect(Number.isFinite(s.position.x) && Number.isFinite(s.position.z)).toBe(true);
      expect(`${s.label} ${s.verb}`).not.toMatch(/—/);
    }
  });

  it('does not change the manifest', () => {
    const before = JSON.stringify(PIRATE_BUILDER_BAY_MANIFEST);
    manifestInteractableSpecs(PIRATE_BUILDER_BAY_MANIFEST);
    expect(JSON.stringify(PIRATE_BUILDER_BAY_MANIFEST)).toBe(before);
  });
});

describe('collectibles in a manifest (the bay itself has none today)', () => {
  const withCollectibles: ThreeLocationManifest = {
    ...PIRATE_BUILDER_BAY_MANIFEST,
    collectibles: [
      { entityId: 'test-shell', position: { x: 3, z: -4 }, label: 'A shell', action: 'Pick up' },
      { entityId: 'test-feather', position: { x: -2, z: 5 }, label: 'A feather' },
    ] as ThreeLocationManifest['collectibles'],
  };
  const specs = manifestInteractableSpecs(withCollectibles);

  it('describes each collectible as a COLLECTIBLE with its position, label and action word', () => {
    const shell = specs.find((s) => s.id === 'test-shell');
    expect(shell).toMatchObject({
      type: 'COLLECTIBLE',
      label: 'A shell',
      verb: 'Pick up',
      position: { x: 3, y: 0, z: -4 },
    });
    // No authored action: the scene's own default word ("Pick up") is used, as in focusPrompt.
    expect(specs.find((s) => s.id === 'test-feather')).toMatchObject({
      type: 'COLLECTIBLE',
      label: 'A feather',
      verb: 'Pick up',
      position: { x: -2, y: 0, z: 5 },
    });
  });

  it('adds exactly the collectibles to what the manifest already described', () => {
    const base = manifestInteractableSpecs(PIRATE_BUILDER_BAY_MANIFEST);
    expect(specs).toHaveLength(base.length + 2);
    expect(specs.filter((s) => s.type === 'COLLECTIBLE').map((s) => s.id)).toEqual([
      'test-shell',
      'test-feather',
    ]);
  });
});
