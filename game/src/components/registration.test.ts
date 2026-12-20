import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { atmosphereCapabilities } from '../environment/atmosphere';
import { environmentVolumesCapability } from '../environment/environmentVolumes';
import {
  createCapabilityRegistry,
  type CapabilityDefinition,
  type CapabilityRequest,
} from '../core/capabilities';
import { abilitiesCapability } from './abilities';
import { breakablesCapability } from './breakables';
import { carryCapability } from './carry';
import { checkpointsCapability } from './checkpoints';
import { chestsCapability } from './chests';
import type { GameplayRuntime } from './common';
import { collectiblesCapability } from './collectibles';
import { doorsCapability } from './doors';
import { hazardsCapability } from './hazards';
import { jumpChallengesCapability } from './jumpChallenges';
import { mechanismsCapability } from './mechanisms';
import { platformsCapability } from './platforms';
import { portalsCapability } from './portals';
import { puzzlesCapability } from './puzzles';
import { GAMEPLAY_CAPABILITIES, GAMEPLAY_CAPABILITY_IDS } from './registerGameplayComponents';
import { interactableRegistryCapability } from '../interaction/interactableRegistry';
import { rollersCapability } from './rollers';
import { spawnCapability } from './spawn';
import { targetCommitsCapability } from './targetCommits';
import { triggersCapability } from './triggers';
import { zonesCapability } from './zoneEvents';

/**
 * The shared registration spots stay one entry per line, sorted and unique, so two components
 * added in parallel never edit the same line. Adding a component means one new sorted line in
 * each list (see docs/engineering/game-engine/README.md, "How to add a component").
 */

function source(name: string): string {
  return readFileSync(fileURLToPath(new URL(name, import.meta.url)), 'utf8');
}

/** The lines of the first `{ ... }` or `[ ... ]` block after `marker`, trimmed, comments dropped. */
function blockLines(text: string, marker: string, close: string): string[] {
  const start = text.indexOf(marker);
  expect(start, `${marker} not found`).toBeGreaterThanOrEqual(0);
  const end = text.indexOf(close, start);
  return text
    .slice(start + marker.length, end)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('//') && !line.startsWith('/*'));
}

function expectSortedUnique(entries: readonly string[]): void {
  expect(new Set(entries).size, `duplicates in ${entries.join(', ')}`).toBe(entries.length);
  expect([...entries]).toEqual([...entries].sort());
}

describe('hot-file registration spots', () => {
  it('GAMEPLAY_CAPABILITIES is one sorted, unique entry per line', () => {
    const lines = blockLines(
      source('./registerGameplayComponents.ts'),
      'GAMEPLAY_CAPABILITIES: readonly GameplayCapabilityDefinition<never>[] = [',
      '] as unknown',
    );
    expect(lines.length).toBeGreaterThan(5);
    expect(lines.every((line) => /^(\.\.\.)?[A-Za-z]+,$/.test(line))).toBe(true);
    expectSortedUnique(lines.map((line) => line.replace(/^\.\.\./, '').replace(/,$/, '')));
  });

  it('GameplayLayout fields are one sorted, unique entry per line', () => {
    const lines = blockLines(source('./layout.ts'), 'export interface GameplayLayout {', '\n}');
    expect(lines.every((line) => /^[a-zA-Z]+\?: [A-Za-z]+;$/.test(line))).toBe(true);
    expectSortedUnique(lines.map((line) => line.split('?')[0]!));
  });

  it('components/index.ts exports are one sorted, unique module per line', () => {
    const lines = source('./index.ts')
      .split('\n')
      .filter((line) => line.startsWith('export * from'));
    expect(lines.length).toBeGreaterThan(5);
    expectSortedUnique(lines.map((line) => /from '\.\/(\w+)'/.exec(line)![1]!));
  });

  it('every capability id is unique', () => {
    expect(new Set(GAMEPLAY_CAPABILITY_IDS).size).toBe(GAMEPLAY_CAPABILITIES.length);
  });
});

describe('capability install order does not depend on the array order', () => {
  /** The array as it was written before the list was sorted, kept here as the reference. */
  const LEGACY_ORDER = [
    checkpointsCapability,
    collectiblesCapability,
    chestsCapability,
    doorsCapability,
    portalsCapability,
    triggersCapability,
    platformsCapability,
    hazardsCapability,
    puzzlesCapability,
    jumpChallengesCapability,
    breakablesCapability,
    rollersCapability,
    targetCommitsCapability,
    abilitiesCapability,
    environmentVolumesCapability,
    ...atmosphereCapabilities,
    spawnCapability,
    zonesCapability,
    carryCapability,
    mechanismsCapability,
    interactableRegistryCapability,
  ] as unknown as readonly CapabilityDefinition<never, GameplayRuntime>[];

  function registryOf(definitions: readonly CapabilityDefinition<never, GameplayRuntime>[]) {
    const registry = createCapabilityRegistry<GameplayRuntime>();
    for (const definition of definitions) {
      registry.register(definition as unknown as CapabilityDefinition<unknown, GameplayRuntime>);
    }
    return registry;
  }

  const legacy = registryOf(LEGACY_ORDER);
  const sorted = registryOf(GAMEPLAY_CAPABILITIES);
  const legacyIds = LEGACY_ORDER.map((c) => c.id);

  const orderOf = (registry: typeof legacy, requests: readonly CapabilityRequest[]) => {
    const resolution = registry.resolve(requests);
    return { ok: resolution.ok, order: resolution.order.map((r) => r.definition.id) };
  };

  it('the sorted array holds exactly the legacy set of capabilities', () => {
    expect([...GAMEPLAY_CAPABILITY_IDS].sort()).toEqual([...legacyIds].sort());
  });

  it('resolves every request list to the same install order as the legacy array', () => {
    const requestLists: CapabilityRequest[][] = [
      // Every capability, in the legacy order, in the sorted order and reversed.
      legacyIds.map((id) => ({ id })),
      GAMEPLAY_CAPABILITY_IDS.map((id) => ({ id })),
      [...legacyIds].reverse().map((id) => ({ id })),
      // Each capability alone (its `requires` are pulled in).
      ...legacyIds.map((id) => [{ id }]),
      // Representative manifest-shaped lists: a platformer area and a roller/ability area.
      ['gameplay.hazards', 'gameplay.platforms', 'gameplay.checkpoints'].map((id) => ({ id })),
      ['gameplay.abilities', 'gameplay.rollers', 'gameplay.breakables', 'gameplay.hazards'].map(
        (id) => ({ id }),
      ),
    ];
    for (const requests of requestLists) {
      const expected = orderOf(legacy, requests);
      expect(expected.ok, requests.map((r) => r.id).join()).toBe(true);
      expect(orderOf(sorted, requests)).toEqual(expected);
    }
  });
});
