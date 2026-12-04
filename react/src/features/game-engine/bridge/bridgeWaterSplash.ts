import { DoubleSide, Mesh, MeshBasicMaterial, RingGeometry, type Scene } from 'three';
import { onPresentation, type EngineRuntime, type EventMap } from '@lai/game-engine';

/**
 * TR2 ER-09 on region play: the bridge's default splash when the child enters a hazard authored
 * `surface: 'WATER'` (`PlayerEnteredWater`). A ring on the water at the entry point widens and
 * fades over `SPLASH_SECONDS`; under reduced motion it does not widen, it only fades. Presentation
 * only: the recovery that follows is the ordinary hazard recovery. At most `MAX_SPLASHES` rings
 * exist at once (the oldest is reused), and every object is tracked in `runtime.resources`.
 */

export const SPLASH_SECONDS = 0.6;
const MAX_SPLASHES = 4;
const SPLASH_COLOR = 0xdff6ff;
const START_RADIUS = 0.3;
const END_RADIUS = 1.4;
const WATER_LIFT = 0.04;

export interface WaterSplashView {
  update(dt: number): void;
}

export function mountWaterSplash(
  runtime: EngineRuntime<EventMap>,
  scene: Scene,
  options: { reducedMotion: () => boolean },
): WaterSplashView {
  const scope = runtime.resources;
  const geometry = scope.track(new RingGeometry(0.8, 1, 32));
  geometry.rotateX(-Math.PI / 2);
  const rings: { mesh: Mesh; material: MeshBasicMaterial; age: number }[] = [];
  let next = 0;

  const ringFor = () => {
    if (rings.length < MAX_SPLASHES) {
      const material = scope.track(
        new MeshBasicMaterial({
          color: SPLASH_COLOR,
          transparent: true,
          opacity: 0,
          side: DoubleSide,
          depthWrite: false,
        }),
      );
      const mesh = new Mesh(geometry, material);
      mesh.name = `engine.water.splash.${rings.length}`;
      mesh.visible = false;
      scene.add(mesh);
      scope.track(() => {
        scene.remove(mesh);
      });
      rings.push({ mesh, material, age: SPLASH_SECONDS });
    }
    const ring = rings[next % MAX_SPLASHES]!;
    next += 1;
    return ring;
  };

  scope.track(
    onPresentation(runtime, 'PlayerEnteredWater', ({ position }) => {
      const ring = ringFor();
      ring.age = 0;
      ring.mesh.position.set(position.x, position.y + WATER_LIFT, position.z);
      ring.mesh.visible = true;
    }),
  );

  const draw = (ring: (typeof rings)[number]) => {
    const t = Math.min(1, ring.age / SPLASH_SECONDS);
    const radius = options.reducedMotion()
      ? END_RADIUS * 0.6
      : START_RADIUS + (END_RADIUS - START_RADIUS) * t;
    ring.mesh.scale.set(radius, 1, radius);
    ring.material.opacity = 0.8 * (1 - t);
    ring.mesh.visible = t < 1;
  };

  return {
    update(dt) {
      for (const ring of rings) {
        if (!ring.mesh.visible) continue;
        ring.age += dt;
        draw(ring);
      }
    },
  };
}
