import type { WorldEngineEventBus } from '../../island-map/three/worldEngineEvents';

/**
 * TR2-07: the audible half of the engine's gameplay presentation events (ER-02, ER-03, ER-04),
 * which the bridge already forwards: a log's warning and roll, a crate breaking, the Bouncing
 * Coconut gained and worn off. Pure wiring over existing events: no timers, no game state, never
 * a claim or a grade. A region maps only the moments it has; the rest stay silent.
 */
export interface PresentationCues {
  /** A rolling log's warning starts (at least 1.5 s before it rolls). */
  readonly rollerTelegraphed?: string;
  /** A rolling log starts down its lane. */
  readonly rollerStarted?: string;
  /** A breakable (a crate) broke, by a stomp or the action button. */
  readonly breakableBroken?: string;
  /** A power-up was picked up (first pickup only). */
  readonly abilityGained?: string;
  /** A power-up's effect ended because the child left its zones. A recovery is never sounded. */
  readonly abilityEnded?: string;
}

export function listenPresentationCues(
  bus: WorldEngineEventBus,
  play: (cue: string) => void,
  cues: PresentationCues,
): () => void {
  const offs: (() => void)[] = [];
  const { rollerTelegraphed, rollerStarted, breakableBroken, abilityGained, abilityEnded } = cues;
  if (rollerTelegraphed) offs.push(bus.on('RollerTelegraphed', () => play(rollerTelegraphed)));
  if (rollerStarted) offs.push(bus.on('RollerStarted', () => play(rollerStarted)));
  if (breakableBroken) offs.push(bus.on('BreakableBroken', () => play(breakableBroken)));
  if (abilityGained) offs.push(bus.on('AbilityGained', () => play(abilityGained)));
  if (abilityEnded) {
    offs.push(
      bus.on('AbilityEnded', ({ reason }) => {
        // Wearing off after a fall is part of the recovery, never a second "you lost it" sound.
        if (reason === 'LEFT_ZONES') play(abilityEnded);
      }),
    );
  }
  return () => {
    for (const off of offs) off();
  };
}
