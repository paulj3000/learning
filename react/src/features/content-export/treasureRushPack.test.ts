import { describe, expect, it } from 'vitest';
import { buildContentPackage } from './build';
import { checkIntegrity } from './integrity';
import { TREASURE_RUSH_PACK_ADDITIONS, TREASURE_RUSH_QUESTS } from './treasureRushContent';

describe("Treasure Cove's quests are in the home Island pack (M-TC-2, LAI-NAV-01)", () => {
  it('lists every Treasure Rush quest in exactly one Island, the home Island', async () => {
    const pkg = await buildContentPackage();
    for (const quest of TREASURE_RUSH_QUESTS) {
      const owners = pkg.islands.filter((island) => island.pack.questIds.includes(quest.id));
      expect(
        owners.map((island) => island.slug),
        quest.id,
      ).toEqual([TREASURE_RUSH_PACK_ADDITIONS.worldSlug]);
    }
    expect(TREASURE_RUSH_PACK_ADDITIONS.questIds).toEqual([
      'treasure-rush-cove',
      'pips-missing-treasure',
      'pirates-leap',
    ]);
  });

  it('leaves no exported quest outside a pack', async () => {
    const pkg = await buildContentPackage();
    const claimed = new Set(pkg.islands.flatMap((island) => island.pack.questIds));
    expect(pkg.quests.map((quest) => quest.id).filter((id) => !claimed.has(id))).toEqual([]);
  });

  it('passes the export integrity check', async () => {
    expect(checkIntegrity(await buildContentPackage()).errors).toEqual([]);
  });
});
