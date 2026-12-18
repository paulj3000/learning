import type { Reader } from '../parse';
import { parseObjectiveSubjectId } from '@lai/game-engine/navigation';
import type {
  AnswerOutcome,
  ChestState,
  CompletionReward,
  DialogueNodeView,
  InventoryEntry,
  IssuedChallenge,
  ItemView,
  LaunchPoint,
  LaunchTarget,
  NpcPlacement,
  ObjectPlacement,
  PickupOutcome,
  PlacedEntity,
  PlayerProgress,
  PlaySession,
  PuzzleOutcome,
  PuzzleState,
  QuestEntry,
  QuestUpdate,
  RegionBootstrap,
  RegionCatalog,
  RegionPlatforming,
  RegionStartOver,
  RegionVisitAction,
  SpawnPoint,
  TalkOutcome,
  WorldChange,
} from './types';
import { REGION_VISIT_ACTIONS } from './types';

/** Response readers for docs/PLAY_API.md. Each mirrors one serializer. */

const SESSION_STATUSES = ['ACTIVE', 'PAUSED', 'COMPLETED', 'ABANDONED', 'SAFETY_STOPPED'] as const;
const QUEST_STATUSES = ['AVAILABLE', 'ACTIVE', 'COMPLETED'] as const;
const ITEM_CATEGORIES = ['COLLECTIBLE', 'COSMETIC', 'QUEST_ITEM', 'KEEPSAKE'] as const;

function placed(r: Reader): PlacedEntity {
  const placeholder = r.field('placeholder');
  return {
    entityId: r.field('entityId').string(),
    label: r.field('label').string(),
    x: r.field('x').number(),
    z: r.field('z').number(),
    elevation: r.field('elevation').number(),
    rotationY: r.field('rotationY').number(),
    scale: r.field('scale').number(),
    assetId: r.field('assetId').string(),
    placeholder: {
      width: placeholder.field('width').number(),
      height: placeholder.field('height').number(),
      depth: placeholder.field('depth').number(),
    },
  };
}

/** A field added after a contract was first published: absent means `fallback`. */
function optional<T>(r: Reader, name: string, read: (reader: Reader) => T, fallback: T): T {
  const field = r.field(name);
  return field.value === undefined ? fallback : read(field);
}

function dialogueNode(r: Reader): DialogueNodeView {
  return {
    nodeId: r.field('nodeId').string(),
    text: r.field('text').string(),
    followUpOnly: r.field('followUpOnly').boolean(),
    choices: r.field('choices').array((choice) => ({
      choiceId: choice.field('choiceId').string(),
      label: choice.field('label').string(),
      nextNodeId: choice.field('nextNodeId').nullable((v) => v.string()),
    })),
  };
}

function npc(r: Reader): NpcPlacement {
  return {
    ...placed(r),
    npcId: r.field('npcId').string(),
    displayName: r.field('displayName').string(),
    interactionId: r.field('interactionId').string(),
    dialogue: optional(r, 'dialogue', (v) => v.array(dialogueNode), []),
  };
}

const PUZZLE_KINDS = [
  'OBSERVE_FEATURES',
  'PLACE_PLATFORMS',
  'VALVE_SEQUENCE',
  'COLLECT_OBJECT',
  'RETURN_TO_NPC',
  'CHOOSE_ANSWER',
  'ORDER_SEQUENCE',
  'NAVIGATE_ROUTE',
  'SORT_ITEMS',
  'SHARE_ITEMS',
] as const;

export function puzzleState(r: Reader): PuzzleState {
  return {
    puzzleId: r.field('puzzleId').string(),
    kind: r.field('kind').oneOf(PUZZLE_KINDS),
    title: r.field('title').string(),
    entityIds: r.field('entityIds').array((v) => v.string()),
    solved: r.field('solved').boolean(),
    locked: r.field('locked').boolean(),
    failedAttempts: r.field('failedAttempts').integer(),
    parameters: r.field('parameters').object(),
  };
}

function regionCatalog(r: Reader): RegionCatalog {
  return {
    worldSlug: r.field('worldSlug').string(),
    assets: r.field('assets').array((asset) => ({
      assetId: asset.field('assetId').string(),
      kind: asset.field('kind').string(),
      clips: asset.field('clips').array((v) => v.string()),
      deliverable: asset.field('deliverable').boolean(),
    })),
  };
}

function object(r: Reader): ObjectPlacement {
  return {
    ...placed(r),
    kind: r.field('kind').oneOf(['PROP', 'COLLECTIBLE', 'SCENERY'] as const),
    interactionId: r.field('interactionId').string(),
    pickup: optional(r, 'pickup', (v) => v.boolean(), false),
    collected: optional(r, 'collected', (v) => v.boolean(), false),
    doubloon: optional(r, 'doubloon', (v) => v.boolean(), false),
  };
}

function chest(r: Reader): ChestState {
  return {
    ...placed(r),
    openClip: r.field('openClip').string(),
    isOpen: r.field('isOpen').boolean(),
    challengeAvailable: r.field('challengeAvailable').boolean(),
    presentation: optional(
      r,
      'presentation',
      (v) => v.oneOf(['CHEST', 'HIDDEN', 'PUZZLE', 'REPLAY'] as const),
      'CHEST',
    ),
    sortOrder: optional(r, 'sortOrder', (v) => v.integer(), 0),
    locked: optional(r, 'locked', (v) => v.boolean(), false),
    lockReason: optional(
      r,
      'lockReason',
      (v) => v.nullable((reason) => reason.oneOf(['PROGRESS', 'ITEM', 'PUZZLE'] as const)),
      null,
    ),
    requiredItemId: optional(r, 'requiredItemId', (v) => v.nullable((id) => id.string()), null),
    answerEntityIds: optional(r, 'answerEntityIds', (v) => v.array((id) => id.string()), []),
    clue: optional(r, 'clue', (v) => v.string(), ''),
  };
}

function spawn(r: Reader): SpawnPoint {
  return {
    checkpointId: r.field('checkpointId').string(),
    label: r.field('label').string(),
    x: r.field('x').number(),
    z: r.field('z').number(),
    yaw: r.field('yaw').number(),
  };
}

export function session(r: Reader): PlaySession {
  return {
    sessionId: r.field('sessionId').string(),
    kind: r.field('kind').oneOf(['ADVENTURE', 'REGION'] as const),
    regionId: r.field('regionId').string(),
    templateSlug: r.field('templateSlug').string(),
    locationSlug: r.field('locationSlug').string(),
    status: r.field('status').oneOf(SESSION_STATUSES),
    startedAt: r.field('startedAt').string(),
    lastActivityAt: r.field('lastActivityAt').string(),
    completedAt: r.field('completedAt').nullable((v) => v.string()),
    // WSE (ADR-087): present only when the server's engine is on. Unknown actions are dropped.
    ...(r.field('checkpointId').value === undefined
      ? {}
      : { checkpointId: r.field('checkpointId').nullable((v) => v.string()) }),
    ...(r.field('actions').value === undefined
      ? {}
      : {
          actions: r
            .field('actions')
            .array((a) => a.string())
            .filter((a): a is RegionVisitAction =>
              (REGION_VISIT_ACTIONS as readonly string[]).includes(a),
            ),
        }),
  };
}

export function regionStartOver(r: Reader): RegionStartOver {
  return {
    session: session(r.field('session')),
    created: r.field('created').boolean(),
    replayed: r.field('replayed').boolean(),
    abandonedSessionId: r.field('abandonedSessionId').nullable((v) => v.string()),
  };
}

function worldChange(r: Reader): WorldChange {
  return {
    locationSlug: r.field('locationSlug').string(),
    changeType: r.field('changeType').string(),
    changeKey: r.field('changeKey').string(),
    payload: r.field('payload').object(),
    createdAt: r.field('createdAt').string(),
  };
}

const JOURNAL_SUBJECTS = [
  'EARTH_SCIENCE',
  'MATHEMATICS',
  'SPATIAL_REASONING',
  'PROBLEM_SOLVING',
] as const;

function item(r: Reader): ItemView {
  return {
    itemId: r.field('itemId').string(),
    displayName: r.field('displayName').string(),
    description: r.field('description').string(),
    category: r.field('category').oneOf(ITEM_CATEGORIES),
    assetId: r.field('assetId').string(),
    setId: optional(r, 'setId', (v) => v.nullable((s) => s.string()), null),
    journal: optional(
      r,
      'journal',
      (v) =>
        v.nullable((j) => ({
          subject: j.field('subject').oneOf(JOURNAL_SUBJECTS),
          questId: j.field('questId').string(),
          illustrationAssetId: j.field('illustrationAssetId').nullable((a) => a.string()),
        })),
      null,
    ),
  };
}

function inventoryEntry(r: Reader): InventoryEntry {
  return { item: item(r.field('item')), grantedAt: r.field('grantedAt').string() };
}

export function quest(r: Reader): QuestEntry {
  return {
    questId: r.field('questId').string(),
    title: r.field('title').string(),
    summary: r.field('summary').string(),
    giverNpcId: r.field('giverNpcId').nullable((v) => v.string()),
    status: r.field('status').oneOf(QUEST_STATUSES),
    currentStageId: r.field('currentStageId').nullable((v) => v.string()),
    completedAt: r.field('completedAt').nullable((v) => v.string()),
    stages: r.field('stages').array((stage) => ({
      id: stage.field('id').string(),
      title: stage.field('title').string(),
      complete: stage.field('complete').boolean(),
      objectives: stage.field('objectives').array((objective) => ({
        id: objective.field('id').string(),
        label: objective.field('label').string(),
        optional: objective.field('optional').boolean(),
        complete: objective.field('complete').boolean(),
        // Additive (NAV-ENGINE-03b): absent or malformed is "no subject", never an error.
        subject: parseObjectiveSubjectId(objective.field('subject').value),
      })),
    })),
  };
}

export function regionBootstrap(r: Reader): RegionBootstrap {
  const region = r.field('region');
  return {
    region: {
      regionId: region.field('regionId').string(),
      title: region.field('title').string(),
      locationSlug: region.field('locationSlug').string(),
      version: region.field('version').integer(),
      scene: region.field('scene').object(),
    },
    spawn: r.field('spawn').nullable(spawn),
    // WSE G2 (ADR-087): only when the engine is on.
    ...(r.field('checkpoints').value === undefined
      ? {}
      : { checkpoints: r.field('checkpoints').array(spawn) }),
    npcs: r.field('npcs').array(npc),
    objects: r.field('objects').array(object),
    chests: r.field('chests').array(chest),
    quests: r.field('quests').array(quest),
    session: r.field('session').nullable(session),
    worldChanges: r.field('worldChanges').array(worldChange),
    // Added by ADR-041; a server from before it sends none.
    launchPoints:
      r.field('launchPoints').value === undefined ? [] : r.field('launchPoints').array(launchPoint),
    // Added by ADR-047 (LAI-0812, FP-2); a server from before it sends none.
    puzzles: optional(r, 'puzzles', (v) => v.array(puzzleState), []),
    catalog: optional(r, 'catalog', regionCatalog, { worldSlug: '', assets: [] }),
    // Added by TR2-06; a server from before it sends none, which is today's behaviour.
    platforming: optional(r, 'platforming', regionPlatforming, DEFAULT_PLATFORMING),
    // Added by TR2-06; a server from before it has no doubloons.
    doubloons: optional(
      r,
      'doubloons',
      (v) => ({ found: v.field('found').integer(), total: v.field('total').integer() }),
      { found: 0, total: 0 },
    ),
  };
}

const PLATFORMING_SETTINGS = ['RELAXED', 'STANDARD', 'CHALLENGE'] as const;
export const DEFAULT_PLATFORMING: RegionPlatforming = {
  setting: 'STANDARD',
  easiestAllowed: 'RELAXED',
};

function regionPlatforming(r: Reader): RegionPlatforming {
  return {
    setting: r.field('setting').oneOf(PLATFORMING_SETTINGS),
    easiestAllowed: r.field('easiestAllowed').oneOf(PLATFORMING_SETTINGS),
  };
}

export function puzzleOutcome(r: Reader): PuzzleOutcome {
  return {
    attemptId: r.field('attemptId').nullable((v) => v.string()),
    correct: r.field('correct').boolean(),
    feedback: r.field('feedback').oneOf(['CORRECT', 'TRY_AGAIN'] as const),
    solvedNow: r.field('solvedNow').boolean(),
    alreadySolved: r.field('alreadySolved').boolean(),
    practice: optional(r, 'practice', (v) => v.boolean(), false),
    failedAttempts: r.field('failedAttempts').integer(),
    skillPracticed: optional(
      r,
      'skillPracticed',
      (v) =>
        v.nullable((s) => ({
          code: s.field('code').string(),
          title: s.field('title').string(),
        })),
      null,
    ),
    newItems: r.field('newItems').array(item),
    rewardMessage: r.field('rewardMessage').nullable((v) => v.string()),
    questUpdates: r.field('questUpdates').array(questUpdate),
  };
}

const LAUNCH_OBJECT_KINDS = ['NPC', 'CHEST', 'DOOR', 'SIGN', 'OTHER'] as const;

export function launchPoint(r: Reader): LaunchPoint {
  const adventure = r.field('adventure');
  return {
    launchId: r.field('launchId').string(),
    entityId: r.field('entityId').string(),
    objectKind: r.field('objectKind').oneOf(LAUNCH_OBJECT_KINDS),
    label: r.field('label').string(),
    prompt: r.field('prompt').string(),
    adventure: {
      adventureId: adventure.field('adventureId').string(),
      title: adventure.field('title').string(),
      placeSlug: adventure.field('placeSlug').string(),
    },
  };
}

export function launchTarget(r: Reader): LaunchTarget {
  return {
    launchId: r.field('launchId').string(),
    regionId: r.field('regionId').string(),
    adventureId: r.field('adventureId').string(),
    placeSlug: r.field('placeSlug').string(),
    returnTo: { regionId: r.field('returnTo').field('regionId').string() },
  };
}

export function issuedChallenge(r: Reader): IssuedChallenge {
  const challenge = r.field('challenge');
  return {
    attemptId: r.field('attemptId').string(),
    attemptNumber: r.field('attemptNumber').integer(),
    sessionId: r.field('sessionId').string(),
    targetEntityId: r.field('targetEntityId').string(),
    ageBand: r.field('ageBand').oneOf(['SPROUT', 'PATHFINDER', 'EXPLORER'] as const),
    issuedAt: r.field('issuedAt').string(),
    challenge: {
      skillId: challenge.field('skillId').string(),
      operation: challenge
        .field('operation')
        .oneOf(['COUNT', 'ADD', 'SUBTRACT', 'MULTIPLY'] as const),
      operands: challenge.field('operands').array((v) => v.integer()),
      responseMode: challenge.field('responseMode').oneOf(['CHOICE', 'NUMBER_INPUT'] as const),
      choices: challenge.field('choices').array((v) => v.integer()),
    },
    hints: bankHints(r.field('hints').value),
  };
}

/** The most bank hints a chest shows, and the longest one (the server's own cap, LAI-AI-04). */
export const MAX_BANK_HINTS = 3;
export const MAX_BANK_HINT_LENGTH = 300;

/**
 * LAI-AI-22: the challenge's `hints`, read leniently. Hints are optional help, so a missing,
 * malformed or unusable value never fails the challenge: anything that is not a list of short,
 * non-empty strings is dropped, and the chest falls back to its authored hints. Whitespace is
 * collapsed and an em dash becomes a comma, so the line reads aloud cleanly (CLAUDE.md section 13).
 */
export function bankHints(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  const hints: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    const text = entry
      .replace(/\s*\u2014\s*/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text === '' || text.length > MAX_BANK_HINT_LENGTH || hints.includes(text)) continue;
    hints.push(text);
    if (hints.length === MAX_BANK_HINTS) break;
  }
  return hints;
}

export function answerOutcome(r: Reader): AnswerOutcome {
  return {
    attemptId: r.field('attemptId').string(),
    correct: r.field('correct').boolean(),
    feedback: r.field('feedback').oneOf(['CORRECT', 'TRY_AGAIN'] as const),
    canRetry: r.field('canRetry').boolean(),
    chestOpened: r.field('chestOpened').boolean(),
    newItems: r.field('newItems').array(item),
    rewardMessage: r.field('rewardMessage').nullable((v) => v.string()),
    questUpdates: r.field('questUpdates').array(questUpdate),
    completionRewards: optional(r, 'completionRewards', (v) => v.array(completionReward), []),
  };
}

function questUpdate(update: Reader): QuestUpdate {
  return {
    questId: update.field('questId').string(),
    status: update.field('status').oneOf(QUEST_STATUSES),
    currentStageId: update.field('currentStageId').string(),
    justCompleted: update.field('justCompleted').boolean(),
    newlyCompletedObjectiveIds: update.field('newlyCompletedObjectiveIds').array((v) => v.string()),
  };
}

function completionReward(r: Reader): CompletionReward {
  return {
    ruleId: r.field('ruleId').string(),
    items: r.field('items').array(item),
    message: r.field('message').string(),
  };
}

export function pickupOutcome(r: Reader): PickupOutcome {
  return {
    entityId: r.field('entityId').string(),
    pickedUp: r.field('pickedUp').boolean(),
    collected: r.field('collected').boolean(),
    newItems: r.field('newItems').array(item),
    rewardMessage: r.field('rewardMessage').nullable((v) => v.string()),
    questUpdates: r.field('questUpdates').array(questUpdate),
    completionRewards: r.field('completionRewards').array(completionReward),
  };
}

export function talkOutcome(r: Reader): TalkOutcome {
  return {
    flagsSet: r.field('flagsSet').array((v) => v.string()),
    questUpdates: r.field('questUpdates').array(questUpdate),
    completionRewards: r.field('completionRewards').array(completionReward),
  };
}

export function playerProgress(r: Reader): PlayerProgress {
  return {
    sessions: r.field('sessions').array(session),
    worldChanges: r.field('worldChanges').array(worldChange),
    openedChests: r.field('openedChests').array((c) => ({
      regionId: c.field('regionId').string(),
      entityId: c.field('entityId').string(),
    })),
    inventory: r.field('inventory').array(inventoryEntry),
    quests: r.field('quests').array(quest),
    practice: r.field('practice').array((p) => ({
      objectiveCode: p.field('objectiveCode').string(),
      attempts: p.field('attempts').integer(),
      correct: p.field('correct').integer(),
    })),
  };
}
