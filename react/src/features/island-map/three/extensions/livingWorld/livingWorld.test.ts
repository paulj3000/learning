import { describe, expect, it } from 'vitest';
import { AmbientLight, Color, DirectionalLight, Scene } from 'three';
import { LIGHTING_PRESETS } from '@lai/game-engine';
import { SOURCE_LOCATION_MANIFESTS } from '../../runtime/manifests';
import { SOURCE_WORLD_EXTENSIONS } from '../index';
import { PIRATE_BUILDER_BAY_MANIFEST } from '../../runtime/manifests/pirateBuilderBay';
import type { WorldExtensionContext } from '../../runtime/extensionRegistry';
import { LIVING_WORLD_EXTENSION_ID, livingWorldBindings, readLweEnabled } from './lweConfig';
import { livingWorldExtension } from './livingWorldScene';
import { createLivingWorldClock, TRANSITION_SECONDS } from './livingWorldLighting';

describe('the Living World flag', () => {
  it('is on only for the exact string "true"', () => {
    expect(readLweEnabled({})).toBe(false);
    for (const v of ['', 'TRUE', '1', 'yes', 'false', ' true'])
      expect(readLweEnabled({ VITE_LAI_LWE_ENABLED: v })).toBe(false);
    expect(readLweEnabled({ VITE_LAI_LWE_ENABLED: 'true' })).toBe(true);
  });

  it('adds nothing to a manifest when off, and one binding when on', () => {
    const cfg = { initialHours: 10, realmHoursPerSecond: 0.05 };
    expect(livingWorldBindings(false, cfg)).toEqual([]);
    expect(livingWorldBindings(true, cfg)).toEqual([
      { extensionId: LIVING_WORLD_EXTENSION_ID, config: cfg },
    ]);
  });

  it('leaves Pirate Builder Bay without the extension in a default build', () => {
    expect(PIRATE_BUILDER_BAY_MANIFEST.extensions?.map((e) => e.extensionId)).not.toContain(
      LIVING_WORLD_EXTENSION_ID,
    );
    expect(SOURCE_LOCATION_MANIFESTS.length).toBeGreaterThan(0);
  });

  it('is registered, so a binding resolves, but no manifest binds it unless the flag is on', () => {
    expect(SOURCE_WORLD_EXTENSIONS.get(LIVING_WORLD_EXTENSION_ID)).toBe(livingWorldExtension);
    for (const manifest of SOURCE_LOCATION_MANIFESTS)
      expect((manifest.extensions ?? []).map((e) => e.extensionId)).not.toContain(
        LIVING_WORLD_EXTENSION_ID,
      );
  });
});

describe('the world clock driving the light', () => {
  const opts = { initialHours: 10, realmHoursPerSecond: 0.5, frozen: false };

  it('starts at the preset for the starting hour', () => {
    const clock = createLivingWorldClock(opts);
    expect(clock.timeOfDay()).toBe('MIDDAY');
    expect(clock.values()).toEqual(LIGHTING_PRESETS.DAY);
  });

  it('drifts toward dusk without a jump', () => {
    const clock = createLivingWorldClock({ ...opts, initialHours: 16.9 });
    let previous = clock.values().ambientIntensity;
    let biggest = 0;
    for (let i = 0; i < 4000; i += 1) {
      clock.step(0.1);
      const now = clock.values().ambientIntensity;
      biggest = Math.max(biggest, Math.abs(now - previous));
      previous = now;
    }
    expect(clock.timeOfDay()).not.toBe('AFTERNOON');
    expect(biggest).toBeLessThan(0.02);
  });

  it('settles exactly on the next preset after the transition', () => {
    const clock = createLivingWorldClock({
      initialHours: 17.9999,
      realmHoursPerSecond: 0.001,
      frozen: false,
    });
    const first = clock.timeOfDay();
    clock.step(0.2); // crosses into the next band
    expect(clock.timeOfDay()).not.toBe(first);
    for (let t = 0; t < TRANSITION_SECONDS + 2; t += 0.5) clock.step(0.5);
    expect(Object.values(LIGHTING_PRESETS)).toContainEqual(clock.values());
  });

  it('holds still when frozen (reduced motion)', () => {
    const clock = createLivingWorldClock({ ...opts, frozen: true });
    const start = clock.values();
    for (let i = 0; i < 1000; i += 1) expect(clock.step(1)).toBeNull();
    expect(clock.values()).toEqual(start);
    expect(clock.timeOfDay()).toBe('MIDDAY');
  });
});

describe('the extension on a scene', () => {
  function mountOn(scene: Scene, config: Record<string, number>, reducedMotion = false) {
    let frame: ((dt: number) => void) | undefined;
    let unsubscribed = false;
    const context = {
      scene,
      config,
      reducedMotion,
      onFrame: (cb: (dt: number) => void) => {
        frame = cb;
        return () => {
          unsubscribed = true;
        };
      },
    } as unknown as WorldExtensionContext;
    const mount = livingWorldExtension.mount(context);
    return {
      frame: (dt: number) => frame?.(dt),
      dispose: () => mount && mount.dispose?.(),
      unsubscribed: () => unsubscribed,
    };
  }

  function sceneWithRig() {
    const scene = new Scene();
    scene.background = new Color(0x9fd4ec);
    const ambient = new AmbientLight(0xffffff, 0.9);
    const sun = new DirectionalLight(0xffffff, 1.4);
    sun.position.set(3, 8, 5);
    scene.add(ambient, sun);
    return { scene, ambient, sun };
  }

  it("applies the preset to the realm's own lights and sky, leaving the sun where it is", () => {
    const { scene, ambient, sun } = sceneWithRig();
    mountOn(scene, { initialHours: 10, realmHoursPerSecond: 0.05 });
    expect(ambient.intensity).toBe(LIGHTING_PRESETS.DAY!.ambientIntensity);
    expect(sun.intensity).toBe(LIGHTING_PRESETS.DAY!.sunIntensity);
    expect((scene.background as Color).getHex()).toBe(LIGHTING_PRESETS.DAY!.skyColor);
    expect(sun.position.toArray()).toEqual([3, 8, 5]);
  });

  it('changes the light over time and stops on dispose', () => {
    const { scene, ambient } = sceneWithRig();
    const m = mountOn(scene, { initialHours: 17.9, realmHoursPerSecond: 1 });
    const before = ambient.intensity;
    for (let i = 0; i < 400; i += 1) m.frame(0.25);
    expect(ambient.intensity).not.toBe(before);
    m.dispose();
    expect(m.unsubscribed()).toBe(true);
  });

  it('never changes the light under reduced motion', () => {
    const { scene, ambient } = sceneWithRig();
    const m = mountOn(scene, { initialHours: 17.9, realmHoursPerSecond: 1 }, true);
    const at = ambient.intensity;
    for (let i = 0; i < 400; i += 1) m.frame(0.25);
    expect(ambient.intensity).toBe(at);
  });

  it('survives a scene with no lights and a bad config', () => {
    const scene = new Scene();
    const m = mountOn(scene, { initialHours: Number.NaN });
    expect(() => m.frame(1)).not.toThrow();
  });
});
