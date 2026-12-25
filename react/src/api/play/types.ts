import type { JsonObject } from '../parse';
import type { ObjectiveSubjectId } from '@lai/game-engine/navigation';

/**
 * The play API's response shapes (TR-5), exactly as documented in
 * docs/PLAY_API.md and produced by `lai/apps/game_sessions/serializers.py`.
 * Hand-owned DTOs (LAI-0501): change them only with the serializers.
 *
 * Positions are on the ground plane (`x`, `z`) with `elevation` above it.
 * `assetId` is a bundled-manifest id; `''` means "draw a placeholder of
 * `placeholder` size" (TR-7a). There are never URLs.
 */

export type AgeBand = 'SPROUT' | 'PATHFINDER' | 'EXPLORER';
export type SessionKind = 'ADVENTURE' | 'REGION';
export type SessionStatus = 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ABANDONED' | 'SAFETY_STOPPED';
export type SessionAction = 'pause' | 'resume' | 'complete' | 'abandon';
export type QuestStatus = 'AVAILABLE' | 'ACTIVE' | 'COMPLETED';
/**
 * How a gameplay commit chose a puzzle answer (TR2-06, #135). Analytics only: the server stores
 * it on the attempt and never grades, scores or rewards by it. Falls and recoveries are never
 * commits and are never sent.
 */
export type CommitMethod = 'LAND' | 'BOUNCE' | 'BUMP' | 'CARRY' | 'PRESS' | 'ACTION';
/** Optional facts about one puzzle answer; each is sent only when the host knows it. */
/**
 * How hard the jumps are (TR2-06, O-3): independent of the age band and of mastery, and never
 * part of grading, evidence or scoring. The parent saves it; the engine applies it (ER-06).
 */
export type PlatformingSetting = 'RELAXED' | 'STANDARD' | 'CHALLENGE';
/**
 * The parent's platforming setting for this child, served with the region. `easiestAllowed` is
 * the easiest setting the child may pick for the current visit (client state, never saved).
 */
export interface RegionPlatforming {
  setting: PlatformingSetting;
  easiestAllowed: PlatformingSetting;
}
export interface SolveOptions {
  /** Hints the child opened first (issue #102); omit when not counted. */
  hintsUsed?: number;
  /** The gameplay commit that chose the answer (TR2-06); omit for the panel UI. */
  commitMethod?: CommitMethod;
}
export type PlacementKind = 'PROP' | 'COLLECTIBLE' | 'SCENERY';
export type ItemCategory = 'COLLECTIBLE' | 'COSMETIC' | 'QUEST_ITEM' | 'KEEPSAKE';
export type ChallengeOperation = 'COUNT' | 'ADD' | 'SUBTRACT' | 'MULTIPLY';
export type ResponseMode = 'CHOICE' | 'NUMBER_INPUT';
export type AnswerFeedback = 'CORRECT' | 'TRY_AGAIN';

export interface Placeholder {
  width: number;
  height: number;
  depth: number;
}

/** Where a placed thing is, shared by NPCs, objects, and chests. */
export interface PlacedEntity {
  entityId: string;
  label: string;
  x: number;
  z: number;
  elevation: number;
  rotationY: number;
  scale: number;
  assetId: string;
  placeholder: Placeholder;
}

export interface RegionInfo {
  regionId: string;
  title: string;
  locationSlug: string;
  version: number;
  /** Bounds, environment, and copy in `ThreeLocationManifest` field names; validated by TR-7. */
  scene: JsonObject;
}

export interface SpawnPoint {
  checkpointId: string;
  label: string;
  x: number;
  z: number;
  /** Radians. */
  yaw: number;
}

export interface NpcPlacement extends PlacedEntity {
  npcId: string;
  displayName: string;
  interactionId: string;
  /** Authored dialogue whose conditions hold for this child now, in authored order (ADR-047). */
  dialogue: DialogueNodeView[];
}

export interface DialogueChoiceView {
  choiceId: string;
  label: string;
  nextNodeId: string | null;
}

/** An NPC dialogue node as the server served it: authored text, never generated. */
export interface DialogueNodeView {
  nodeId: string;
  text: string;
  /** Reached only through a choice's `nextNodeId`, never shown first. */
  followUpOnly: boolean;
  choices: DialogueChoiceView[];
}

export type PuzzleKind =
  | 'OBSERVE_FEATURES'
  | 'PLACE_PLATFORMS'
  | 'VALVE_SEQUENCE'
  | 'COLLECT_OBJECT'
  | 'RETURN_TO_NPC'
  | 'CHOOSE_ANSWER'
  | 'ORDER_SEQUENCE'
  // Issue #102: server-graded interactive kinds. No scene renders them yet
  // (`parsePuzzleParams` returns null), so an Area that publishes one still loads.
  | 'NAVIGATE_ROUTE'
  | 'SORT_ITEMS'
  | 'SHARE_ITEMS';

/**
 * A 3D Area puzzle for this child's age band (ADR-047 F, LAI-0812). `parameters` is the kind's
 * own shape, read by `region-play/areaPuzzles.ts`; the server grades every solution.
 */
export interface PuzzleState {
  puzzleId: string;
  kind: PuzzleKind;
  title: string;
  /** The placements this puzzle uses (stones, gaps, valves, the telescope, the crystal). */
  entityIds: string[];
  solved: boolean;
  /** An earlier stage is not done yet. */
  locked: boolean;
  /** Wrong tries in this visit, for offering a hint (never shown as a score). */
  failedAttempts: number;
  parameters: JsonObject;
}

/** What a served 3D Area names, so the client validates it against Django (ADR-047 A). */
export interface RegionCatalog {
  worldSlug: string;
  assets: CatalogAsset[];
}

export interface CatalogAsset {
  assetId: string;
  kind: string;
  clips: string[];
  /** False until a model is published or bundled; the client draws a stand-in meanwhile. */
  deliverable: boolean;
}

export interface ObjectPlacement extends PlacedEntity {
  kind: PlacementKind;
  interactionId: string;
  /** TR-14: a collectible the child picks up through the play API (a key). */
  pickup: boolean;
  /** TR-14: whether this child has picked it up. */
  collected: boolean;
  /** TR2-06 (O-5): an exploration collectible, counted in `doubloons`, never a reward. */
  doubloon: boolean;
}

/** TR2-06 (O-5): this Area's doubloons the child has found, out of how many there are. */
export interface DoubloonCount {
  found: number;
  total: number;
}

/** How a chest appears (TR-14). `HIDDEN` is not drawn until it may be opened. */
export type ChestPresentation = 'CHEST' | 'HIDDEN' | 'PUZZLE' | 'REPLAY';
/** Why a chest is locked for this child: an earlier encounter, or an item they lack. */
/** #102: `PUZZLE` is a chest that a 3D Area puzzle (the stage before it) opens. */
export type ChestLockReason = 'PROGRESS' | 'ITEM' | 'PUZZLE';

export interface ChestState extends PlacedEntity {
  openClip: string;
  isOpen: boolean;
  /** TR-14 (absent from older servers: `CHEST`, order 0, unlocked). */
  presentation: ChestPresentation;
  sortOrder: number;
  locked: boolean;
  lockReason: ChestLockReason | null;
  requiredItemId: string | null;
  /** A puzzle's answer objects, one per choice, in choice order. */
  answerEntityIds: string[];
  /** Pip's line that sends the child here. */
  clue: string;
  /** False when no published challenge exists for this child's age band. */
  challengeAvailable: boolean;
}

export interface QuestObjectiveView {
  id: string;
  label: string;
  optional: boolean;
  complete: boolean;
  /**
   * NAV-ENGINE-03b: what the objective points the child at, `<kind>:<id>` (02d), named by the
   * server. Null for a complete objective, a skill goal, an unknown kind, a malformed value, or a
   * server that does not send it yet: guidance then stays quiet rather than guess.
   */
  subject: ObjectiveSubjectId | null;
}

export interface QuestStageView {
  id: string;
  title: string;
  complete: boolean;
  objectives: QuestObjectiveView[];
}

/** A quest offer (`AVAILABLE`) or the child's progress on one (`ACTIVE`, `COMPLETED`). */
export interface QuestEntry {
  questId: string;
  title: string;
  summary: string;
  giverNpcId: string | null;
  status: QuestStatus;
  currentStageId: string | null;
  completedAt: string | null;
  stages: QuestStageView[];
}

export interface PlaySession {
  sessionId: string;
  kind: SessionKind;
  regionId: string;
  templateSlug: string;
  locationSlug: string;
  status: SessionStatus;
  startedAt: string;
  lastActivityAt: string;
  completedAt: string | null;
  /**
   * WSE (ADR-087): the authored checkpoint this region visit saved, null when none. Absent when
   * the server's World State Engine is off: then nothing is saved to the visit (G2).
   */
  checkpointId?: string | null;
  /**
   * WSE (ADR-087, N8): an open region visit's choices. START_OVER only when the server allows a
   * new visit now (G19, N7). Absent when the engine is off: the visit simply resumes.
   */
  actions?: RegionVisitAction[];
}

export const REGION_VISIT_ACTIONS = ['CONTINUE', 'START_OVER', 'GO_BACK'] as const;
export type RegionVisitAction = (typeof REGION_VISIT_ACTIONS)[number];

/** WSE region Start Over: the new visit, and the one set aside (kept, never deleted). */
export interface RegionStartOver {
  session: PlaySession;
  created: boolean;
  replayed: boolean;
  abandonedSessionId: string | null;
}

export interface WorldChange {
  locationSlug: string;
  changeType: string;
  changeKey: string;
  payload: JsonObject;
  createdAt: string;
}

export interface ItemView {
  itemId: string;
  displayName: string;
  description: string;
  category: ItemCategory;
  assetId: string;
  /** The collectible set it belongs to (a Discovery Journal page, Firepeak FP-10). */
  setId: string | null;
  /** Present when the item is a Discovery Journal entry. */
  journal: ItemJournal | null;
}

export type JournalSubject =
  'EARTH_SCIENCE' | 'MATHEMATICS' | 'SPATIAL_REASONING' | 'PROBLEM_SOLVING';

export interface ItemJournal {
  subject: JournalSubject;
  questId: string;
  illustrationAssetId: string | null;
}

export interface InventoryEntry {
  item: ItemView;
  grantedAt: string;
}

export interface RegionBootstrap {
  region: RegionInfo;
  spawn: SpawnPoint | null;
  /**
   * WSE G2 (ADR-087): every authored checkpoint of the Area. Absent when the engine is off; then
   * only `spawn` is a checkpoint, as before.
   */
  checkpoints?: SpawnPoint[];
  npcs: NpcPlacement[];
  objects: ObjectPlacement[];
  chests: ChestState[];
  quests: QuestEntry[];
  session: PlaySession | null;
  worldChanges: WorldChange[];
  /** Objects here that start one of this Place's Adventures, for this child (ADR-041). */
  launchPoints: LaunchPoint[];
  /** This 3D Area's puzzles for the child's age band (ADR-047, LAI-0812). */
  puzzles: PuzzleState[];
  catalog: RegionCatalog;
  /** TR2-06: the parent's platforming setting; Standard, with Relaxed allowed, from older servers. */
  platforming: RegionPlatforming;
  /** TR2-06: "found N of M" for this Area; 0 of 0 from older servers. */
  doubloons: DoubloonCount;
}

export type LaunchObjectKind = 'NPC' | 'CHEST' | 'DOOR' | 'SIGN' | 'OTHER';

/**
 * An object in a 3D Area that starts an Adventure (ADR-041). It names an entity already in
 * `npcs` or `objects`; where it stands is that placement's. The server has already filtered
 * these for the child, and checks again when one is started.
 */
export interface LaunchPoint {
  launchId: string;
  entityId: string;
  objectKind: LaunchObjectKind;
  label: string;
  prompt: string;
  adventure: { adventureId: string; title: string; placeSlug: string };
}

/** `POST .../launch-points/<id>/start/`: the Adventure session the server started or resumed. */
/**
 * A launch point the server checked for this child (LAI-ADV-LIFECYCLE-01a `validateOnly`): which
 * Adventure it opens and where it returns. No session exists yet; the entry gate decides.
 */
export interface LaunchTarget {
  launchId: string;
  regionId: string;
  adventureId: string;
  placeSlug: string;
  returnTo: { regionId: string };
}

/** What the child is shown. There is no answer field, by contract. */
export interface PublicChallenge {
  skillId: string;
  operation: ChallengeOperation;
  operands: number[];
  responseMode: ResponseMode;
  /** Ascending; empty for `NUMBER_INPUT`. */
  choices: number[];
}

export interface IssuedChallenge {
  attemptId: string;
  attemptNumber: number;
  sessionId: string;
  targetEntityId: string;
  ageBand: AgeBand;
  issuedAt: string;
  challenge: PublicChallenge;
  /**
   * LAI-AI-04 / LAI-AI-22: the reviewed Question Studio hint ladder for a bank question, already
   * checked by the server never to contain the answer. Empty for a generated challenge, and for a
   * response that carries no usable hints; the chest then keeps its authored strategy hints.
   * The parser always sets it; optional so other producers of this type need not.
   */
  hints?: readonly string[];
}

export interface AnswerSubmission {
  /** A whole number; for `CHOICE`, one of the offered choices. */
  answer: number;
  /** Hints the child used (0 to 10). Recorded as support, never a penalty. */
  hintLevel?: number;
  durationMs?: number | null;
}

export interface QuestUpdate {
  questId: string;
  status: QuestStatus;
  currentStageId: string;
  justCompleted: boolean;
  newlyCompletedObjectiveIds: string[];
}

export interface AnswerOutcome {
  attemptId: string;
  correct: boolean;
  feedback: AnswerFeedback;
  canRetry: boolean;
  chestOpened: boolean;
  /** Only items the child did not own before this answer. */
  newItems: ItemView[];
  rewardMessage: string | null;
  questUpdates: QuestUpdate[];
  /** Rewards for finishing a quest with this answer (TR-14). */
  completionRewards: CompletionReward[];
}

export interface CompletionReward {
  ruleId: string;
  items: ItemView[];
  message: string;
}

/** Picking up a collectible (TR-14). `pickedUp` is false on a repeat. */
export interface PickupOutcome {
  entityId: string;
  pickedUp: boolean;
  collected: boolean;
  newItems: ItemView[];
  rewardMessage: string | null;
  questUpdates: QuestUpdate[];
  completionRewards: CompletionReward[];
}

/** Talking to an NPC in the region (TR-14): may complete a quest's TALK_TO objective. */
export interface TalkOutcome {
  flagsSet: string[];
  questUpdates: QuestUpdate[];
  completionRewards: CompletionReward[];
}

/** `POST .../puzzles/<id>/solve/`: graded on the server (LAI-0812). */
export interface PuzzleOutcome {
  attemptId: string | null;
  correct: boolean;
  feedback: AnswerFeedback;
  /** True only on the submission that solved it. */
  solvedNow: boolean;
  /** It was already solved; nothing new was recorded or granted. */
  alreadySolved: boolean;
  /**
   * An already solved CHOOSE_ANSWER or ORDER_SEQUENCE puzzle was graded for practice: nothing was
   * recorded or granted (FPV-D6). Absent from older servers, so it reads as false.
   */
  practice: boolean;
  failedAttempts: number;
  /**
   * The skill this attempt was learning evidence for (issue #102), for the puzzle panel's result
   * step. Null for an accomplishment with no skill and for practice replay; the parser reads an
   * older server's missing field as null. Optional so hand-built outcomes need not name it.
   * Support level is never sent to the child.
   */
  skillPracticed?: SkillPracticed | null;
  newItems: ItemView[];
  rewardMessage: string | null;
  questUpdates: QuestUpdate[];
}

export interface SkillPracticed {
  code: string;
  title: string;
}

export interface OpenedChest {
  regionId: string;
  entityId: string;
}

export interface PracticeCount {
  objectiveCode: string;
  attempts: number;
  correct: number;
}

export interface PlayerProgress {
  sessions: PlaySession[];
  worldChanges: WorldChange[];
  openedChests: OpenedChest[];
  inventory: InventoryEntry[];
  quests: QuestEntry[];
  practice: PracticeCount[];
}

/** A `POST` that either created something (201) or returned what already existed (200). */
export interface Upserted<T> {
  value: T;
  created: boolean;
}
