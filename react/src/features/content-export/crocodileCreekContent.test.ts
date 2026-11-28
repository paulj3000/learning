import { describe, expect, it } from 'vitest';
import { buildContentPackage } from './build';
import {
  CREEK_CHANGE_KEYS,
  CREEK_LOCATIONS,
  CREEK_PLACE_SLUG,
  CREEK_REWARD_RULE_ID,
  CREEK_REWARD_RULES,
} from './crocodileCreekContent';
import { checkIntegrity } from './integrity';

describe('Crocodile Creek content (Treasure Rush 2.0 slice, #136)', () => {
  it('passes the export integrity check', async () => {
    const report = checkIntegrity(await buildContentPackage());
    expect(report.errors).toEqual([]);
  });

  it('lists the Place on the home Island beside Treasure Cove, which is unchanged', async () => {
    const pkg = await buildContentPackage();
    expect(CREEK_LOCATIONS[0]).toMatchObject({ slug: 'crocodile-creek', title: 'Crocodile Creek' });
    const home = pkg.islands.find((i) => i.slug === 'learning-adventure-island');
    expect(home?.pack.locationSlugs).toContain(CREEK_PLACE_SLUG);
    expect(home?.pack.locationSlugs).toContain('pirate-builder-bay');
    expect(pkg.locations.filter((l) => l.slug === CREEK_PLACE_SLUG)).toHaveLength(1);
  });

  it('grants the existing Palm Grove Pearl and adds no new keepsake (owner O-8)', async () => {
    const pkg = await buildContentPackage();
    expect(CREEK_REWARD_RULES).toEqual([
      expect.objectContaining({
        id: CREEK_REWARD_RULE_ID,
        trigger: { type: 'WORLD_CHANGE', changeKey: CREEK_CHANGE_KEYS.treasureFound },
        itemIds: ['palm-grove-pearl'],
      }),
    ]);
    expect(pkg.items.filter((i) => i.id === 'palm-grove-pearl')).toHaveLength(1);
    // The cove's own grove rule still grants the Pearl, untouched.
    const grove = pkg.rewardRules.find((r) => r.id === 'reward-treasure-cove-grove-chest');
    expect(grove?.itemIds).toEqual(['palm-grove-pearl']);
  });

  it('uses change keys distinct from every other reward rule', async () => {
    const pkg = await buildContentPackage();
    const others = pkg.rewardRules
      .filter((r) => r.id !== CREEK_REWARD_RULE_ID)
      .map((r) => (r.trigger as { changeKey?: string }).changeKey);
    for (const key of Object.values(CREEK_CHANGE_KEYS)) expect(others).not.toContain(key);
  });

  it('has child-facing copy with no em dash', () => {
    const texts = [
      ...CREEK_LOCATIONS.flatMap((l) => [l.title, l.tagline, l.description, l.decoration]),
      ...CREEK_REWARD_RULES.map((r) => r.message),
    ];
    for (const text of texts) expect(text).not.toContain('—');
  });
});
