import type { ApiError } from '../../api/errors';
import type {
  AnswerOutcome,
  ChestState,
  IssuedChallenge,
  PublicChallenge,
  PuzzleState,
  QuestEntry,
} from '../../api/play/types';

/**
 * The rules behind the Treasure Rush play UI (TR-8), apart from React so
 * they can be tested on their own. Nothing here grades, rewards, or decides
 * progress: every input is something the play API returned.
 */

/** Child-facing copy. Readable aloud, localizable, no em dashes. */
export const PLAY_COPY = {
  close: 'Close',
  keepExploring: 'Keep exploring',
  // Adventure launch objects (ADR-041)
  launchStarting: 'Getting the adventure ready.',
  launchNotNow: 'Not now',
  launchUnavailable: 'This adventure is not ready right now. Keep exploring!',
  // Pip
  pipNoQuest: 'Ahoy! Enjoy the cove.',
  pipAsk: 'Will you help me?',
  pipAccept: 'Yes, I will help!',
  pipLater: 'Maybe later',
  pipActive: 'The treasure is waiting for you. Here is what to do.',
  pipCompleted: 'You found the treasure! Thank you, friend.',
  questAccepted: 'Quest accepted!',
  // Chest
  chestOpening: 'The lock is clicking...',
  chestOpen: 'This chest is already open.',
  chestNotReady: 'This chest is not ready yet. Come back soon!',
  chestWaiting: 'Getting ready to play...',
  askCount: 'How many coins?',
  askAdd: 'How many coins are there altogether?',
  askSubtract: 'How many coins are left?',
  askMultiply: 'How many coins are there in all?',
  typeAnswer: 'Your answer',
  openIt: 'Open it!',
  helpMe: 'Help me',
  checking: 'Checking...',
  wrong: 'Not quite. The lock is still shut. Let us try another one!',
  tryAgain: 'Try again',
  // Reward
  chestOpened: 'Click! The chest is open!',
  youFound: 'You found',
  questComplete: 'Quest complete!',
  // Sound (SM-P5)
  sound: 'Sound',
  soundTitle: 'Sound',
  // Backpack
  backpack: 'Backpack',
  backpackTitle: 'My backpack',
  backpackEmpty: 'Nothing here yet. Open a chest to find treasure!',
  // Objective and hints (TR-12)
  // Pip's Missing Treasure (TR-14)
  chestNeedsKey: 'This chest is locked. You need a key to open it!',
  chestNotYet: 'Not yet! This chest opens later. Open the other chests first.',
  // #102: a chest that the stage before it opens; it never asks a question of its own.
  chestOpensByPuzzle: 'This chest opens by itself when you finish the challenge nearby.',
  puzzleTouch: 'Touch the rune stone with the right number. You can also choose it here.',
  puzzleSolved: 'The pedestal glows! The golden chest is unlocked.',
  puzzleWrong: 'Not quite. The numbers changed. Try again!',
  puzzleFirst: 'Read the glowing pedestal first. Then touch a stone.',
  pipClue: 'My clue:',
  youPickedUp: 'You found something!',
  finaleTitle: 'You found all my treasure!',
  finaleThanks: 'Thank you, friend! You are a true treasure hunter.',
  // Lookout Point (TR-17) and the spyglass replay (TR-20)
  bridgeOpened: 'The gate is open and the bridge is mended! Walk across to Lookout Point.',
  replayGreat: 'Great counting!',
  replayNote: 'You got it! No new treasure this time. Play again any time!',
  replayAgain: 'Play again',
  lookoutHint:
    'Cross the bridge to Lookout Point and look through the spyglass. Play as often as you like!',
  hint: 'Hint',
  hintClose: 'Got it',
  defaultGiver: 'your friend',
  myQuests: 'My quests',
  questNew: 'New',
  questDoing: 'Doing now',
  questDone: 'Done',
  // Errors
  errorSignIn: 'Please ask a grown-up to sign in again.',
  errorAccountSetup: 'We are still getting your island ready. Please try again in a moment.',
  errorNotAllowed: 'This is not open for you right now. Please ask a grown-up.',
  errorNotHere: 'This is not here right now.',
  errorTryAgain: 'That did not work. Let us try that again.',
  errorSessionEnded: 'This visit has ended. Come back to play again!',
  retry: 'Try that again',
} as const;

// --- Challenges ---------------------------------------------------------------------------

export interface ChallengePicture {
  /** The question, as words a grown-up can read aloud. */
  question: string;
  /** What the picture shows, in words (the picture's text alternative). */
  spoken: string;
  /** Coin groups to draw. A taken-away group is drawn faded. */
  groups: { count: number; takenAway: boolean }[];
  /** Join between groups when there are two: `+` or nothing (take away is shown by fading). */
  join: '+' | null;
}

function coins(count: number): string {
  return count === 1 ? '1 coin' : `${count} coins`;
}

/** The picture for a server-generated challenge, from its operation and operands only. */
/**
 * TR2-06 (O-5): the Area's doubloon count as one line to read aloud, or null when the Area has
 * none (every Area before Treasure Rush 2.0). Never a score: only found out of how many.
 */
export function doubloonCount(doubloons: { found: number; total: number }): string | null {
  if (doubloons.total <= 0) return null;
  const found = Math.min(Math.max(0, doubloons.found), doubloons.total);
  return `Doubloons: ${found} of ${doubloons.total}`;
}

export function describeChallenge(challenge: PublicChallenge): ChallengePicture {
  const [first = 0, second = 0] = challenge.operands;
  switch (challenge.operation) {
    case 'COUNT':
      return {
        question: PLAY_COPY.askCount,
        spoken: `Count the coins in the chest lock.`,
        groups: [{ count: first, takenAway: false }],
        join: null,
      };
    case 'ADD':
      return {
        question: PLAY_COPY.askAdd,
        spoken: `${coins(first)} and ${coins(second)} more.`,
        groups: [
          { count: first, takenAway: false },
          { count: second, takenAway: false },
        ],
        join: '+',
      };
    case 'SUBTRACT':
      return {
        question: PLAY_COPY.askSubtract,
        spoken: `${coins(first)}. Take away ${coins(second)}.`,
        groups: [
          { count: first - second, takenAway: false },
          { count: second, takenAway: true },
        ],
        join: null,
      };
    case 'MULTIPLY':
      return {
        question: PLAY_COPY.askMultiply,
        spoken: `${first} piles with ${coins(second)} in each pile.`,
        groups: Array.from({ length: first }, () => ({ count: second, takenAway: false })),
        join: null,
      };
  }
}

/**
 * Strategy hints, one more each time the child asks. They teach how to find
 * the answer and never say it: they are built from the operation alone.
 */
export const HINTS: Record<PublicChallenge['operation'], readonly string[]> = {
  COUNT: ['Touch each coin and count out loud.', 'Count slowly. Say one number for each coin.'],
  ADD: [
    'Count the first pile of coins.',
    'Now keep counting with the second pile. Do not start again at one!',
  ],
  SUBTRACT: [
    'Count only the shiny coins. The faded ones were taken away.',
    'Start at the first coin and count each shiny one once.',
  ],
  MULTIPLY: [
    'Every pile has the same number of coins. Count one pile.',
    'Count by that number for each pile: skip count, one pile at a time.',
  ],
};

export function hintsFor(challenge: PublicChallenge, level: number): readonly string[] {
  return HINTS[challenge.operation].slice(0, Math.max(0, level));
}

export const MAX_HINT_LEVEL = 2;

/**
 * LAI-AI-22: the hint ladder for one issued challenge. A bank question's reviewed hints (from
 * the server, already checked never to say the answer) replace the authored strategy hints;
 * without them the ladder is exactly `HINTS` for the operation, as before.
 */
export function hintLadder(issued: IssuedChallenge): readonly string[] {
  const bank = issued.hints ?? [];
  return bank.length > 0 ? bank : HINTS[issued.challenge.operation];
}

/** The hints opened so far: one more each time the child asks, never more than the ladder. */
export function openedHints(issued: IssuedChallenge, level: number): readonly string[] {
  return hintLadder(issued).slice(0, Math.max(0, level));
}
export const MAX_TYPED_ANSWER = 100;

/** A typed answer as the API accepts it: a whole number 0 to 100, or null. Not a judgement. */
export function parseTypedAnswer(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value <= MAX_TYPED_ANSWER ? value : null;
}

// --- Rewards --------------------------------------------------------------------------------

/**
 * Whether to show the reward reveal for `outcome`: only for an answer this
 * panel just submitted, only when the server said correct, and only once per
 * attempt. A replayed answer has no outcome (the server refuses it with a
 * 409), and state re-read on a later visit never carries one.
 */
export function shouldCelebrate(
  outcome: AnswerOutcome | null,
  submittedAttemptId: string | null,
  celebrated: ReadonlySet<string>,
): outcome is AnswerOutcome {
  return (
    outcome !== null &&
    outcome.correct &&
    outcome.attemptId === submittedAttemptId &&
    !celebrated.has(outcome.attemptId)
  );
}

/** Quests the server says this answer finished, with their titles from the server's quest list. */
export function completedQuests(
  outcome: AnswerOutcome,
  quests: readonly QuestEntry[],
): QuestEntry[] {
  const finished = new Set(
    outcome.questUpdates.filter((u) => u.justCompleted).map((u) => u.questId),
  );
  return quests.filter((quest) => finished.has(quest.questId));
}

// --- Quests ---------------------------------------------------------------------------------

export function questStatusLabel(status: QuestEntry['status']): string {
  if (status === 'COMPLETED') return PLAY_COPY.questDone;
  if (status === 'ACTIVE') return PLAY_COPY.questDoing;
  return PLAY_COPY.questNew;
}

// --- Objective and hints (TR-12) ------------------------------------------------------------

/**
 * What the child is working on, from the server's quest state only:
 * - `start`: a quest is on offer and none is active, so the giver is the goal;
 * - `progress`: the active quest's required objectives, done of total;
 * - `done`: every quest here is complete.
 */
export type QuestObjective =
  | { kind: 'start'; giver: string }
  | { kind: 'progress'; title: string; giver: string; done: number; total: number }
  | { kind: 'done'; title: string };

export function questObjective(
  quests: readonly QuestEntry[],
  giverName: (npcId: string | null) => string,
): QuestObjective | null {
  const active = quests.find((quest) => quest.status === 'ACTIVE');
  if (active) {
    // The current stage when the server names one (TR-14: "Find Pip's treasures: 2 of 4", then
    // "Bring the treasure back to Pip"); the whole quest otherwise.
    const stage = active.stages.find((candidate) => candidate.id === active.currentStageId);
    const required = (stage ? [stage] : active.stages).flatMap((each) =>
      each.objectives.filter((objective) => !objective.optional),
    );
    return {
      kind: 'progress',
      title: stage?.title || active.title,
      giver: giverName(active.giverNpcId),
      done: required.filter((objective) => objective.complete).length,
      total: required.length,
    };
  }
  const offered = quests.find((quest) => quest.status === 'AVAILABLE');
  if (offered) return { kind: 'start', giver: giverName(offered.giverNpcId) };
  const finished = quests.find((quest) => quest.status === 'COMPLETED');
  return finished ? { kind: 'done', title: finished.title } : null;
}

/** The HUD cue for an objective: one short line, readable aloud, no em dashes. */
export function objectiveCue(objective: QuestObjective): string {
  switch (objective.kind) {
    case 'start':
      return `Talk to ${objective.giver} to start an adventure`;
    case 'progress':
      return objective.total > 1
        ? `${objective.title}: ${objective.done} of ${objective.total}`
        : objective.title;
    case 'done':
      return `${objective.title}: all done!`;
  }
}

/**
 * The next thing to try, only when the child asks (the Hint button), so free
 * exploring is never interrupted. Points at what the world already shows: a
 * closed chest has a gold star over it.
 */
export function nextStepHint(
  objective: QuestObjective | null,
  chests: readonly ChestState[],
  areaStep: AreaStep | null = null,
  regionId: string | null = null,
): string {
  // Firepeak P0 (#100): in a 3D Area whose quest runs on puzzles (not chests), point at the next
  // puzzle and the thing to walk to, never "walk back" to a giver who has nothing new to say.
  // A chest still waiting keeps its own clue (Treasure Cove).
  const chestWaiting = chests.some((chest) => !chest.isOpen && chest.lockReason !== 'PROGRESS');
  if (areaStep && objective?.kind !== 'done' && !chestWaiting) return areaStepHint(areaStep);
  if (objective === null)
    return 'Look around and walk up to things. A button shows what you can do.';
  switch (objective.kind) {
    case 'start':
      return `Walk up to ${objective.giver}. When the Talk button shows, use it.`;
    case 'progress': {
      // The first encounter not done yet, in the server's order; its clue says where (TR-14).
      const next = chests.find((chest) => !chest.isOpen && chest.lockReason !== 'PROGRESS');
      if (next?.clue) return next.clue;
      if (next && next.challengeAvailable) {
        return 'Look for a treasure chest with a gold star over it. Walk close and use Open.';
      }
      return `Walk back to ${objective.giver} and talk. There may be news!`;
    }
    case 'done': {
      // TR-17, TR-20: once the quest is complete the spyglass at Lookout Point is the next thing.
      const spyglass = chests.find((chest) => chest.presentation === 'REPLAY');
      if (spyglass && spyglass.lockReason === null && spyglass.challengeAvailable) {
        return PLAY_COPY.lookoutHint;
      }
      return (regionId ? AREA_DONE_HINTS[regionId] : undefined) ?? COVE_DONE_HINT;
    }
  }
}

const COVE_DONE_HINT = 'You did it! Explore the cove as long as you like.';

/**
 * The "all done" hint for an Area that is not a cove (LAI-NAV-03), keyed by region id. An Area
 * not listed keeps the Treasure Cove line.
 */
const AREA_DONE_HINTS: Readonly<Record<string, string>> = {
  'firepeak-volcano': 'You did it! Explore the volcano as long as you like.',
  'firepeak-heart': 'You did it! The mountain glows again. Explore as long as you like.',
  'north-pole-village': 'You did it! Explore the North Pole as long as you like.',
};

/** The next 3D Area puzzle to do and what to walk up to for it (Firepeak P0 #100). */
export interface AreaStep {
  puzzleId: string;
  title: string;
  /** The label of the first thing the puzzle uses ("Explorer's map", "Lava stone A"), if any. */
  where: string | null;
  /**
   * GitHub #221: the entity to mark in the world: the one `where` names, else the puzzle's
   * first entity. `null` for a puzzle with no entity.
   */
  entityId: string | null;
}

/**
 * The first puzzle, in the server's order, that is neither solved nor locked: what the child can
 * do next. `null` once every puzzle is solved (or the Area has none).
 */
export function nextAreaStep(
  puzzles: readonly PuzzleState[],
  labelOf: (entityId: string) => string | null,
): AreaStep | null {
  const next = puzzles.find((puzzle) => !puzzle.solved && !puzzle.locked);
  if (!next) return null;
  const labelled = next.entityIds.find((id) => {
    const label = labelOf(id);
    return Boolean(label && label.trim());
  });
  return {
    puzzleId: next.puzzleId,
    title: next.title,
    where: labelled ? labelOf(labelled) : null,
    entityId: labelled ?? next.entityIds[0] ?? null,
  };
}

/** One or two short sentences, readable aloud, no em dashes. */
export function areaStepHint(step: AreaStep): string {
  return step.where
    ? `Next: ${step.title}. Look for the ${step.where.toLowerCase()}. Walk up to it and press the button that shows.`
    : `Next: ${step.title}. Walk up to the glowing things and press the button that shows.`;
}

// --- Errors ---------------------------------------------------------------------------------

/** What to tell the child about a failure, or null for one that needs no words. */
export function playErrorMessage(error: ApiError | null): string | null {
  if (!error) return null;
  switch (error.kind) {
    case 'aborted':
      return null;
    case 'unauthenticated':
      return PLAY_COPY.errorSignIn;
    case 'forbidden':
      // Signed in, so never "sign in again": either the account is not set up yet, or not allowed.
      return error.code === 'account_setup_failed' || error.code === 'account_not_provisioned'
        ? PLAY_COPY.errorAccountSetup
        : PLAY_COPY.errorNotAllowed;
    case 'not_found':
      return PLAY_COPY.errorNotHere;
    case 'conflict':
      if (error.code === 'chest_already_open') return PLAY_COPY.chestOpen;
      if (error.code === 'session_not_open') return PLAY_COPY.errorSessionEnded;
      if (error.code === 'content_unavailable' || error.code === 'quest_unavailable')
        return PLAY_COPY.chestNotReady;
      // attempt_already_answered: the view re-reads the truth; nothing new to say.
      return null;
    default:
      return PLAY_COPY.errorTryAgain;
  }
}

/**
 * Keys the first-person controls act on (`pointerControls.ts`): movement,
 * and `E`/`Enter` to interact. Inside a panel their keydown is kept from
 * reaching the window, so typing or pressing a button never walks the child
 * away or re-opens what they are looking at. A button's own Enter or Space
 * still clicks it: stopping propagation does not cancel that default.
 */
export const CONTROL_KEYS = new Set([
  'w',
  'a',
  's',
  'd',
  'e',
  'arrowup',
  'arrowdown',
  'arrowleft',
  'arrowright',
  ' ',
  'enter',
]);

/** What to tell the child when an Adventure could not begin (ADR-041). */
export function launchErrorMessage(error: ApiError | null): string | null {
  if (!error) return null;
  if (error.kind === 'conflict' || error.kind === 'not_found') {
    return PLAY_COPY.launchUnavailable;
  }
  return playErrorMessage(error);
}
