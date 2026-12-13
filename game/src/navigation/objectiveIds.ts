/**
 * NAV-ENGINE-02d: objective ids, the contract NAV-ENGINE-03 slices 2 and 3 build on.
 *
 * A quest objective names something in the world (an NPC, an item, an adventure, a world change,
 * a Place or a discovery), never a destination or a scene entity. Guidance needs the second:
 * `{destinationId, entityId}`. This module fixes the words both sides use for the join:
 *
 * - `ObjectiveSubject`: what an objective points at, in world terms, one kind per quest primitive
 *   (`OBJECTIVE_SUBJECT_KIND`). A skill goal (`LEARN`) has no subject: a skill has no place.
 * - `ObjectiveSubjectId`: the stable string form, `<kind>:<id>`, for example `npc:pip`.
 * - `ObjectivePlacement`: one row saying where a subject is: a world-graph destination and, when
 *   the subject stands in that scene, the entity id `guide.setTarget` takes.
 * - `ObjectiveLocation`: the join's answer, the shape NAV-ENGINE-03's `ObjectiveTarget` takes.
 *
 * Types and one constant only: nothing here reads a quest, a scene or the server, and no caller
 * exists yet. The rules the join must follow are in docs/engineering/navigation/world-graph.md,
 * "Objective ids (02d)". The join never decides access: the location it gives is still asked of
 * Django through `canAccessDestination`, and the AI Engine may read a location but never supplies
 * one.
 *
 * Pure: no React, no router, no API client, no Django or AWS.
 */

import type { GraphAgeBand } from './worldGraph';

/** What a quest objective points the child at, in world terms (version 1). */
export type ObjectiveSubject =
  /** An NPC by its `NpcDefinition.id` (TALK_TO, HELP_NPC, and the hand-over in DELIVER). */
  | { kind: 'npc'; npcId: string }
  /** An item by its catalog `itemId` (FIND, CRAFT, and each item of COLLECT). */
  | { kind: 'item'; itemId: string }
  /** An adventure by its template slug (SOLVE). */
  | { kind: 'adventure'; adventureSlug: string }
  /** A world change by its `changeKey` (BUILD): where it is built. */
  | { kind: 'world-change'; changeKey: string }
  /** A Place by its Django slug (EXPLORE's `locationSlug`). */
  | { kind: 'place'; placeSlug: string }
  /** An authored secret by its discovery key (DISCOVER). */
  | { kind: 'discovery'; discoveryKey: string };

export type ObjectiveSubjectKind = ObjectiveSubject['kind'];

/**
 * The stable string form of a subject: `<kind>:<id>`, the id exactly as authored (`npc:pip`,
 * `item:brass-key`, `adventure:sort-the-shells`, `world-change:BRIDGE_REPAIRED`,
 * `place:pirate-builder-bay`, `discovery:hidden-cove-door`). It is what the server sends and what
 * a placement index is keyed by.
 */
export type ObjectiveSubjectId = `${ObjectiveSubjectKind}:${string}`;

/**
 * The subject kind each quest primitive names (`QuestObjectiveKind` in the app, the same strings
 * in `lai/apps/quests`). `null`: the primitive has no place to guide to. An objective of an
 * unknown kind has no subject either, so guidance says nothing rather than guess.
 *
 * DELIVER names an item and an NPC; its subject is the NPC (where the child hands it over), and
 * the item is the child's own. COLLECT names several items; the join gives one subject per item
 * the child does not own yet.
 */
export const OBJECTIVE_SUBJECT_KIND = {
  TALK_TO: 'npc',
  HELP_NPC: 'npc',
  DELIVER: 'npc',
  FIND: 'item',
  CRAFT: 'item',
  COLLECT: 'item',
  SOLVE: 'adventure',
  BUILD: 'world-change',
  EXPLORE: 'place',
  DISCOVER: 'discovery',
  LEARN: null,
} as const satisfies Record<string, ObjectiveSubjectKind | null>;

export type QuestPrimitive = keyof typeof OBJECTIVE_SUBJECT_KIND;

/** Where a subject is: a world-graph destination and, when it stands in that scene, its entity. */
export interface ObjectiveLocation {
  /** A `DestinationNode.id` in the world graph. */
  destinationId: string;
  /**
   * The scene entity id `guide.setTarget` takes (a focus target or scenery id from the manifest
   * or the Django scene, for example `NpcPlacementSpec.entityId`). Null when the subject is the
   * destination itself (EXPLORE, or an adventure entered from the Place page).
   */
  entityId: string | null;
}

/**
 * One row of the join: a subject placed in a destination. Rows come from content the scenes
 * already author (NPC placements, pickups, puzzles, build sites, the graph's adventure entries),
 * never from a second hand-kept table and never from the AI Engine.
 */
export interface ObjectivePlacement extends ObjectiveLocation {
  subject: ObjectiveSubjectId;
  /** The age bands whose variant of the scene holds it. Absent: every band. */
  bands?: readonly GraphAgeBand[];
}

/** Every placement of every subject. A subject may stand in more than one destination. */
export type ObjectivePlacementIndex = ReadonlyMap<
  ObjectiveSubjectId,
  readonly ObjectivePlacement[]
>;
