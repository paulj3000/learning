import { describe, expect, it } from 'vitest';
import { buildContentPackage } from './build';
import { checkIntegrity } from './integrity';
import {
  LEGACY_TREASURE_RUSH_QUEST_ID,
  TREASURE_RUSH_PACK_ADDITIONS,
  TREASURE_RUSH_QUESTS,
} from './treasureRushContent';

describe("Treasure Cove's quests are in the home Island pack (M-TC-2, LAI-NAV-01)", () => {
  it('lists every playable Treasure Rush quest in exactly one Island, the home Island', async () => {
    const pkg = await buildContentPackage();
    for (const quest of TREASURE_RUSH_QUESTS) {
      if (quest.id === LEGACY_TREASURE_RUSH_QUEST_ID) continue;
      const owners = pkg.islands.filter((island) => island.pack.questIds.includes(quest.id));
      expect(
        owners.map((island) => island.slug),
        quest.id,
      ).toEqual([TREASURE_RUSH_PACK_ADDITIONS.worldSlug]);
    }
    expect(TREASURE_RUSH_PACK_ADDITIONS.questIds).toEqual([
      'pips-missing-treasure',
      'pirates-leap',
    ]);
  });

  it('owner D8: the legacy quest, offered nowhere, is in no pack, so the home milestone stays reachable', async () => {
    const pkg = await buildContentPackage();
    const claimed = new Set(pkg.islands.flatMap((island) => island.pack.questIds));
    expect(pkg.quests.map((quest) => quest.id).filter((id) => !claimed.has(id))).toEqual([
      LEGACY_TREASURE_RUSH_QUEST_ID,
    ]);
  });

  it('passes the export integrity check', async () => {
    expect(checkIntegrity(await buildContentPackage()).errors).toEqual([]);
  });
});
