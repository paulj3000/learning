import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  OBJECTIVE_SUBJECT_KIND,
  type ObjectiveSubjectId,
  type QuestPrimitive,
} from '@lai/game-engine/navigation';
import type { QuestObjective, QuestObjectiveKind } from './types';

/**
 * NAV-ENGINE-02d: the engine's objective-id table (`objectiveIds.ts`) names a subject kind for
 * exactly the quest primitives the app authors. The engine cannot import app types, so this test
 * is where the two lists are held together: a new primitive fails here until its subject is
 * decided (docs/engineering/navigation/world-graph.md, "Objective ids (02d)").
 */
describe('objective subject kinds (NAV-ENGINE-02d)', () => {
  it('covers every quest primitive, and no other', () => {
    expectTypeOf<QuestPrimitive>().toEqualTypeOf<QuestObjectiveKind>();
    const authored: Record<QuestObjectiveKind, true> = {
      TALK_TO: true,
      FIND: true,
      COLLECT: true,
      DELIVER: true,
      EXPLORE: true,
      SOLVE: true,
      BUILD: true,
      CRAFT: true,
      HELP_NPC: true,
      DISCOVER: true,
      LEARN: true,
    };
    expect(Object.keys(OBJECTIVE_SUBJECT_KIND).sort()).toEqual(Object.keys(authored).sort());
  });

  it('names the subject by the field each objective already authors', () => {
    // One field per subject kind, so the server can build `<kind>:<id>` without a lookup.
    const field: Record<Exclude<(typeof OBJECTIVE_SUBJECT_KIND)[QuestPrimitive], null>, string> = {
      npc: 'npcId',
      item: 'itemId',
      adventure: 'adventureSlug',
      'world-change': 'changeKey',
      place: 'locationSlug',
      discovery: 'discoveryKey',
    };
    const example: QuestObjective[] = [
      { id: 'a', label: 'a', kind: 'TALK_TO', npcId: 'pip', memoryFlag: 'met' },
      { id: 'b', label: 'b', kind: 'DELIVER', itemId: 'shell', npcId: 'pip', memoryFlag: 'got' },
      { id: 'c', label: 'c', kind: 'FIND', itemId: 'shell' },
      { id: 'd', label: 'd', kind: 'SOLVE', adventureSlug: 'sort-the-shells' },
      { id: 'e', label: 'e', kind: 'BUILD', changeKey: 'BRIDGE_REPAIRED' },
      { id: 'f', label: 'f', kind: 'EXPLORE', locationSlug: 'pirate-builder-bay' },
      { id: 'g', label: 'g', kind: 'DISCOVER', discoveryKey: 'hidden-door' },
    ];
    for (const objective of example) {
      const kind = OBJECTIVE_SUBJECT_KIND[objective.kind];
      expect(kind).not.toBeNull();
      expect(objective).toHaveProperty(field[kind!]);
    }
    expect(OBJECTIVE_SUBJECT_KIND.LEARN).toBeNull();
  });

  it('spells a subject id as <kind>:<id>', () => {
    expectTypeOf<'npc:pip'>().toMatchTypeOf<ObjectiveSubjectId>();
    expectTypeOf<'world-change:BRIDGE_REPAIRED'>().toMatchTypeOf<ObjectiveSubjectId>();
    expectTypeOf<'skill:counting'>().not.toMatchTypeOf<ObjectiveSubjectId>();
  });
});
