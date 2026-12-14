/**
 * The engine-neutral event boundary between the Three.js world (this
 * directory) and domain/React code, per `docs/ROADMAP.md` Phase 31 and
 * ADR-008 in `docs/DECISIONS.md`. Mirrors `../worldEvents.ts`'s
 * Phaser-free bus (Phase 9) but with its own vocabulary, since the two
 * renderers' event contracts stay independent during the migration window
 * (ADR-008: "Phaser is not retroactively erased"). Nothing here imports
 * `three`, so it stays unit-testable without a rendering context.
 *
 * Durable domain state must be keyed by these semantic ids, never by a
 * Three.js object UUID, mesh reference, or raw camera transform (ADR-008).
 */

export type RegionId = string;
export type ZoneId = string;
export type EntityId = string;
export type InteractionId = string;
export type WorldStateKey = string;

export type WorldEngineEventMap = {
  // Three.js -> domain
  PlayerEnteredZone: { zoneId: ZoneId };
  /** SM-P7: the player stepped out of a zone they were in (audio zones need the exit). */
  PlayerLeftZone: { zoneId: ZoneId };
  ObjectInteracted: { entityId: EntityId; interactionId: InteractionId };
  NpcApproached: { entityId: EntityId };
  /**
   * A collectible was picked up. The engine bridge forwards an engine collectible's
   * `CollectiblePickedUp { collectibleId }` here as `{ entityId: collectibleId }` (TR2 doubloons).
   */
  CollectiblePickedUp: { entityId: EntityId };
  /**
   * A build action on `entityId`. `order` carries the entity ids the child
   * arranged, in the order they arranged them, for a build whose *answer is
   * an arrangement* rather than a single placement - Storykeeper Castle's
   * binding lectern (`castleBindingLectern.ts`) is the first, seating three
   * story plates in three sockets. Optional, so the Phase 31 sandbox's
   * single-spot build is unchanged. The ids are the scene's own semantic
   * entity ids, never option ids: translating an arrangement into an answer
   * is the bindings' job, not the renderer's.
   */
  BuildActionRequested: { entityId: EntityId; order?: readonly EntityId[] };
  /**
   * Phase 32: what the camera's crosshair is centered on right now, so a HUD
   * reticle can read (e.g. "Pip") without the React layer running its own
   * raycasts. Edge-triggered by the scene (fired only when the focused
   * entity changes, `null` when nothing interactable is centered), the same
   * "once per change, not once per frame" discipline `NpcApproached` already
   * uses.
   */
  InteractableFocused: { entityId: EntityId | null };
  /**
   * LAI-JMP-01: the player left the ground in a jump (`airJump` for a second
   * jump in the air, only where a location allows one). For sound and
   * presentation only; nothing about progress depends on it.
   */
  PlayerJumped: { airJump: boolean };
  /** LAI-JMP-01: the player touched down, at `impactSpeed` m/s downward. */
  PlayerLanded: { impactSpeed: number };
  /**
   * Running & sprinting: how the player moves over the ground changed
   * (`idle`, `walk`, `run`, `sprint`). Edge-triggered, on the ground only. For
   * sound, presentation and future analytics-free HUD hints; nothing about
   * progress depends on it.
   */
  PlayerGaitChanged: { gait: 'idle' | 'walk' | 'run' | 'sprint' };
  /** Running & sprinting: one footstep, at the pace of the gait, for optional footstep audio. */
  PlayerFootstep: { gait: 'walk' | 'run' | 'sprint' };
  /**
   * LAI-JMP-01: the player fell out of the world and was put back where they last stood.
   * LAI-JMP-02: `HAZARD` is a platforming hazard (water under a missed jump); `checkpointId` is
   * the course checkpoint they went back to, when there was one. Never a loss of progress.
   */
  PlayerRecovered: {
    reason: 'FELL_OUT_OF_WORLD' | 'LEFT_PLAYABLE_AREA' | 'INVALID_POSITION' | 'HAZARD';
    checkpointId?: string | null;
    /** GE-007 (Firepeak requirement 7): the hazard that sent the child back, when one did. */
    hazardId?: string | null;
  };
  /**
   * LAI-ADV-LIFECYCLE-01c: the saved checkpoint asked for was not safe to continue from, so the
   * child started at the region's entry checkpoint instead. `UNKNOWN_CHECKPOINT`: the id names
   * no checkpoint now. `BLOCKED`: a collider covers it. `UNREACHABLE`: from the entry it is
   * behind something solid, such as a locked gate. Emitted once, after the scene is ready. The
   * saved id is never deleted; a host may flag it.
   */
  SpawnFellBack: {
    requestedCheckpointId: string;
    checkpointId: string;
    reason: 'UNKNOWN_CHECKPOINT' | 'BLOCKED' | 'UNREACHABLE';
  };
  /**
   * LAI-JMP-02 / LAI-JMP-04 platforms, for sound and presentation only; nothing about progress
   * depends on them. `cue` is a platform's own Sound Manager cue id, when it names one.
   */
  PlatformActivated: { platformId: string; cue?: string };
  PlatformMoving: { platformId: string; cue?: string };
  PlatformStopped: { platformId: string; cue?: string };
  PlatformVanished: { platformId: string };
  PlatformAppeared: { platformId: string };
  PlayerBounced: { platformId: string; cue?: string };
  /**
   * TR2 ER-01 target commits (engine `gameplay.targets`; the older live runtime never emits
   * them). Declared here so the parity test keeps both maps identical.
   */
  PlayerLandedOn: { entityId: string; platformId: string; commitMethod: 'LAND' };
  PlayerBouncedFrom: { entityId: string; platformId: string };
  PlayerBumpedHead: { entityId: string; platformId: string };
  PressurePlatePressed: { plateId: string };
  PressurePlateReleased: { plateId: string };
  PlatformSwitchToggled: { entityId: EntityId; on: boolean };
  /** A course checkpoint reached for the first time this visit (`label` is child-facing). */
  CourseCheckpointReached: { checkpointId: string; label: string };
  /** A platforming goal reached for the first time this visit (the end of a course). */
  PlatformGoalReached: { goalId: string };
  /** GE-066: a telegraphed hazard changed phase (`steadyWarning` is true under reduced motion). */
  HazardTelegraph: {
    hazardId: string;
    phase: 'WARN' | 'ACTIVE' | 'REST';
    secondsToImpact: number;
    steadyWarning: boolean;
  };
  /** GE-066: an engine platform changed phase (crumble, blink, gone, back). */
  PlatformPhaseChanged: {
    platformId: string;
    phase: string;
    warning: 'BLINK' | 'STEADY_DIM' | null;
  };
  /** GE-066: the child stepped on a surface; `footstepCue` is its own sound cue, if any. */
  SurfaceFootstep: { surfaceId: string; footstepCue: string | null };
  /*
   * TR2 engine bridge (ER-02, ER-03, ER-04, ER-09): Game Engine Core gameplay presentation events
   * the bridge forwards unchanged (payloads equal to the engine's `GameplayPresentationEventMap`;
   * `engineEventParity.test.ts`). Presentation only: never a claim, never a grade.
   */
  /** ER-02: a breakable broke (once per visit). */
  BreakableBroken: { breakableId: string; by: 'STOMP' | 'ACTION' };
  /** ER-03: a roller's warning starts, at least 1.5 s before it rolls (steady under reduced motion). */
  RollerTelegraphed: {
    rollerId: string;
    laneId: string;
    kind: string;
    secondsToRoll: number;
    steadyWarning: boolean;
  };
  /** ER-03: the roller starts rolling down its lane. */
  RollerStarted: { rollerId: string; laneId: string };
  /** ER-03: the roller reached the lane end and despawned. */
  RollerEnded: { rollerId: string; laneId: string };
  /** ER-04: an ability was granted by its pickup (first pickup only). */
  AbilityGained: { abilityId: string; pickupId: string };
  /** ER-04: an ability's effect ended (left every zone, or a recovery). Never a time-out. */
  AbilityEnded: { abilityId: string; reason: 'LEFT_ZONES' | 'RECOVERED' };
  /** ER-09: the child entered a water hazard (once per entry), for a splash. */
  PlayerEnteredWater: {
    hazardId: string;
    position: Readonly<{ x: number; y: number; z: number }>;
  };
  // domain -> Three.js
  QuestStateChanged: { questId: string; state: string };
  WorldStateChanged: { worldStateKey: WorldStateKey };
  InventoryChanged: { itemId: string };
  NpcStateChanged: { entityId: EntityId; metByChild: boolean };
};

export type WorldEngineEventName = keyof WorldEngineEventMap;

type Listener<Name extends WorldEngineEventName> = (detail: WorldEngineEventMap[Name]) => void;

/** Sees every event by name (`WorldEngineEventBus.tap`); development tooling only. */
export type WorldEngineEventTap = <Name extends WorldEngineEventName>(
  name: Name,
  detail: WorldEngineEventMap[Name],
) => void;

/** A minimal typed pub/sub bus. One instance per mounted world-engine view. */
export class WorldEngineEventBus {
  private readonly listeners = new Map<WorldEngineEventName, Set<Listener<WorldEngineEventName>>>();
  private readonly taps = new Set<WorldEngineEventTap>();

  emit<Name extends WorldEngineEventName>(name: Name, detail: WorldEngineEventMap[Name]): void {
    // Observers first (the debug event log), so the log shows an event before its consequences.
    for (const tap of [...this.taps]) tap(name, detail);
    const forName = this.listeners.get(name);
    if (!forName) {
      return;
    }
    // Copy before iterating: a listener may unsubscribe itself mid-emit.
    for (const listener of [...forName]) {
      (listener as Listener<Name>)(detail);
    }
  }

  on<Name extends WorldEngineEventName>(name: Name, listener: Listener<Name>): () => void {
    let forName = this.listeners.get(name);
    if (!forName) {
      forName = new Set();
      this.listeners.set(name, forName);
    }
    forName.add(listener as Listener<WorldEngineEventName>);
    return () => {
      forName.delete(listener as Listener<WorldEngineEventName>);
    };
  }

  /**
   * Observes every event, whatever its name: development tooling only (the `?debug` event log).
   * A tap must only read; gameplay listens with `on`. Returns the unsubscribe.
   */
  tap(observer: WorldEngineEventTap): () => void {
    this.taps.add(observer);
    return () => {
      this.taps.delete(observer);
    };
  }

  /** Drops every listener. Call on world-view unmount. */
  removeAllListeners(): void {
    this.listeners.clear();
    this.taps.clear();
  }
}
