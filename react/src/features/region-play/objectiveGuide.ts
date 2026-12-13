/**
 * NAV-ENGINE-03c: what the guide marks in a Django Area. Pure: no React, no engine.
 *
 * 1. The child's preference and age band decide whether anything is marked (OD-12 profiles;
 *    `off` always wins).
 * 2. The next quest objective's server-named subject, joined to a placement (NAV-ENGINE-03b),
 *    when it stands in this Area.
 * 3. Otherwise the next unsolved, unlocked puzzle (#221's mark), exactly as before.
 *
 * The marker is a visual extra. The words (the HUD cue and the Hint) stay the accessible route,
 * and nothing here moves the child, opens a door or decides access.
 */
import {
  guideToObjective,
  guidanceFor,
  nodeForRegion,
  type GraphAgeBand,
  type GuidancePreference,
  type ObjectiveSubjectId,
} from '@lai/game-engine/navigation';
import type { QuestEntry, RegionBootstrap } from '../../api/play/types';
import { withRegionPlacements } from '../portal/destinations/objectivePlacements';
import { worldGraph } from '../portal/destinations/worldGraph';

/**
 * The subject of the child's next step: the first unfinished required objective of the active
 * quest's current stage that the server named, else the giver of a quest on offer (where the
 * child starts it). Null when there is nothing to point at.
 */
export function nextObjectiveSubject(quests: readonly QuestEntry[]): ObjectiveSubjectId | null {
  const active = quests.find((quest) => quest.status === 'ACTIVE');
  if (active) {
    const stage = active.stages.find((candidate) => candidate.id === active.currentStageId);
    for (const each of stage ? [stage] : active.stages) {
      for (const objective of each.objectives) {
        if (!objective.optional && !objective.complete && objective.subject) {
          return objective.subject;
        }
      }
    }
    return null;
  }
  const offered = quests.find((quest) => quest.status === 'AVAILABLE' && quest.giverNpcId);
  return offered ? `npc:${offered.giverNpcId}` : null;
}

export interface GuideChoice {
  /** The entity to mark, or null for none. */
  entityId: string | null;
  /** Whether a change of mark should pulse (the band's profile: Sprouts only by default). */
  pulseOnChange: boolean;
  /** Where the mark came from, for tests and the status file; never shown to the child. */
  source: 'objective' | 'next-puzzle' | 'none';
}

export interface GuideChoiceInput {
  bootstrap: RegionBootstrap | null;
  regionId: string;
  band: GraphAgeBand | null;
  preference: GuidancePreference;
  /** #221's next unsolved, unlocked puzzle entity. */
  nextPuzzleEntityId: string | null;
}

export function chooseGuideTarget(input: GuideChoiceInput): GuideChoice {
  const settings = guidanceFor(input.band, input.preference);
  if (!settings.showMarker || !input.bootstrap) {
    return { entityId: null, pulseOnChange: false, source: 'none' };
  }
  const graph = worldGraph();
  const here = nodeForRegion(graph, input.regionId);
  const waypoint = guideToObjective(
    graph,
    withRegionPlacements(input.bootstrap),
    nextObjectiveSubject(input.bootstrap.quests),
    {
      band: input.band,
      // In the Area the mark needs no access answer; a way elsewhere is the app pages' job.
      access: null,
      hereDestinationId: here?.id ?? null,
      preference: input.preference,
    },
  );
  if (waypoint.kind === 'mark') {
    return {
      entityId: waypoint.entityId,
      pulseOnChange: settings.pulseOnChange,
      source: 'objective',
    };
  }
  if (input.nextPuzzleEntityId) {
    return {
      entityId: input.nextPuzzleEntityId,
      pulseOnChange: settings.pulseOnChange,
      source: 'next-puzzle',
    };
  }
  return { entityId: null, pulseOnChange: false, source: 'none' };
}
