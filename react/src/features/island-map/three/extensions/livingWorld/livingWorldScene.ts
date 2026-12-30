import { AmbientLight, Color, DirectionalLight, type Object3D } from 'three';
import type { LightingValues } from '@lai/game-engine';
import type { WorldExtension, WorldExtensionContext } from '../../runtime/extensionRegistry';
import { LIVING_WORLD_EXTENSION_ID } from './lweConfig';
import { createLivingWorldClock } from './livingWorldLighting';

/**
 * The Living World Engine in a realm (LWE-20, ADR-093): the engine's world clock and lighting
 * presets move the realm's own ambient light, sun and sky through a gentle day. It carries no
 * game state, scores nothing and calls no server: it only changes how the light looks, and
 * holds still for `prefers-reduced-motion`. It uses the lights the runtime already made, so the
 * realm's own rig stays the source of positions and shadows; only colours and intensities move.
 *
 * Known limits: the starting preset is applied once at mount even when the clock is frozen, and
 * `reducedMotion` is read once at mount, so changing it mid-visit applies on the next visit.
 *
 * Mounted only when a manifest binds it, and a manifest binds it only when
 * `VITE_LAI_LWE_ENABLED=true` (`livingWorldBindings`).
 */
function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export const livingWorldExtension: WorldExtension = {
  id: LIVING_WORLD_EXTENSION_ID,
  mount(context: WorldExtensionContext) {
    const clock = createLivingWorldClock({
      initialHours: numberOr(context.config.initialHours, 10),
      realmHoursPerSecond: numberOr(context.config.realmHoursPerSecond, 0.05),
      frozen: Boolean(context.reducedMotion),
    });
    let ambient: AmbientLight | undefined;
    let sun: DirectionalLight | undefined;
    context.scene.traverse((object: Object3D) => {
      if (!ambient && object instanceof AmbientLight) ambient = object;
      if (!sun && object instanceof DirectionalLight) sun = object;
    });
    const apply = (v: LightingValues) => {
      if (ambient) {
        ambient.color.setHex(v.ambientColor);
        ambient.intensity = v.ambientIntensity;
      }
      if (sun) {
        sun.color.setHex(v.sunColor);
        sun.intensity = v.sunIntensity;
      }
      if (context.scene.background instanceof Color) context.scene.background.setHex(v.skyColor);
    };
    apply(clock.values());
    const stop = context.onFrame((dt) => {
      const changed = clock.step(dt);
      if (changed) apply(changed);
    });
    return { dispose: stop };
  },
};
