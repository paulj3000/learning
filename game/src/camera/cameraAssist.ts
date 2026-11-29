/**
 * ER-08: camera assist for platforming. An opt-in, gentle recentre of the third-person yaw behind
 * the direction of travel, so a child on a vertical route does not lose the view.
 *
 * Pure maths (no scene, no DOM), reusing LAI-2104S's `assistedYaw` for the turn itself. The
 * engine owns it; the host calls `update` once per frame, after the child's look input has been
 * applied, and writes the returned yaw back to the controller.
 *
 * Rules (each tested):
 * - Off unless the location asks (`assist.recentre: true`); an absent config changes nothing.
 * - Any look input (stick, drag, mouse, keys) cancels the assist that frame and restarts the idle
 *   delay. It never fights the child.
 * - Only after `idleSeconds` with no look input.
 * - Only while the child is walking: horizontal speed of their OWN movement at least
 *   `MIN_TRAVEL_SPEED` (platform carry is not their movement). Standing still: no turn.
 * - Not while moving backwards: if the direction of travel is more than `BACKWARD_ANGLE` off the
 *   view's forward, the view stays put (swinging 180 degrees behind a child who is backing up
 *   would be disorienting). Forward and strafing recentre.
 * - Bounded turn rate (`maxTurnRateDegPerSec`, 10 to 90) and a dead zone, so it never snaps.
 * - Reduced motion: OFF. Recentring moves the view without being asked, which reduced motion
 *   rules out, and `assistedYaw`'s reduced-motion cut would be a jump. There is no override.
 * - Third-person only (the host does not call it in first-person).
 */

import { assistedYaw, shortestAngle } from '../navigation/guidedCamera';
import { DEFAULT_CAMERA_ASSIST, type CameraAssistConfiguration } from './playerPresentation';

/** Slowest own horizontal speed that counts as travelling, m/s. */
export const MIN_TRAVEL_SPEED = 0.5;
/** Past this angle between travel and the view's forward the child is going backwards, radians (120 degrees). */
export const BACKWARD_ANGLE = (Math.PI * 2) / 3;
/** Below this, the view is already behind the child, radians (about 2 degrees). */
export const RECENTRE_DEAD_ZONE = 0.035;

export interface CameraAssistInput {
  /** The controller's yaw after this frame's look input (controller convention, forward at 0 is +Z). */
  yaw: number;
  /** True when the child gave look input this frame (right stick, drag, mouse, keys). */
  lookInput: boolean;
  /** The child's own horizontal velocity, m/s (not platform carry). */
  velocity: { x: number; z: number };
  reducedMotion?: boolean;
}

export class CameraAssist {
  private readonly config: CameraAssistConfiguration;
  private idle = 0;

  constructor(config?: Partial<CameraAssistConfiguration> | null) {
    this.config = { ...DEFAULT_CAMERA_ASSIST, ...(config ?? {}) };
  }

  /** Whether this assist can ever act. */
  get enabled(): boolean {
    return this.config.recentre === true;
  }

  /** Seconds since the last look input. */
  get idleSeconds(): number {
    return this.idle;
  }

  /** Forget the idle time (a teleport or safe return). */
  reset(): void {
    this.idle = 0;
  }

  /** The yaw for this frame: the input yaw unless the assist is turning the view. */
  update(deltaSeconds: number, input: CameraAssistInput): number {
    if (!this.enabled) return input.yaw;
    if (input.lookInput) {
      this.idle = 0;
      return input.yaw;
    }
    if (!(deltaSeconds > 0)) return input.yaw;
    this.idle += deltaSeconds;
    if (input.reducedMotion === true) return input.yaw;
    if (this.idle < this.config.idleSeconds) return input.yaw;

    const { x, z } = input.velocity;
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x, z) < MIN_TRAVEL_SPEED) {
      return input.yaw;
    }
    const heading = Math.atan2(x, z);
    const off = Math.abs(shortestAngle(input.yaw, heading));
    if (off > BACKWARD_ANGLE || off < RECENTRE_DEAD_ZONE) return input.yaw;
    return assistedYaw(input.yaw, heading, deltaSeconds, {
      maxTurnRate: (this.config.maxTurnRateDegPerSec * Math.PI) / 180,
    });
  }
}
