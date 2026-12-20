import { describe, expect, it } from 'vitest';
import { registerGameplayComponents } from '../components/registerGameplayComponents';
import { ChestsService } from '../components/chests';
import { createHarness } from '../components/testHarness';
import type { InteractableSpec } from './interactableRegistry';
import { InteractableRegistryService } from './interactableRegistry';

/** Cast helper: eventsNamed() returns unknown[]; use this to access typed OIE event fields. */
const asFocusedPayload = (v: unknown): Partial<InteractableSpec> => v as Partial<InteractableSpec>;

const harness = () => createHarness(registerGameplayComponents);

describe('InteractableRegistry — focus system', () => {
  it('provides InteractableRegistryService when installed', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    expect(api).toBeTruthy();
    expect(api.focusedId()).toBeNull();
    expect(api.snapshot()).toHaveLength(0);
    h.dispose();
  });

  it('focuses the nearest registered interactable when in range', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.register({
      id: 'chest.a',
      type: 'CHEST',
      position: { x: 0, y: 0, z: 0 },
      focusRadius: 3,
      verb: 'Open',
      label: 'Chest',
    });
    h.setPlayer({ x: 10, y: 0, z: 0 });
    h.advance(0.5);
    expect(api.focusedId()).toBeNull();
    h.setPlayer({ x: 1, y: 0, z: 0 });
    h.advance(0.1);
    expect(api.focusedId()).toBe('chest.a');
    expect(h.eventsNamed('InteractableFocused')).toHaveLength(1);
    expect(h.eventsNamed('InteractableFocused')[0]).toMatchObject({
      id: 'chest.a',
      type: 'CHEST',
      verb: 'Open',
      label: 'Chest',
      locked: false,
    });
    h.dispose();
  });

  it('unfocuses when the player moves away', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.register({
      id: 'door.b',
      type: 'DOOR',
      position: { x: 0, y: 0, z: 0 },
      focusRadius: 2,
      verb: 'Open',
      label: 'Door',
    });
    h.setPlayer({ x: 1, y: 0, z: 0 });
    h.advance(0.1);
    expect(api.focusedId()).toBe('door.b');
    h.setPlayer({ x: 20, y: 0, z: 0 });
    h.advance(0.1);
    expect(api.focusedId()).toBeNull();
    expect(h.eventsNamed('InteractableUnfocused')).toHaveLength(1);
    h.dispose();
  });

  it('switches focus to the nearest when multiple objects are registered', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.register({
      id: 'chest.far',
      type: 'CHEST',
      position: { x: 2, y: 0, z: 0 },
      focusRadius: 5,
      verb: 'Open',
      label: 'Chest',
    });
    api.register({
      id: 'gem.near',
      type: 'COLLECTIBLE',
      position: { x: 0.5, y: 0, z: 0 },
      focusRadius: 3,
      verb: 'Collect',
      label: 'Gem',
    });
    h.setPlayer({ x: 0, y: 0, z: 0 });
    h.advance(0.1);
    expect(api.focusedId()).toBe('gem.near');
    h.dispose();
  });

  it('shows locked state and reason key in the focused event', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.register({
      id: 'chest.gated',
      type: 'CHEST',
      position: { x: 0, y: 0, z: 0 },
      focusRadius: 3,
      verb: 'Open',
      label: 'Chest',
      locked: true,
      lockedReasonKey: 'prompt.chest.solve_puzzle_first',
    });
    h.setPlayer({ x: 1, y: 0, z: 0 });
    h.advance(0.1);
    const focused = asFocusedPayload(h.eventsNamed('InteractableFocused')[0]);
    expect(focused?.locked).toBe(true);
    expect(focused?.lockedReasonKey).toBe('prompt.chest.solve_puzzle_first');
    h.dispose();
  });

  it('update() re-emits focused event with new data for the currently focused object', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.register({
      id: 'chest.c',
      type: 'CHEST',
      position: { x: 0, y: 0, z: 0 },
      focusRadius: 3,
      verb: 'Open',
      label: 'Chest',
      locked: true,
    });
    h.setPlayer({ x: 0.5, y: 0, z: 0 });
    h.advance(0.1);
    expect(asFocusedPayload(h.eventsNamed('InteractableFocused').at(-1))?.locked).toBe(true);
    api.update('chest.c', { locked: false });
    expect(asFocusedPayload(h.eventsNamed('InteractableFocused').at(-1))?.locked).toBe(false);
    h.dispose();
  });

  it('unregister() removes the object and unfocuses it', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.register({
      id: 'feather.1',
      type: 'COLLECTIBLE',
      position: { x: 0, y: 0, z: 0 },
      focusRadius: 3,
      verb: 'Collect',
      label: 'Feather',
    });
    h.setPlayer({ x: 0.5, y: 0, z: 0 });
    h.advance(0.1);
    expect(api.focusedId()).toBe('feather.1');
    api.unregister('feather.1');
    expect(api.focusedId()).toBeNull();
    expect(h.eventsNamed('InteractableUnfocused')).toHaveLength(1);
    expect(api.snapshot()).toHaveLength(0);
    h.dispose();
  });

  it('snapshot() returns all registered specs', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.register({
      id: 'a',
      type: 'CHEST',
      position: { x: 0, y: 0, z: 0 },
      focusRadius: 3,
      verb: 'Open',
      label: 'A',
    });
    api.register({
      id: 'b',
      type: 'DOOR',
      position: { x: 5, y: 0, z: 0 },
      focusRadius: 2,
      verb: 'Open',
      label: 'B',
    });
    const snap = api.snapshot();
    expect(snap.map((s) => s.id).sort()).toEqual(['a', 'b']);
    h.dispose();
  });

  it('findNearest() returns null when nothing is in range', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.register({
      id: 'x',
      type: 'CHEST',
      position: { x: 0, y: 0, z: 0 },
      focusRadius: 1,
      verb: 'Open',
      label: 'X',
    });
    const result = api.findNearest({ x: 10, y: 0, z: 0 });
    expect(result).toBeNull();
    h.dispose();
  });

  it('reportResult() emits InteractableActionResult', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.reportResult('chest.d', 'OPENING', 'INTERACTING');
    expect(h.eventsNamed('InteractableActionResult')).toHaveLength(1);
    expect(h.eventsNamed('InteractableActionResult')[0]).toMatchObject({
      id: 'chest.d',
      result: 'OPENING',
      lifecycleState: 'INTERACTING',
    });
    h.dispose();
  });

  it('disposes cleanly and unfocuses on teardown', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.register({
      id: 'z',
      type: 'CHEST',
      position: { x: 0, y: 0, z: 0 },
      focusRadius: 3,
      verb: 'Open',
      label: 'Z',
    });
    h.setPlayer({ x: 0.5, y: 0, z: 0 });
    h.advance(0.1);
    expect(api.focusedId()).toBe('z');
    h.dispose();
    expect(h.eventsNamed('InteractableUnfocused')).toHaveLength(1);
  });
});

describe('InteractableRegistry — integration with chests', () => {
  it('chests auto-register with the OIE when the registry is installed first', async () => {
    const h = harness();
    await h.start([
      { id: 'oie.interactableRegistry', config: {} },
      {
        id: 'gameplay.chests',
        config: {
          chests: [{ id: 'chest.oie', position: { x: 0, y: 0, z: 0 } }],
        },
      },
    ]);
    const reg = h.runtime.services.require(InteractableRegistryService);
    const snap = reg.snapshot();
    expect(snap.some((s) => s.id === 'chest.oie' && s.type === 'CHEST')).toBe(true);
    h.dispose();
  });

  it('chests still work without the OIE registry installed', async () => {
    const h = harness();
    await h.start([
      {
        id: 'gameplay.chests',
        config: {
          chests: [{ id: 'chest.standalone', position: { x: 0, y: 0, z: 0 } }],
        },
      },
    ]);
    expect(h.runtime.services.has(InteractableRegistryService)).toBe(false);
    const chestsApi = h.runtime.services.require(ChestsService);
    h.setPlayer({ x: 0, y: 0, z: 0 });
    expect(chestsApi.requestOpen('chest.standalone')).toBe('OPENING');
    h.dispose();
  });
});

describe('InteractableRegistry — integration with collectibles', () => {
  it('collectibles auto-register with the OIE when the registry is installed first', async () => {
    const h = harness();
    await h.start([
      { id: 'oie.interactableRegistry', config: {} },
      {
        id: 'gameplay.collectibles',
        config: {
          collectibles: [{ id: 'gem.1', position: { x: 0, y: 0, z: 0 } }],
        },
      },
    ]);
    const reg = h.runtime.services.require(InteractableRegistryService);
    expect(reg.snapshot().some((s) => s.id === 'gem.1' && s.type === 'COLLECTIBLE')).toBe(true);
    h.dispose();
  });

  it('collectibles unregister after collection', async () => {
    const h = harness();
    await h.start([
      { id: 'oie.interactableRegistry', config: {} },
      {
        id: 'gameplay.collectibles',
        config: {
          collectibles: [{ id: 'coin.1', position: { x: 0, y: 0, z: 0 } }],
        },
      },
    ]);
    const reg = h.runtime.services.require(InteractableRegistryService);
    expect(reg.snapshot().some((s) => s.id === 'coin.1')).toBe(true);
    // Collect the item by walking into it.
    h.setPlayer({ x: 0, y: 0, z: 0 });
    h.advance(0.2);
    expect(reg.snapshot().some((s) => s.id === 'coin.1')).toBe(false);
    h.dispose();
  });
});

describe('InteractableRegistry — integration with doors', () => {
  it('doors auto-register with the OIE when the registry is installed first', async () => {
    const h = harness();
    await h.start([
      { id: 'oie.interactableRegistry', config: {} },
      {
        id: 'gameplay.doors',
        config: {
          doors: [
            {
              id: 'door.oie',
              position: { x: 0, y: 0, z: 0 },
              size: { x: 2, y: 3, z: 0.4 },
            },
          ],
        },
      },
    ]);
    const reg = h.runtime.services.require(InteractableRegistryService);
    expect(reg.snapshot().some((s) => s.id === 'door.oie' && s.type === 'DOOR')).toBe(true);
    h.dispose();
  });
});

describe('InteractableRegistry — interaction lifecycle', () => {
  it('tracks lifecycle through AVAILABLE -> FOCUSED -> INTERACTING -> COMPLETED', async () => {
    const h = harness();
    await h.start([
      { id: 'oie.interactableRegistry', config: {} },
      {
        id: 'gameplay.chests',
        config: {
          chests: [{ id: 'chest.lifecycle', position: { x: 0, y: 0, z: 0 } }],
        },
      },
    ]);
    const reg = h.runtime.services.require(InteractableRegistryService);
    h.setPlayer({ x: 1, y: 0, z: 0 });
    h.advance(0.1);
    expect(reg.focusedId()).toBe('chest.lifecycle');
    reg.reportResult('chest.lifecycle', 'OPENING', 'INTERACTING');
    expect(h.eventsNamed('InteractableActionResult')).toHaveLength(1);
    reg.reportResult('chest.lifecycle', 'OPEN', 'COMPLETED');
    expect(h.eventsNamed('InteractableActionResult')).toHaveLength(2);
    h.dispose();
  });
});

describe('InteractableRegistry — idempotency and concurrent safety', () => {
  it('re-registration updates spec without duplicate entities', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    api.register({
      id: 'x',
      type: 'CHEST',
      position: { x: 0, y: 0, z: 0 },
      focusRadius: 2,
      verb: 'Open',
      label: 'X',
    });
    api.register({
      id: 'x',
      type: 'CHEST',
      position: { x: 1, y: 0, z: 0 },
      focusRadius: 2,
      verb: 'Open',
      label: 'X2',
    });
    const snap = api.snapshot();
    expect(snap.filter((s) => s.id === 'x')).toHaveLength(1);
    expect(snap.find((s) => s.id === 'x')?.label).toBe('X2');
    h.dispose();
  });

  it('unregistering a non-existent id is a no-op', async () => {
    const h = harness();
    await h.start([{ id: 'oie.interactableRegistry', config: {} }]);
    const api = h.runtime.services.require(InteractableRegistryService);
    expect(() => api.unregister('nonexistent')).not.toThrow();
    h.dispose();
  });
});
