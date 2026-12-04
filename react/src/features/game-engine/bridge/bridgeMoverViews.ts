import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  type Object3D,
  type Scene,
} from 'three';
import {
  BreakablesService,
  RollersService,
  createRollerLane,
  onPresentation,
  type EngineRuntime,
  type EventMap,
} from '@lai/game-engine';

/**
 * TR2 ER-02 and ER-03 on region play: the bridge's default views for breakables and rollers, so
 * neither is ever an invisible collider or an unannounced hazard. Drawn only when the host gives
 * the bridge a scene; every object is tracked in `runtime.resources`.
 *
 * - **Breakables:** a crate box at the authored box (bottom centre, size), hidden once broken. When
 *   the Area already draws an entity with the breakable's id (a PROP placement with a model, found
 *   through `entityRoot`), the bridge draws nothing for it and hides that entity's root instead.
 * - **Rollers:** a log (a cylinder across the lane, `radius`, `width`) that follows the engine's
 *   derived state (position, heading, roll angle) and is visible only while TELEGRAPH or ROLLING,
 *   plus a lane strip on the ground along every leg, shown from the warning to the end of the roll.
 *   During the warning the strip pulses; under reduced motion it is steady and full (the warning
 *   is still at least 1.5 s, so the child always sees it coming).
 *
 * - **Engine collectibles:** not drawn by the bridge; an entity the Area placed with the
 *   collectible's id (the Bouncing Coconut's stand-in) is hidden once it is picked up.
 *
 * Presentation only: nothing here changes contact, recovery or any event.
 */

export interface MoverViewsOptions {
  reducedMotion: () => boolean;
  /** The host's drawn root for an entity id, if the Area placed one (`WorldExtensionContext.entityRoot`). */
  entityRoot?: (entityId: string) => Object3D | undefined;
}

export interface MoverViews {
  /** Once per rendered frame, after `runtime.tick`. */
  update(dt: number): void;
}

const CRATE_COLOR = 0xa47148;
const LOG_COLOR = 0x6b4f2a;
const LANE_COLOR = 0xffb703;
const LANE_LIFT = 0.025;
const LANE_OPACITY = 0.45;
/** Pulses per second of the lane strip during the warning (not under reduced motion). */
const PULSE_HZ = 2;

export function mountMoverViews(
  runtime: EngineRuntime<EventMap>,
  scene: Scene,
  options: MoverViewsOptions,
): MoverViews {
  const scope = runtime.resources;
  const add = <T extends Object3D>(object: T): T => {
    scene.add(object);
    scope.track(() => {
      scene.remove(object);
    });
    return object;
  };

  // --- breakables ---
  const breakables = runtime.services.get(BreakablesService);
  const crates: { id: string; object: Object3D }[] = [];
  if (breakables) {
    const config = runtime.capabilityConfig<{ breakables?: { id: string }[] }>(
      'gameplay.breakables',
    );
    for (const { id } of config?.breakables ?? []) {
      const spec = breakables.specOf(id);
      if (!spec) continue;
      const placed = options.entityRoot?.(id);
      if (placed) {
        crates.push({ id, object: placed });
        continue;
      }
      const mesh = add(
        new Mesh(
          scope.track(new BoxGeometry(spec.size.x, spec.size.y, spec.size.z)),
          scope.track(new MeshStandardMaterial({ color: CRATE_COLOR })),
        ),
      );
      mesh.name = `engine.breakable.${id}`;
      mesh.position.set(spec.position.x, spec.position.y + spec.size.y / 2, spec.position.z);
      crates.push({ id, object: mesh });
    }
  }

  // --- engine collectibles drawn by the Area (an ability's pickup stand-in) ---
  // The bridge draws no collectible; when the Area placed an entity with the collectible's id,
  // that entity is hidden once the child picks it up.
  if (options.entityRoot) {
    const rootOf = options.entityRoot;
    scope.track(
      onPresentation(runtime, 'CollectiblePickedUp', ({ collectibleId }) => {
        const root = rootOf(collectibleId);
        if (root) root.visible = false;
      }),
    );
  }

  // --- rollers ---
  const rollers = runtime.services.get(RollersService);
  const logs: {
    id: string;
    group: Group;
    roll: Group;
    lane: Mesh[];
    laneMaterial: MeshBasicMaterial;
  }[] = [];
  if (rollers) {
    for (const { id, spec } of rollers.states()) {
      const group = add(new Group());
      group.name = `engine.roller.${id}`;
      const roll = new Group();
      group.add(roll);
      const log = new Mesh(
        scope.track(new CylinderGeometry(spec.radius, spec.radius, spec.width, 16)),
        scope.track(new MeshStandardMaterial({ color: LOG_COLOR })),
      );
      log.rotation.z = Math.PI / 2; // the axis lies across the direction of travel
      roll.add(log);
      roll.position.y = spec.radius;
      group.visible = false;

      const laneMaterial = scope.track(
        new MeshBasicMaterial({
          color: LANE_COLOR,
          transparent: true,
          opacity: LANE_OPACITY,
          side: DoubleSide,
          depthWrite: false,
        }),
      );
      const points = createRollerLane(spec).motion.points;
      const lane: Mesh[] = [];
      for (let leg = 0; leg + 1 < points.length; leg += 1) {
        const a = points[leg]!;
        const b = points[leg + 1]!;
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        if (length < 1e-6) continue;
        const plane = scope.track(new PlaneGeometry(spec.width, length));
        plane.rotateX(-Math.PI / 2);
        const strip = add(new Mesh(plane, laneMaterial));
        strip.name = `engine.roller.${id}.lane.${leg}`;
        strip.position.set(
          spec.start.x + (a.x + b.x) / 2,
          spec.start.y + (a.y + b.y) / 2 + LANE_LIFT,
          spec.start.z + (a.z + b.z) / 2,
        );
        strip.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        strip.visible = false;
        lane.push(strip);
      }
      logs.push({ id, group, roll, lane, laneMaterial });
    }
  }

  let elapsed = 0;
  return {
    update(dt) {
      elapsed += dt;
      for (const crate of crates) {
        crate.object.visible = !breakables!.isBroken(crate.id);
      }
      const steady = options.reducedMotion();
      for (const view of logs) {
        const state = rollers!.stateOf(view.id);
        if (!state) continue;
        view.group.visible = state.visible;
        view.group.position.set(state.position.x, state.position.y, state.position.z);
        view.group.rotation.y = state.heading;
        view.roll.rotation.x = state.rollAngle;
        const active = state.phase === 'TELEGRAPH' || state.phase === 'ROLLING';
        for (const strip of view.lane) strip.visible = active;
        view.laneMaterial.opacity =
          state.phase === 'TELEGRAPH' && !steady
            ? LANE_OPACITY * (0.55 + 0.45 * Math.abs(Math.sin(elapsed * Math.PI * PULSE_HZ)))
            : LANE_OPACITY;
      }
    },
  };
}
