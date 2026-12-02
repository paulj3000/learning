import type { IslandLocation } from '../island/locations';
import type { DialogueNode, NpcCondition, NpcDefinition } from '../npc/types';
import type { ItemDefinition, RewardTable } from '../rewards/types';
import { NORTH_POLE_WORLD_SLUG } from './northPoleContent';

/**
 * North Pole 2.0, The Great Toy Workshop (NP2-02, GitHub #169; design
 * docs/NORTH_POLE_2_VERTICAL_SLICE.md). Export-only, exactly like `crocodileCreekContent.ts`: it
 * reaches Django through `manage.py load_content`, after which Django is authoritative (ADR-047).
 *
 * Its own Place and 3D Area on the realm `north-pole` (the Crocodile Creek precedent, ADR-073), so
 * the shipped `north-pole-village` Area is untouched. The layout and the four puzzles are
 * seed-authored in Django (`lai/apps/regions/np2_toy_workshop_*.py`) with the same ids and change
 * keys as here.
 *
 * The three new characters (Juno Sparkwright, Kip the snowpuff, Captain Marisol Vega) are approved
 * by name (NP2-O3, 2026-12-01); looks and voices come at asset time, so they are stand-in figures
 * with captions only. Copy is written to be read aloud and has no em dashes. No line pressures,
 * shames or asks the child for anything private.
 */

export const NP2_WORKSHOP_PLACE_SLUG = 'np2-toy-workshop';
export const NP2_WORKSHOP_REGION_ID = 'np2-toy-workshop';

/**
 * World changes recorded at `np2-toy-workshop`. Every one is written by region play only (an Area
 * puzzle, a chest or a pickup), never by the generic world-change route. The `NP2_` prefix is
 * reserved for that rule (LAI 06, `protected_changes.py`).
 */
export const NP2_WORKSHOP_CHANGE_KEYS = {
  /** The toy counter solved: the shutter to the sorting floor lifts. */
  counted: 'NP2_WORKSHOP_COUNTED',
  /** The toys sorted: the crane lowers the ramp to the gallery. */
  sorted: 'NP2_WORKSHOP_SORTED',
  /** The pattern stamped: the gate to the loft ramp opens. */
  patternStamped: 'NP2_WORKSHOP_PATTERN_STAMPED',
  /** The toy built: the workshop hums. Also the chest's key and the course's completion record. */
  running: 'NP2_WORKSHOP_RUNNING',
  /** The Toy Token (the secret vault). */
  tokenFound: 'NP2_WORKSHOP_TOKEN_FOUND',
} as const;

export const NP2_WORKSHOP_PUZZLE_IDS = [
  'np2-ws-counter',
  'np2-ws-sort',
  'np2-ws-pattern',
  'np2-ws-build',
] as const;

export const NP2_WORKSHOP_CHEST_RULE_ID = 'np2-rule-ws-chest';
export const NP2_WORKSHOP_TOKEN_RULE_ID = 'np2-rule-ws-token';

export const NP2_WORKSHOP_NPC_IDS = {
  juno: 'np2-juno',
  kip: 'np2-kip',
  vega: 'np2-captain-vega',
} as const;

const K = NP2_WORKSHOP_CHANGE_KEYS;
type Band = 'SPROUT' | 'PATHFINDER' | 'EXPLORER';
const BANDS: Band[] = ['SPROUT', 'PATHFINDER', 'EXPLORER'];

export const NP2_WORKSHOP_LOCATIONS: readonly IslandLocation[] = [
  {
    slug: NP2_WORKSHOP_PLACE_SLUG,
    worldSlug: NORTH_POLE_WORLD_SLUG,
    title: 'The Great Toy Workshop',
    tagline: 'Ride the belts, bounce on the springs and get the workshop humming.',
    description:
      'The Great Sneeze jammed the toy workshop. Ride the belts with Juno and Kip, count the toys, sort them, stamp the pattern and build the first toy of the season. Counting, sorting, patterns and following steps bring the workshop back to life.',
    skills: ['Counting', 'Sorting', 'Patterns', 'Following steps'],
    subjectAreas: ['MATH', 'READING'],
    decoration: 'Warm lights glow over the workshop floor. Juno waves from the doors.',
  },
];

// ---------------------------------------------------------------------------------------------
// Items and reward rules
// ---------------------------------------------------------------------------------------------

export const NP2_WORKSHOP_ITEMS: readonly ItemDefinition[] = [
  {
    id: 'np2-tinkers-toolbelt',
    displayName: 'Tinker’s Toolbelt',
    description:
      'A little toolbelt with a tiny wrench and a golden gear. A Workshop Helper keepsake.',
    category: 'KEEPSAKE',
    rarity: 'UNCOMMON',
  },
  {
    id: 'np2-aurora-shard-1',
    displayName: 'Aurora Shard 1',
    description: 'A glowing shard of the aurora, found on the workshop bench. It hums softly.',
    category: 'QUEST_ITEM',
    rarity: 'UNCOMMON',
  },
  {
    id: 'np2-toy-token',
    displayName: 'Toy Token',
    description: 'A shiny token from the secret Toy Vault under the gallery.',
    category: 'KEEPSAKE',
    rarity: 'COMMON',
  },
];

export const NP2_WORKSHOP_REWARD_RULES: RewardTable = [
  {
    id: NP2_WORKSHOP_CHEST_RULE_ID,
    trigger: { type: 'WORLD_CHANGE', changeKey: K.running },
    itemIds: ['np2-tinkers-toolbelt', 'np2-aurora-shard-1'],
    message: 'The workshop is humming! You earned Tinker’s Toolbelt and Aurora Shard 1.',
  },
  {
    id: NP2_WORKSHOP_TOKEN_RULE_ID,
    trigger: { type: 'WORLD_CHANGE', changeKey: K.tokenFound },
    itemIds: ['np2-toy-token'],
    message: 'You found the Toy Token in the secret vault!',
  },
];

// ---------------------------------------------------------------------------------------------
// Characters (stand-in figures, captions only)
// ---------------------------------------------------------------------------------------------

const when = (key: string): NpcCondition[] => [{ type: 'WORLD_CHANGE', changeKey: key }];
const ALWAYS: NpcCondition[] = [{ type: 'ALWAYS' }];

type PuzzlePart = NonNullable<DialogueNode['puzzleLine']>['part'];

function puzzleLine(
  npcId: string,
  puzzleId: string,
  part: PuzzlePart,
  text: string,
  bands?: readonly Band[],
): DialogueNode {
  const suffix = bands ? bands.map((b) => b.toLowerCase()).join('-') : 'all';
  return {
    id: `${npcId}-${puzzleId.replace(/^np2-ws-/, '')}-${part}-${suffix}`,
    conditions: [],
    followUpOnly: true,
    text,
    choices: [],
    puzzleLine: { puzzleId, part },
    ...(bands ? { ageBands: [...bands] } : {}),
  };
}

interface PuzzleSpec {
  id: (typeof NP2_WORKSHOP_PUZZLE_IDS)[number];
  /** Sprout, Pathfinder, Explorer. */
  intro: readonly [string, string, string];
  /** Sprout, then Pathfinder and Explorer together. */
  done: readonly [string, string];
}

function puzzleNodes(npcId: string, puzzles: readonly PuzzleSpec[]): DialogueNode[] {
  return puzzles.flatMap((p) => [
    puzzleLine(npcId, p.id, 'intro', p.intro[0], ['SPROUT']),
    puzzleLine(npcId, p.id, 'intro', p.intro[1], ['PATHFINDER']),
    puzzleLine(npcId, p.id, 'intro', p.intro[2], ['EXPLORER']),
    puzzleLine(npcId, p.id, 'completeMessage', p.done[0], ['SPROUT']),
    puzzleLine(npcId, p.id, 'completeMessage', p.done[1], ['PATHFINDER', 'EXPLORER']),
  ]);
}

interface NpcSpec {
  id: string;
  displayName: string;
  role: string;
  /** Sprout, Pathfinder, Explorer. */
  openers: readonly [string, string, string];
  help: string;
  hint: string;
  thanks: string;
  puzzles: readonly PuzzleSpec[];
}

function buildNpc(spec: NpcSpec): NpcDefinition {
  const { id } = spec;
  const openers: DialogueNode[] = BANDS.map((band, i) => {
    const b = band.toLowerCase();
    return {
      id: `${id}-greeting-${b}`,
      conditions: [],
      text: spec.openers[i] as string,
      ageBands: [band],
      choices: [
        { id: `${id}-greeting-${b}-help`, label: 'What can I do?', nextNodeId: `${id}-help` },
        { id: `${id}-greeting-${b}-hint`, label: 'I need a hint.', nextNodeId: `${id}-hint` },
        { id: `${id}-greeting-${b}-bye`, label: 'See you soon!' },
      ],
    };
  });
  return {
    id,
    displayName: spec.displayName,
    role: spec.role,
    homeLocationSlug: NP2_WORKSHOP_PLACE_SLUG,
    interactionId: `meet-${id}`,
    schedule: [],
    dialogue: [
      {
        id: `${id}-thanks`,
        conditions: when(K.running),
        text: spec.thanks,
        choices: [{ id: `${id}-thanks-bye`, label: 'You are welcome!' }],
      },
      ...openers,
      {
        id: `${id}-help`,
        conditions: ALWAYS,
        followUpOnly: true,
        text: spec.help,
        choices: [{ id: `${id}-help-bye`, label: 'Thank you!' }],
      },
      {
        id: `${id}-hint`,
        conditions: ALWAYS,
        followUpOnly: true,
        text: spec.hint,
        choices: [{ id: `${id}-hint-bye`, label: 'Thank you!' }],
      },
      ...puzzleNodes(id, spec.puzzles),
    ],
    questOffers: [],
  };
}

const JUNO: NpcSpec = {
  id: NP2_WORKSHOP_NPC_IDS.juno,
  displayName: 'Juno',
  role: 'Juno Sparkwright, the island’s young inventor. Helps the child get the workshop humming.',
  openers: [
    'Hi! I am Juno. The workshop stopped. Let us fix it!',
    'Hello! I am Juno, an inventor. The Great Sneeze jammed the workshop. Can you help me get it humming?',
    'Welcome to the Great Toy Workshop! I am Juno Sparkwright. The Great Sneeze froze every belt. Let us restart it, one machine at a time.',
  ],
  help: 'Ride the belts, bounce on the springs, and walk to the counter, the chutes, the press and the loft. Every jump has a walking way, so you can always walk. There is no timer.',
  hint: 'Take your time. Look at the puzzle, say the question out loud, and try one answer. You can try again as many times as you like.',
  thanks:
    'Click, clack, fixed! The workshop is humming, and you did that. You are a real Workshop Helper.',
  puzzles: [
    {
      id: 'np2-ws-counter',
      intro: [
        'The toys ride past the window. Count them, then land on the right pad.',
        'A batch of toys rides past the window. Work out how many, then land on the pad with the answer.',
        'The counter needs a total. Work out how many toys there are in all, then land on the matching pad.',
      ],
      done: [
        'You counted them all! The shutter is up.',
        'That is the right number. The counter stamps OK and the shutter lifts.',
      ],
    },
    {
      id: 'np2-ws-sort',
      intro: [
        'A toy is coming down the line. Which chute fits it?',
        'A toy comes down the line. Find the chute where it belongs and press the button.',
        'Each toy must go to the chute that fits the rule on its sign. Check every part of the rule.',
      ],
      done: [
        'It fits! The crane is lowering the ramp.',
        'Sorted! The bins glow and the crane lowers the ramp to the gallery.',
      ],
    },
    {
      id: 'np2-ws-pattern',
      intro: [
        'The press needs the next tiles. Land on the pads in order.',
        'Look at the pattern on the press. Land on the pads in the order that finishes it.',
        'The press display has gaps in its pattern. Find the rule, then land on the pads in the order that fills them.',
      ],
      done: [
        'Stamp! The pattern is finished.',
        'The press stamps the pattern and the gate to the loft opens.',
      ],
    },
    {
      id: 'np2-ws-build',
      intro: [
        'Build the toy! Press the buttons in the order on the card.',
        'Build the toy by following the card. Press the buttons in the right order.',
        'Read the card and build the toy in that order. Press the button under each part.',
      ],
      done: [
        'You built it! Listen to the workshop hum.',
        'The toy rolls off the line and the whole workshop starts humming.',
      ],
    },
  ],
};

const KIP: NpcSpec = {
  id: NP2_WORKSHOP_NPC_IDS.kip,
  displayName: 'Kip',
  role: 'Kip the snowpuff, a small fluffy creature who caused the Great Sneeze and is very sorry.',
  openers: [
    'Achoo! Sorry! I am Kip.',
    'Hello! I am Kip. I sneezed, and the workshop froze. I am very sorry.',
    'Hi! I am Kip the snowpuff. My big sneeze froze the workshop by accident. I am trying to help put it right.',
  ],
  help: 'I can hop and I can point. If a puzzle is tricky, ask me for a hint. You do the solving.',
  hint: 'Look at the pictures first. One answer at a time is fine. Wrong answers cost nothing.',
  thanks: 'Everything hums! I am not so sorry any more. Thank you for helping me.',
  puzzles: [],
};

const VEGA: NpcSpec = {
  id: NP2_WORKSHOP_NPC_IDS.vega,
  displayName: 'Captain Vega',
  role: 'Captain Marisol Vega, who looks after the reindeer. Visits the workshop loft.',
  openers: [
    'Hello! I am Captain Vega. I look after the reindeer.',
    'Hello! I am Captain Marisol Vega. I look after the reindeer, and I came to see the workshop start up.',
    'Welcome to the loft! I am Captain Marisol Vega, keeper of the reindeer. I came to see the workshop hum again.',
  ],
  help: 'Press the button under each part, in the order on the card. A toy is built one part at a time.',
  hint: 'Find the first part on the card, then the next one. Take a breath and go slowly.',
  thanks: 'A fine job, Workshop Helper. The reindeer will be glad the toys are on their way.',
  puzzles: [],
};

export const NP2_WORKSHOP_NPCS: readonly NpcDefinition[] = [
  buildNpc(JUNO),
  buildNpc(KIP),
  buildNpc(VEGA),
];

/** Export-only additions to the realm's content pack: the Place, the items and the characters. */
export const NP2_WORKSHOP_PACK_ADDITIONS = {
  worldSlug: NORTH_POLE_WORLD_SLUG,
  locationSlugs: [NP2_WORKSHOP_PLACE_SLUG],
  itemIds: NP2_WORKSHOP_ITEMS.map((item) => item.id),
  npcIds: NP2_WORKSHOP_NPCS.map((npc) => npc.id),
} as const;
