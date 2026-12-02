import { describe, expect, it } from 'vitest';
import { buildContentPackage } from './build';
import { checkIntegrity } from './integrity';
import {
  NP2_WORKSHOP_CHANGE_KEYS,
  NP2_WORKSHOP_CHEST_RULE_ID,
  NP2_WORKSHOP_ITEMS,
  NP2_WORKSHOP_LOCATIONS,
  NP2_WORKSHOP_NPCS,
  NP2_WORKSHOP_NPC_IDS,
  NP2_WORKSHOP_PLACE_SLUG,
  NP2_WORKSHOP_PUZZLE_IDS,
  NP2_WORKSHOP_REWARD_RULES,
  NP2_WORKSHOP_TOKEN_RULE_ID,
} from './np2ToyWorkshopContent';
import { NORTH_POLE_PLACE_SLUG } from './northPoleContent';

describe('The Great Toy Workshop content (North Pole 2.0 slice, NP2-02)', () => {
  it('passes the export integrity check', async () => {
    const report = checkIntegrity(await buildContentPackage());
    expect(report.errors).toEqual([]);
  });

  it('lists the Place on the North Pole realm beside the shipped village, which is unchanged', async () => {
    const pkg = await buildContentPackage();
    expect(NP2_WORKSHOP_LOCATIONS[0]).toMatchObject({
      slug: 'np2-toy-workshop',
      worldSlug: 'north-pole',
      title: 'The Great Toy Workshop',
    });
    const realm = pkg.islands.find((i) => i.slug === 'north-pole');
    expect(realm?.pack.locationSlugs).toEqual([NORTH_POLE_PLACE_SLUG, NP2_WORKSHOP_PLACE_SLUG]);
    expect(pkg.locations.filter((l) => l.slug === NP2_WORKSHOP_PLACE_SLUG)).toHaveLength(1);
    expect(pkg.locations.filter((l) => l.slug === NORTH_POLE_PLACE_SLUG)).toHaveLength(1);
  });

  it('adds three characters and three items to the realm, and changes no shipped one', async () => {
    const pkg = await buildContentPackage();
    const realm = pkg.islands.find((i) => i.slug === 'north-pole')!;
    for (const id of Object.values(NP2_WORKSHOP_NPC_IDS)) {
      expect(realm.pack.npcIds).toContain(id);
      expect(pkg.npcs.filter((n) => n.id === id)).toHaveLength(1);
    }
    expect(NP2_WORKSHOP_NPCS.map((n) => n.displayName)).toEqual(['Juno', 'Kip', 'Captain Vega']);
    expect(NP2_WORKSHOP_ITEMS.map((i) => i.id)).toEqual([
      'np2-tinkers-toolbelt',
      'np2-aurora-shard-1',
      'np2-toy-token',
    ]);
    for (const item of NP2_WORKSHOP_ITEMS) expect(realm.pack.itemIds).toContain(item.id);
    expect(realm.pack.questIds).toHaveLength(9); // the shipped quests, untouched
  });

  it('gives every character a greeting for each band, a thanks line and a hint', () => {
    for (const npc of NP2_WORKSHOP_NPCS) {
      const greetings = npc.dialogue.filter((n) => n.id.includes('-greeting-'));
      expect(greetings.flatMap((n) => n.ageBands ?? []).sort()).toEqual([
        'EXPLORER',
        'PATHFINDER',
        'SPROUT',
      ]);
      expect(npc.dialogue.some((n) => n.id === `${npc.id}-thanks`)).toBe(true);
      expect(npc.dialogue.some((n) => n.id === `${npc.id}-hint`)).toBe(true);
      expect(npc.homeLocationSlug).toBe(NP2_WORKSHOP_PLACE_SLUG);
    }
  });

  it('gives Juno an intro and a completion line, by band, for all four puzzles', () => {
    const juno = NP2_WORKSHOP_NPCS.find((n) => n.id === NP2_WORKSHOP_NPC_IDS.juno)!;
    for (const puzzleId of NP2_WORKSHOP_PUZZLE_IDS) {
      const lines = juno.dialogue.filter((n) => n.puzzleLine?.puzzleId === puzzleId);
      const intros = lines.filter((n) => n.puzzleLine?.part === 'intro');
      expect(intros.flatMap((n) => n.ageBands ?? []).sort()).toEqual([
        'EXPLORER',
        'PATHFINDER',
        'SPROUT',
      ]);
      expect(lines.filter((n) => n.puzzleLine?.part === 'completeMessage').length).toBe(2);
    }
  });

  it('grants Tinker’s Toolbelt and Aurora Shard 1 on the running key, and the token on its own', async () => {
    const pkg = await buildContentPackage();
    expect(NP2_WORKSHOP_REWARD_RULES).toEqual([
      expect.objectContaining({
        id: NP2_WORKSHOP_CHEST_RULE_ID,
        trigger: { type: 'WORLD_CHANGE', changeKey: 'NP2_WORKSHOP_RUNNING' },
        itemIds: ['np2-tinkers-toolbelt', 'np2-aurora-shard-1'],
      }),
      expect.objectContaining({
        id: NP2_WORKSHOP_TOKEN_RULE_ID,
        trigger: { type: 'WORLD_CHANGE', changeKey: 'NP2_WORKSHOP_TOKEN_FOUND' },
        itemIds: ['np2-toy-token'],
      }),
    ]);
    for (const rule of NP2_WORKSHOP_REWARD_RULES) {
      expect(pkg.rewardRules.filter((r) => r.id === rule.id)).toHaveLength(1);
    }
  });

  it('uses NP2_ change keys distinct from every other reward rule and from the shipped realm', async () => {
    const pkg = await buildContentPackage();
    const others = pkg.rewardRules
      .filter((r) => !NP2_WORKSHOP_REWARD_RULES.some((own) => own.id === r.id))
      .map((r) => (r.trigger as { changeKey?: string }).changeKey);
    for (const key of Object.values(NP2_WORKSHOP_CHANGE_KEYS)) {
      expect(key.startsWith('NP2_')).toBe(true);
      expect(others).not.toContain(key);
    }
  });

  it('has child-facing copy with no em dash', () => {
    const texts = [
      ...NP2_WORKSHOP_LOCATIONS.flatMap((l) => [l.title, l.tagline, l.description, l.decoration]),
      ...NP2_WORKSHOP_REWARD_RULES.map((r) => r.message),
      ...NP2_WORKSHOP_ITEMS.flatMap((i) => [i.displayName, i.description]),
      ...NP2_WORKSHOP_NPCS.flatMap((n) => [
        n.role,
        ...n.dialogue.flatMap((d) => [d.text, ...d.choices.map((c) => c.label)]),
      ]),
    ];
    for (const text of texts) expect(text).not.toContain('—');
  });
});
