import { createContext, useContext } from 'react';
import type { OpenAttempt } from './entryApi';

/**
 * LAI-ADV-LIFECYCLE-01b: the child's entry decision, handed to whatever plays the adventure (the
 * step runners, the castle's inline sessions, the Writing Room, a 3D scene). It is set only by
 * `AdventureEntryGate`, after the child chose, and never travels in the URL.
 *
 * The shared session hooks refuse to start or resume without it (apart from a co-op join), so an
 * adventure that plays through them inherits the gate by default.
 *
 * For a 3D scene (agreed with LAI-11, LAI-ADV-LIFECYCLE-01c):
 * - `continue`: restore the attempt's checkpoint (`openSession.checkpoint`), then a portal
 *   arrival, then the saved world checkpoint, then the entry;
 * - `start`: a portal arrival, then the saved world checkpoint, then the entry;
 * - `start-over` and `play-again`: the entry only. Attempt saves are ignored. Persistent world
 *   state (a repaired bridge, unlocks) is never reset.
 * Every attempt-scoped write carries `{ sessionId, attempt, requestId }`, so the server can refuse
 * a late write from an earlier attempt.
 */
export type EntryDecision = 'start' | 'continue' | 'start-over' | 'play-again';

export interface AdventureEntryGrant {
  adventureSlug: string;
  decision: EntryDecision;
  /** The attempt the child plays (Django's ACTIVE session for this adventure). */
  sessionId: string;
  /** 1 for the first attempt; rises with each Start Over and Play Again. */
  attempt: number;
  /** One id per gate decision. */
  requestId: string;
  /** The attempt as Django last described it (checkpoint and counts), for Continue. */
  openSession: OpenAttempt | null;
}

export const AdventureEntryContext = createContext<AdventureEntryGrant | null>(null);

/** The gate's decision for this adventure, or null outside a gate. */
export function useAdventureEntry(): AdventureEntryGrant | null {
  return useContext(AdventureEntryContext);
}

/**
 * The decision, only if it is for `adventureSlug`. A gate for another adventure (a castle story
 * nested in a room's gate, say) never lets this one play.
 */
export function useAdventureEntryFor(adventureSlug: string): AdventureEntryGrant | null {
  const grant = useContext(AdventureEntryContext);
  return grant && grant.adventureSlug === adventureSlug ? grant : null;
}
