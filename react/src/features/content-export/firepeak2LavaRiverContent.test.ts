import { describe, expect, it } from 'vitest';
import { buildContentPackage } from './build';
import {
  RIVER_CHANGE_KEYS,
  RIVER_CHEST_RULE_ID,
  RIVER_GEODE_RULE_ID,
  RIVER_ITEMS,
  RIVER_LOCATIONS,
  RIVER_NPCS,
  RIVER_NPC_IDS,
  RIVER_PLACE_SLUG,
  RIVER_PUZZLE_IDS,
  RIVER_REWARD_RULES,
} from './firepeak2LavaRiverContent';
import { checkIntegrity } from './integrity';

const BANDS = ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const;
const LINES = RIVER_NPCS.flatMap((npc) =>
  npc.dialogue.filter((n) => n.puzzleLine).map((n) => ({ npc: npc.id, node: n })),
);

describe('Lava River Crossing content (Firepeak 2.0 slice FP2-02, #180)', () => {
  it('passes the export integrity check', async () => {
    const report = checkIntegrity(await buildContentPackage());
    expect(report.errors).toEqual([]);
  });

  it('lists the Place on the home Island beside the shipped Firepeak Places, which are unchanged', async () => {
    const pkg = await buildContentPackage();
    expect(RIVER_LOCATIONS[0]).toMatchObject({
      slug: 'fp2-lava-river',
      title: 'Lava River Crossing',
    });
    const home = pkg.islands.find((i) => i.slug === 'learning-adventure-island');
    expect(home?.pack.locationSlugs).toContain(RIVER_PLACE_SLUG);
    expect(home?.pack.locationSlugs).toContain('firepeak-volcano');
    expect(home?.pack.locationSlugs).toContain('firepeak-heart');
    expect(pkg.locations.filter((l) => l.slug === RIVER_PLACE_SLUG)).toHaveLength(1);
    for (const npc of RIVER_NPCS) expect(home?.pack.npcIds).toContain(npc.id);
    for (const item of RIVER_ITEMS) expect(home?.pack.itemIds).toContain(item.id);
  });

  it('adds Tam Okafor and Dr. Mira Sol without touching the shipped cast', async () => {
    const pkg = await buildContentPackage();
    expect(RIVER_NPCS.map((n) => n.id)).toEqual(['tam-okafor', 'dr-mira-sol']);
    const ids = pkg.npcs.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    const interactions = pkg.npcs.map((n) => n.interactionId);
    expect(new Set(interactions).size).toBe(interactions.length);
    // Professor Basalt is shipped: placed in the new Area, never defined or edited here.
    expect(RIVER_NPCS.some((n) => n.id === RIVER_NPC_IDS.basalt)).toBe(false);
    expect(pkg.npcs.filter((n) => n.id === 'professor-basalt')).toHaveLength(1);
    for (const npc of RIVER_NPCS) {
      expect(npc.homeLocationSlug).toBe(RIVER_PLACE_SLUG);
      const dialogueIds = npc.dialogue.map((n) => n.id);
      expect(new Set(dialogueIds).size).toBe(dialogueIds.length);
      for (const n of npc.dialogue)
        for (const c of n.choices) if (c.nextNodeId) expect(dialogueIds).toContain(c.nextNodeId);
      expect(
        npc.dialogue.some(
          (n) => !n.followUpOnly && !n.puzzleLine && n.conditions.every((c) => c.type === 'ALWAYS'),
        ),
      ).toBe(true);
      const reacting = npc.dialogue.filter((n) =>
        n.conditions.some((c) => c.type === 'WORLD_CHANGE'),
      );
      expect(reacting.length, npc.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('has an intro and a completion line for every band for every puzzle, from one speaker', () => {
    for (const puzzleId of RIVER_PUZZLE_IDS) {
      for (const band of BANDS) {
        for (const part of ['intro', 'completeMessage'] as const) {
          const heard = LINES.filter(
            ({ node }) =>
              node.puzzleLine?.puzzleId === puzzleId &&
              node.puzzleLine.part === part &&
              (node.ageBands ?? BANDS).includes(band),
          );
          expect(heard.length, `${puzzleId} ${part} ${band}`).toBe(1);
        }
      }
      const speakers = new Set(
        LINES.filter(({ node }) => node.puzzleLine?.puzzleId === puzzleId).map((l) => l.npc),
      );
      expect(speakers.size, puzzleId).toBe(1);
    }
  });

  it('gives the rock samples a real-science note for each band', () => {
    for (const band of BANDS) {
      expect(
        LINES.some(
          ({ node }) =>
            node.puzzleLine?.puzzleId === 'fp2-river-samples' &&
            node.puzzleLine.part === 'scienceNote' &&
            (node.ageBands ?? BANDS).includes(band),
        ),
        band,
      ).toBe(true);
    }
  });

  it('keeps puzzle lines follow-up only, with no choices or conditions', () => {
    for (const { node } of LINES) {
      expect(node.followUpOnly).toBe(true);
      expect(node.choices).toEqual([]);
      expect(node.conditions).toEqual([]);
    }
  });

  it('grants Pumice Boots, the Fire Crystal and a badge once the route is safe, and a geode', async () => {
    const pkg = await buildContentPackage();
    expect(RIVER_REWARD_RULES).toEqual([
      expect.objectContaining({
        id: RIVER_CHEST_RULE_ID,
        trigger: { type: 'WORLD_CHANGE', changeKey: RIVER_CHANGE_KEYS.routeSafe },
        itemIds: ['fp2-pumice-boots', 'fp2-fire-crystal', 'fp2-badge-river-explorer'],
      }),
      expect.objectContaining({ id: RIVER_GEODE_RULE_ID }),
    ]);
    const itemIds = new Set(pkg.items.map((i) => i.id));
    for (const rule of RIVER_REWARD_RULES)
      for (const id of rule.itemIds) expect(itemIds.has(id)).toBe(true);
    // Pumice Boots are a keepsake only until the ER-04 bridge override (#167) is on main.
    expect(RIVER_ITEMS.find((i) => i.id === 'fp2-pumice-boots')?.category).toBe('KEEPSAKE');
  });

  it('uses FP2_ change keys distinct from every other reward rule', async () => {
    const pkg = await buildContentPackage();
    const others = pkg.rewardRules
      .filter((r) => !RIVER_REWARD_RULES.some((own) => own.id === r.id))
      .map((r) => (r.trigger as { changeKey?: string }).changeKey);
    for (const key of Object.values(RIVER_CHANGE_KEYS)) {
      expect(key.startsWith('FP2_')).toBe(true);
      expect(others).not.toContain(key);
    }
  });

  it('has child-facing copy with no em dash', () => {
    const texts = [
      ...RIVER_LOCATIONS.flatMap((l) => [l.title, l.tagline, l.description, l.decoration]),
      ...RIVER_REWARD_RULES.map((r) => r.message),
      ...RIVER_ITEMS.flatMap((i) => [i.displayName, i.description]),
      ...RIVER_NPCS.flatMap((n) => n.dialogue.map((d) => d.text)),
    ];
    for (const text of texts) expect(text).not.toContain('—');
  });
});
