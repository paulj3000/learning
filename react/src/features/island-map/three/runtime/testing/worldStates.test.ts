import { describe, expect, it } from 'vitest';
import type { ThreeLocationManifest } from '../locationManifest';
import { CLOCKWORK_HARBOR_MANIFEST } from '../manifests/clockworkHarbor';
import { DRAGONS_SANCTUARY_MANIFEST } from '../manifests/dragonsSanctuary';
import { STORYKEEPER_CASTLE_MANIFEST } from '../manifests/storykeeperCastle';
import { everyWorldChangeKey } from './worldStates';

describe('everyWorldChangeKey', () => {
  it('finds keys under any *ChangeKey field and *ChangeKeys arrays, however deep', () => {
    const manifest = {
      regionId: 'probe',
      scenery: [{ requirements: { worldChangeKeys: ['A', 'B'] } }],
      collectibles: [{ worldChange: { changeKey: 'C' } }],
      trial: { completedChangeKey: 'D', nested: [{ forgeChangeKey: 'E' }] },
      story: { storyToldChangeKey: 'F' },
      unrelated: { key: 'NOT_A_CHANGE' },
    } as unknown as ThreeLocationManifest;
    expect(everyWorldChangeKey(manifest).worldChangeKeys).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
  });

  it.each([
    ['clockwork-harbor', 'completedChangeKey', CLOCKWORK_HARBOR_MANIFEST],
    ['dragons-sanctuary', 'forgeChangeKey', DRAGONS_SANCTUARY_MANIFEST],
    ['storykeeper-castle', 'storyToldChangeKey', STORYKEEPER_CASTLE_MANIFEST],
  ] as const)(
    'includes %s’s %s, which a changeKey-only scrape missed (LAI-14)',
    (_regionId, field, manifest) => {
      const values = [
        ...JSON.stringify(manifest).matchAll(new RegExp(`"${field}":"([^"]+)"`, 'g')),
      ];
      expect(values.length, field).toBeGreaterThan(0);
      const walked = everyWorldChangeKey(manifest).worldChangeKeys;
      for (const [, value] of values) expect(walked).toContain(value);
    },
  );
});
