import type { IslandLocation } from '../island/locations';
import type { DialogueNode, NpcDefinition } from '../npc/types';
import type { ItemDefinition, RewardTable } from '../rewards/types';
import { HOME_WORLD_SLUG } from '../worlds/slugs';

/**
 * Firepeak 2.0 slice FP2-02, Lava River Crossing (GitHub #180; design
 * docs/FIREPEAK_2_VERTICAL_SLICE.md). Export-only, exactly like `crocodileCreekContent.ts` and
 * `firepeakHeartContent.ts`: it reaches Django through `manage.py load_content`, after which Django
 * is authoritative (ADR-047).
 *
 * A new Place and 3D Area beside the shipped Firepeak Places (ADR-073 precedent). Nothing shipped
 * is edited: Professor Basalt is placed in the new Area with his shipped dialogue, so the puzzle
 * lines below are spoken by the two new characters, Tam Okafor and Dr. Mira Sol (names approved by
 * the owner on 2026-12-01; looks are chosen at asset time, so they are stand-in figures now).
 *
 * The layout and the four puzzles are seed-authored in Django (`lai/apps/regions/fp2_lava_river_*.py`)
 * with the same ids and change keys as here. The Area lists Pathfinders and Explorers only. Sprout
 * lines are authored too, for when the owner decides FP2-O4 (Sprouts in Firepeak 2.0).
 *
 * Every `FP2_*` change key is recorded by Django when it grades the play (a puzzle, the chest or a
 * pickup). The client never posts one. Copy is read aloud, has no em dash and never pressures,
 * shames or times a child; real rock science is kept apart from island magic.
 */

export const RIVER_PLACE_SLUG = 'fp2-lava-river';

export const RIVER_NPC_IDS = {
  tam: 'tam-okafor',
  miraSol: 'dr-mira-sol',
  /** Shipped (the Heart). Placed here by the seed; not defined or changed in this module. */
  basalt: 'professor-basalt',
} as const;

/** World changes recorded at `fp2-lava-river` (kept equal to `fp2_lava_river_layout.K`). */
export const RIVER_CHANGE_KEYS = {
  /** L1 solved: the crane lowers the slab and the road is whole. */
  slabPlaced: 'FP2_RIVER_SLAB_PLACED',
  /** L2 solved: steam flows and the stone platform rises. */
  steamRouted: 'FP2_RIVER_STEAM_ROUTED',
  /** L3 solved: the footbridge to the island extends. */
  footbridgeOpen: 'FP2_RIVER_FOOTBRIDGE_OPEN',
  /** L4 solved and the chest open: the cooled bridge forms. Written by the server only. */
  routeSafe: 'FP2_RIVER_ROUTE_SAFE',
} as const;

export const RIVER_PUZZLE_IDS = [
  'fp2-river-slab',
  'fp2-river-valves',
  'fp2-river-samples',
  'fp2-river-stones',
] as const;

export const RIVER_CHEST_RULE_ID = 'fp2-rule-river-chest';
export const RIVER_GEODE_RULE_ID = 'fp2-rule-river-geode';
export const RIVER_GEODE_CHANGE_KEY = 'FP2_RIVER_GEODE';

const K = RIVER_CHANGE_KEYS;
const BANDS = ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const;
type Band = (typeof BANDS)[number];

export const RIVER_LOCATIONS: readonly IslandLocation[] = [
  {
    slug: RIVER_PLACE_SLUG,
    worldSlug: HOME_WORLD_SLUG,
    title: 'Lava River Crossing',
    tagline: 'Cross the glowing river and tune the resonator to cool it.',
    description:
      'The river resonator on Resonator Island is out of tune, and the old stone route is gone. Cross the Lava River with Tam, Dr. Sol and Professor Basalt. Measure slabs, turn steam valves, name the rocks and cool the stones in order. A safe bridge forms behind you.',
    skills: ['Measuring', 'Cause and effect', 'Rock science', 'Number order'],
    subjectAreas: ['SCIENCE', 'MATH'],
    decoration:
      'The glow-flow bubbles gently below the south bank. Tam waits by the old stone road.',
  },
];

/* ------------------------------------------------------------------ puzzle lines */

type LineSet = readonly [
  part: 'intro' | 'completeMessage' | 'scienceNote',
  band: Band | 'ALL',
  text: string,
];

function lineNodes(prefix: string, puzzleId: string, lines: readonly LineSet[]): DialogueNode[] {
  const short = puzzleId.replace(/^fp2-river-/, '');
  return lines.map(([part, band, text]) => ({
    id: `${prefix}-${short}-${part}-${band.toLowerCase()}`,
    conditions: [],
    followUpOnly: true,
    text,
    choices: [],
    puzzleLine: { puzzleId, part },
    ...(band === 'ALL' ? {} : { ageBands: [band] }),
  }));
}

const TAM_LINES: DialogueNode[] = [
  ...lineNodes('tam', 'fp2-river-slab', [
    ['intro', 'SPROUT', 'There is a gap in the old road. Step on the plate under the long slab.'],
    [
      'intro',
      'PATHFINDER',
      'The gap is marked in footprints. Which slab is as long as the gap? Step on its plate.',
    ],
    [
      'intro',
      'EXPLORER',
      'Each plate holds a pair of slabs. Add the two lengths and step on the pair that fills the gap.',
    ],
    ['completeMessage', 'SPROUT', 'The crane swings the slab across. The road is whole!'],
    [
      'completeMessage',
      'PATHFINDER',
      'It fits exactly. The crane lowers it and the road is whole.',
    ],
    [
      'completeMessage',
      'EXPLORER',
      'The two slabs add up to the gap. The road is whole and the gate is open.',
    ],
  ]),
  ...lineNodes('tam', 'fp2-river-valves', [
    ['intro', 'SPROUT', 'Follow the pipe from the boiler. Turn the wheel that sends the steam on.'],
    [
      'intro',
      'PATHFINDER',
      'Steam moves along the pipes one wheel at a time. Turn the wheels in the right order, then pull Open.',
    ],
    [
      'intro',
      'EXPLORER',
      'The pipe branches. A wheel does nothing if no steam reaches it. Plan the order, then pull Open.',
    ],
    ['completeMessage', 'SPROUT', 'Whoosh! The steam reached the vent.'],
    ['completeMessage', 'PATHFINDER', 'The steam flowed all the way. A stone platform is rising!'],
    [
      'completeMessage',
      'EXPLORER',
      'You followed the steam from cause to effect. The platform rises and the way is open.',
    ],
  ]),
  ...lineNodes('tam', 'fp2-river-stones', [
    ['intro', 'SPROUT', 'Land on the stones in order: 1, then 2, then 3.'],
    [
      'intro',
      'PATHFINDER',
      'Land on the stones from the smallest number to the largest. Each stone glows when you choose it.',
    ],
    [
      'intro',
      'EXPLORER',
      'These stones count in steps. Find the rule and land on them in order. Each stone glows when you choose it.',
    ],
    ['completeMessage', 'SPROUT', 'The stones cooled! You can walk across.'],
    [
      'completeMessage',
      'PATHFINDER',
      'Every stone is cool. The river is calm and a bridge has formed.',
    ],
    [
      'completeMessage',
      'EXPLORER',
      'The pattern was right. The stones cooled into a bridge and the resonator rings in tune.',
    ],
  ]),
];

const MIRA_LINES: DialogueNode[] = [
  ...lineNodes('mira', 'fp2-river-samples', [
    ['intro', 'SPROUT', 'Look closely at the three rocks. Step on the one that matches the clue.'],
    [
      'intro',
      'PATHFINDER',
      'Here are three rocks from Firepeak: pumice, obsidian and basalt. Read the clue, then step on the rock that fits.',
    ],
    [
      'intro',
      'EXPLORER',
      'Pumice, obsidian and basalt all formed from lava, but each cooled in its own way. Use the clue to choose.',
    ],
    ['completeMessage', 'SPROUT', 'You looked closely. The footbridge is out!'],
    ['completeMessage', 'PATHFINDER', 'Good thinking, young scientist. The footbridge is out!'],
    [
      'completeMessage',
      'EXPLORER',
      'You reasoned from how the rock formed. The footbridge to the island is out.',
    ],
    [
      'scienceNote',
      'SPROUT',
      'Real pumice is full of little holes, so it is very light. Real obsidian is shiny like glass.',
    ],
    [
      'scienceNote',
      'PATHFINDER',
      'Real pumice is full of bubbles, so it is light enough to float. Real lava cools and hardens into rock.',
    ],
    [
      'scienceNote',
      'EXPLORER',
      'In the real world, basalt is dark volcanic rock. Obsidian is glass, because the lava cooled too fast for crystals to grow. Pumice is lava that trapped gas bubbles. The glowing river here is island magic, not real lava.',
    ],
  ]),
];

/* ------------------------------------------------------------------ conversation */

type Choice = DialogueNode['choices'][number];
const choice = (id: string, label: string, nextNodeId?: string): Choice => ({
  id,
  label,
  ...(nextNodeId ? { nextNodeId } : {}),
});
const when = (changeKey: string) => [{ type: 'WORLD_CHANGE' as const, changeKey }];
const ALWAYS = [{ type: 'ALWAYS' as const }];

function node(
  id: string,
  text: string,
  choices: Choice[],
  conditions: DialogueNode['conditions'] = ALWAYS,
  followUpOnly = false,
): DialogueNode {
  return { id, conditions, text, choices, ...(followUpOnly ? { followUpOnly: true } : {}) };
}

const TAM: NpcDefinition = {
  id: RIVER_NPC_IDS.tam,
  displayName: 'Tam Okafor',
  role: 'Young expedition leader at the Lava River. Shows the way and cheers the child on.',
  homeLocationSlug: RIVER_PLACE_SLUG,
  interactionId: 'meet-tam-okafor',
  schedule: [],
  dialogue: [
    node(
      'tam-safe',
      'The river is calm and the bridge is solid. You made the crossing safe for everyone. Thank you, explorer!',
      [choice('tam-safe-bye', 'That was fun!', 'tam-bye')],
      when(K.routeSafe),
    ),
    node(
      'tam-steam',
      'The steam is flowing and the platform is up. Dr. Sol has some rocks for you to look at.',
      [
        choice('tam-steam-hint', 'Any tips?', 'tam-hint'),
        choice('tam-steam-bye', 'On I go!', 'tam-bye'),
      ],
      when(K.steamRouted),
    ),
    node(
      'tam-slab',
      'The road is whole again! The steam terraces are next. Take the east path, or try the steam lifts.',
      [
        choice('tam-slab-hint', 'Any tips?', 'tam-hint'),
        choice('tam-slab-bye', 'On I go!', 'tam-bye'),
      ],
      when(K.slabPlaced),
    ),
    node(
      'tam-greeting',
      'Hi! I am Tam. The river resonator is out of tune, so the glow-flow runs high and the old stone route is gone. Will you help us cross?',
      [
        choice('tam-greeting-ask', 'What do I do?', 'tam-help'),
        choice('tam-greeting-hint', 'Can I have a hint?', 'tam-hint'),
        choice('tam-greeting-bye', 'Let us go!', 'tam-bye'),
      ],
    ),
    node(
      'tam-help',
      'We cross the river one part at a time. You can hop the stones, or walk the east path. Both get you there. If you land in the glow-flow, you just go back to the bank.',
      [
        choice('tam-help-hint', 'Can I have a hint?', 'tam-hint'),
        choice('tam-help-bye', 'Let us go!', 'tam-bye'),
      ],
      ALWAYS,
      true,
    ),
    node(
      'tam-hint',
      'Look closely at the puzzle and say it out loud. Try one answer. If it is not right, you can try again as many times as you like.',
      [choice('tam-hint-thanks', 'Thank you, Tam!', 'tam-bye')],
      ALWAYS,
      true,
    ),
    node('tam-bye', 'See you on the other bank!', [], ALWAYS, true),
    ...TAM_LINES,
  ],
  questOffers: [],
};

const MIRA: NpcDefinition = {
  id: RIVER_NPC_IDS.miraSol,
  displayName: 'Dr. Mira Sol',
  role: 'Field scientist who studies rocks and the island. Explains real rock science.',
  homeLocationSlug: RIVER_PLACE_SLUG,
  interactionId: 'meet-dr-mira-sol',
  schedule: [],
  dialogue: [
    node(
      'mira-safe',
      'The river is calm. Remember, real volcanoes are watched carefully by scientists. You thought like a scientist today.',
      [choice('mira-safe-bye', 'Thank you, Dr. Sol!', 'mira-bye')],
      when(K.routeSafe),
    ),
    node(
      'mira-footbridge',
      'You named the rock! Real scientists look closely and compare, just as you did.',
      [
        choice('mira-footbridge-ask', 'What is a rock sample?', 'mira-help'),
        choice('mira-footbridge-bye', 'Goodbye!', 'mira-bye'),
      ],
      when(K.footbridgeOpen),
    ),
    node(
      'mira-steam',
      'Steam is real, too. It is water heated by hot rock deep underground. The valves here are island machines.',
      [choice('mira-steam-bye', 'Interesting!', 'mira-bye')],
      when(K.steamRouted),
    ),
    node(
      'mira-greeting',
      'Hello! I am Dr. Mira Sol. I study rocks. Some things here are real science and some are island magic, and I will tell you which is which.',
      [
        choice('mira-greeting-ask', 'What is a rock sample?', 'mira-help'),
        choice('mira-greeting-hint', 'Can I have a hint?', 'mira-hint'),
        choice('mira-greeting-bye', 'Goodbye, Dr. Sol!', 'mira-bye'),
      ],
    ),
    node(
      'mira-help',
      'A rock sample is a small piece of rock that scientists study. We look at its colour, its holes and how it feels, and that tells us how it formed.',
      [
        choice('mira-help-hint', 'Can I have a hint?', 'mira-hint'),
        choice('mira-help-bye', 'Thank you!', 'mira-bye'),
      ],
      ALWAYS,
      true,
    ),
    node(
      'mira-hint',
      'Look closely at each rock, one at a time. What do you notice? Then think about the clue.',
      [choice('mira-hint-thanks', 'Thank you, Dr. Sol!', 'mira-bye')],
      ALWAYS,
      true,
    ),
    node('mira-bye', 'Keep asking questions, scientist.', [], ALWAYS, true),
    ...MIRA_LINES,
  ],
  questOffers: [],
};

export const RIVER_NPCS: readonly NpcDefinition[] = [TAM, MIRA];

/* ------------------------------------------------------------------ items and rewards */

export const RIVER_ITEMS: readonly ItemDefinition[] = [
  {
    id: 'fp2-pumice-boots',
    displayName: 'Pumice Boots',
    description: 'Light boots made of pumice. They are a keepsake from the Lava River.',
    category: 'KEEPSAKE',
    rarity: 'UNCOMMON',
  },
  {
    id: 'fp2-fire-crystal',
    displayName: 'Fire Crystal',
    description:
      'A warm red crystal that rose from the river resonator. It glows with island magic.',
    category: 'QUEST_ITEM',
    rarity: 'UNCOMMON',
  },
  {
    id: 'fp2-badge-river-explorer',
    displayName: 'River Explorer',
    description: 'For crossing the Lava River and tuning the resonator.',
    category: 'KEEPSAKE',
    rarity: 'COMMON',
  },
  {
    id: 'fp2-geode',
    displayName: 'Crystal Geode',
    description: 'A rock with sparkling crystals inside, found in the lava tube.',
    category: 'COLLECTIBLE',
    rarity: 'UNCOMMON',
    hidden: true,
  },
];

export const RIVER_REWARD_RULES: RewardTable = [
  {
    id: RIVER_CHEST_RULE_ID,
    trigger: { type: 'WORLD_CHANGE', changeKey: K.routeSafe },
    itemIds: ['fp2-pumice-boots', 'fp2-fire-crystal', 'fp2-badge-river-explorer'],
    message: 'You cooled the Lava River! You earned the Fire Crystal, Pumice Boots and a badge!',
  },
  {
    id: RIVER_GEODE_RULE_ID,
    trigger: { type: 'WORLD_CHANGE', changeKey: RIVER_GEODE_CHANGE_KEY },
    itemIds: ['fp2-geode'],
    message: 'You found a crystal geode in the lava tube!',
  },
];

/** Added to the home Island's content pack in the export only (`build.ts`). */
export const RIVER_PACK_ADDITIONS = {
  worldSlug: HOME_WORLD_SLUG,
  locationSlugs: [RIVER_PLACE_SLUG],
  npcIds: RIVER_NPCS.map((npc) => npc.id),
  itemIds: RIVER_ITEMS.map((item) => item.id),
} as const;
