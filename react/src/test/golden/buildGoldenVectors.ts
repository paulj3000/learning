import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getNextStepId } from '../../features/adventures/engine/transitions';
import { getHintText, nextHintLevel } from '../../features/adventures/engine/hints';
import { validateStepAnswer, type StepAnswer } from '../../features/adventures/engine/validators';
import { decideSubmission, isStepAnswer } from '../../features/adventures/engine/submission';
import type {
  AdventureDefinition,
  AdventureStep,
  Correctness,
} from '../../features/adventures/engine/types';
import type { AgeBandValue } from '../../features/child-profile/constants';
import { reachableAdventures } from '../../features/director/reachability';
import { rankAdventures } from '../../features/director/select';
import type { DirectorContext } from '../../features/director/types';
import { nextSkillProgressCounts } from '../../features/mastery/counters';
import { computeErrorPattern } from '../../features/mastery/errorPattern';
import { applyReviewDecay, computeSkillStatus } from '../../features/mastery/status';
import type { SkillProgressCounts, SkillStatus } from '../../features/mastery/types';
import { advanceQuest, startQuest } from '../../features/quests/quest';
import { evaluateQuestCondition, isObjectiveComplete } from '../../features/quests/objectives';
import type {
  QuestCondition,
  QuestContext,
  QuestDefinition,
  QuestObjective,
  QuestState,
} from '../../features/quests/types';
import {
  chooseAnswerCorrect,
  observeSolved,
  orderSequenceCorrect,
  platformsSolved,
  simulateValves,
  solveValves,
  type ChoiceVariant,
  type OrderVariant,
  type Slot,
  type Stone,
  type Valve,
} from '../../features/region-play/areaPuzzles';
import { resolveRewards, rewardedItemIds } from '../../features/rewards/rewardTable';
import type { RewardTable, RewardTrigger } from '../../features/rewards/types';
import { isWorldUnlocked } from '../../features/worlds/travel';
import {
  claimsLearningJudgment,
  containsUrl,
  authoredCopyRequestsPersonalInformation,
  foldDisguises,
  requestsPersonalInformation,
} from '../../lib/ai/contentSafety';
import { FALLBACK_TURNS } from '../../features/companion/fallback';
import { MAX_SPOKEN_LENGTH_BY_AGE_BAND } from '../../features/companion/limits';
import {
  normalizeEmotion,
  validateCompanionTurn,
  type CompanionTurnValidationContext,
} from '../../features/companion/schema';
import { allowedVocabularyForSkill } from '../../features/tutor/content/vocabulary';
import {
  buildTutorContext,
  isTutorableSkill,
  type TutorContextInput,
} from '../../features/tutor/context';
import { FALLBACK_TUTOR_TURNS, TUTOR_REDIRECT_TURN } from '../../features/tutor/fallback';
import { disallowedCurriculumTerms, validateTutorTurn } from '../../features/tutor/schema';
import { strategyForHintLevel } from '../../features/tutor/strategy';
import type { TutorContext } from '../../features/tutor/types';
import { SKILLS } from '../../features/curriculum/content/index';
import { WORLD_DEFINITIONS } from '../../features/worlds/worlds';

/**
 * Golden vectors (LAI-0303, ADR-019 sub-decision 8): representative and edge inputs for the
 * deterministic rules Python takes over in Phase 6, with the outputs the current TypeScript
 * produces. Only inputs are authored here; every `expected` value comes from running the real
 * function, so a vector can never assert a rule the code does not have.
 *
 * File format (`schemaVersion` 1), one file per suite under `tests/golden/`:
 * - `functions.<tsName>.python`: the Python name the roadmap gives the port.
 * - `functions.<tsName>.args`: the argument names, in TypeScript call order. Each case's
 *   `input` is an object with exactly those keys.
 * - each case has `expected` (the JSON-normalised result: an `undefined` property is absent)
 *   or `throws: true` (a rejected input; messages are not part of the contract).
 * - `notes`: behaviour a port must reproduce that no document specifies, so it is visible.
 *
 * `npm run golden:generate` writes the files; `goldenVectors.test.ts` fails when they are
 * stale. The `director-content` suite runs against the shipped content and records the content
 * export's digest, so it changes whenever content does.
 */

export const GOLDEN_SCHEMA_VERSION = 1;
export const GOLDEN_DIR = 'tests/golden';

interface CaseInput<I> {
  name: string;
  input: I;
}

interface FunctionVectors {
  python: string;
  args: string[];
  cases: Array<{ name: string; input: unknown; expected?: unknown; throws?: true }>;
}

export interface GoldenSuite {
  schemaVersion: number;
  suite: string;
  description: string;
  sources: string[];
  contentDigest?: string;
  notes: string[];
  functions: Record<string, FunctionVectors>;
}

/** JSON-normalised, so the file and an in-memory comparison agree on `undefined`. */
function normalise(value: unknown): unknown {
  return value === undefined ? null : JSON.parse(JSON.stringify(value));
}

function vectors<I extends object>(
  python: string,
  args: (keyof I & string)[],
  cases: CaseInput<I>[],
  run: (input: I) => unknown,
): FunctionVectors {
  const names = new Set<string>();
  return {
    python,
    args,
    cases: cases.map(({ name, input }) => {
      if (names.has(name)) throw new Error(`duplicate golden case name "${name}"`);
      names.add(name);
      try {
        return { name, input: normalise(input), expected: normalise(run(input)) };
      } catch {
        return { name, input: normalise(input), throws: true as const };
      }
    }),
  };
}

// ---------------------------------------------------------------------------------------------
// Adventure engine: validateStepAnswer, getNextStepId, nextHintLevel (LAI-0601)

function step(
  id: string,
  presentation: AdventureStep['presentation'],
  transitions: AdventureStep['transitions'] = [],
): AdventureStep {
  const types: Record<AdventureStep['presentation']['kind'], AdventureStep['type']> = {
    narrative: 'NARRATIVE',
    'number-input': 'NUMBER_INPUT',
    choice: 'CHOICE',
    ordering: 'ORDERING',
    matching: 'MATCHING',
    'short-response': 'SHORT_RESPONSE',
    'creative-choice': 'CREATIVE_CHOICE',
    reflection: 'REFLECTION',
    'world-change': 'WORLD_CHANGE',
    complete: 'COMPLETE',
  };
  return {
    id,
    type: types[presentation.kind],
    objectiveIds: [],
    presentation,
    transitions,
    fallback: { text: 'fallback' },
  };
}

const OPTIONS = [
  { id: 'a', label: 'A' },
  { id: 'b', label: 'B' },
  { id: 'c', label: 'C' },
];
const NUMBER = step('count', { kind: 'number-input', prompt: 'How many?', correctValue: 4 });
const ZERO = step('zero', { kind: 'number-input', prompt: 'How many?', correctValue: 0 });
const CHOICE = step('pick', {
  kind: 'choice',
  prompt: 'Pick',
  options: OPTIONS,
  correctOptionId: 'b',
});
const ORDERING = step('order', {
  kind: 'ordering',
  prompt: 'Order',
  items: OPTIONS,
  correctOrder: ['a', 'b', 'c'],
});
const MATCHING = step('match', {
  kind: 'matching',
  prompt: 'Match',
  pairs: [
    { leftId: 'cat', rightId: 'meow' },
    { leftId: 'dog', rightId: 'woof' },
  ],
});
const SHORT = step('short', {
  kind: 'short-response',
  prompt: 'Why?',
  options: OPTIONS,
  acceptedOptionIds: ['a', 'c'],
});
const CREATIVE = step('create', { kind: 'creative-choice', prompt: 'Choose', options: OPTIONS });
const REFLECTION = step('reflect', { kind: 'reflection', prompt: 'How did it feel?' });
const NARRATIVE = step('story', { kind: 'narrative', speaker: 'Chatty', text: 'Hello' });
const WORLD_CHANGE = step('change', {
  kind: 'world-change',
  text: 'The bridge is fixed',
  payload: { changeType: 'REPAIR', changeKey: 'bridge', locationSlug: 'bay' },
});
const COMPLETE = step('done', { kind: 'complete', text: 'Well done' });

type AnswerInput = { step: AdventureStep; answer: StepAnswer };

const ANSWER_CASES: CaseInput<AnswerInput>[] = [
  { name: 'number: correct', input: { step: NUMBER, answer: { kind: 'number-input', value: 4 } } },
  {
    name: 'number: incorrect',
    input: { step: NUMBER, answer: { kind: 'number-input', value: 5 } },
  },
  {
    name: 'number: off by one below',
    input: { step: NUMBER, answer: { kind: 'number-input', value: 3 } },
  },
  {
    name: 'number: negative',
    input: { step: NUMBER, answer: { kind: 'number-input', value: -4 } },
  },
  {
    name: 'number: fractional near miss',
    input: { step: NUMBER, answer: { kind: 'number-input', value: 4.5 } },
  },
  {
    name: 'number: zero is a valid correct value',
    input: { step: ZERO, answer: { kind: 'number-input', value: 0 } },
  },
  { name: 'choice: correct', input: { step: CHOICE, answer: { kind: 'choice', optionId: 'b' } } },
  { name: 'choice: incorrect', input: { step: CHOICE, answer: { kind: 'choice', optionId: 'a' } } },
  {
    name: 'choice: unknown option id',
    input: { step: CHOICE, answer: { kind: 'choice', optionId: 'zzz' } },
  },
  {
    name: 'ordering: correct',
    input: { step: ORDERING, answer: { kind: 'ordering', order: ['a', 'b', 'c'] } },
  },
  {
    name: 'ordering: wrong order',
    input: { step: ORDERING, answer: { kind: 'ordering', order: ['b', 'a', 'c'] } },
  },
  {
    name: 'ordering: too short',
    input: { step: ORDERING, answer: { kind: 'ordering', order: ['a', 'b'] } },
  },
  {
    name: 'ordering: too long',
    input: { step: ORDERING, answer: { kind: 'ordering', order: ['a', 'b', 'c', 'c'] } },
  },
  { name: 'ordering: empty', input: { step: ORDERING, answer: { kind: 'ordering', order: [] } } },
  {
    name: 'matching: all pairs correct',
    input: {
      step: MATCHING,
      answer: {
        kind: 'matching',
        pairs: [
          { leftId: 'cat', rightId: 'meow' },
          { leftId: 'dog', rightId: 'woof' },
        ],
      },
    },
  },
  {
    name: 'matching: all pairs correct in another order',
    input: {
      step: MATCHING,
      answer: {
        kind: 'matching',
        pairs: [
          { leftId: 'dog', rightId: 'woof' },
          { leftId: 'cat', rightId: 'meow' },
        ],
      },
    },
  },
  {
    name: 'matching: one of two correct is partial',
    input: {
      step: MATCHING,
      answer: {
        kind: 'matching',
        pairs: [
          { leftId: 'cat', rightId: 'meow' },
          { leftId: 'dog', rightId: 'meow' },
        ],
      },
    },
  },
  {
    name: 'matching: none correct',
    input: {
      step: MATCHING,
      answer: {
        kind: 'matching',
        pairs: [
          { leftId: 'cat', rightId: 'woof' },
          { leftId: 'dog', rightId: 'meow' },
        ],
      },
    },
  },
  {
    name: 'matching: one correct pair but too few pairs is partial',
    input: {
      step: MATCHING,
      answer: { kind: 'matching', pairs: [{ leftId: 'cat', rightId: 'meow' }] },
    },
  },
  {
    name: 'matching: no pairs',
    input: { step: MATCHING, answer: { kind: 'matching', pairs: [] } },
  },
  {
    name: 'matching: the same correct pair twice counts as correct',
    input: {
      step: MATCHING,
      answer: {
        kind: 'matching',
        pairs: [
          { leftId: 'cat', rightId: 'meow' },
          { leftId: 'cat', rightId: 'meow' },
        ],
      },
    },
  },
  {
    name: 'matching: an unknown left id with no right id counts as a match (undefined === undefined)',
    input: {
      step: {
        ...MATCHING,
        presentation: {
          kind: 'matching',
          prompt: 'Match',
          pairs: [{ leftId: 'cat', rightId: 'meow' }],
        },
      },
      answer: { kind: 'matching', pairs: [{ leftId: 'ghost' } as never] },
    },
  },
  {
    name: 'invalid: a null matching pair',
    input: { step: MATCHING, answer: { kind: 'matching', pairs: [null as never] } },
  },
  {
    name: 'number: true is not 1',
    input: {
      step: step('one', { kind: 'number-input', prompt: 'How many?', correctValue: 1 }),
      answer: { kind: 'number-input', value: true as never },
    },
  },
  {
    name: 'short response: first accepted option',
    input: { step: SHORT, answer: { kind: 'short-response', optionId: 'a' } },
  },
  {
    name: 'short response: second accepted option',
    input: { step: SHORT, answer: { kind: 'short-response', optionId: 'c' } },
  },
  {
    name: 'short response: not accepted',
    input: { step: SHORT, answer: { kind: 'short-response', optionId: 'b' } },
  },
  {
    name: 'creative choice: never graded',
    input: { step: CREATIVE, answer: { kind: 'creative-choice', optionId: 'a' } },
  },
  { name: 'reflection: never graded', input: { step: REFLECTION, answer: { kind: 'reflection' } } },
  { name: 'narrative: never graded', input: { step: NARRATIVE, answer: { kind: 'narrative' } } },
  {
    name: 'world change: never graded',
    input: { step: WORLD_CHANGE, answer: { kind: 'world-change' } },
  },
  { name: 'complete: never graded', input: { step: COMPLETE, answer: { kind: 'narrative' } } },
  {
    name: 'reflection: any answer kind is not graded',
    input: { step: REFLECTION, answer: { kind: 'choice', optionId: 'a' } },
  },
  {
    name: 'invalid: choice answer to a number step',
    input: { step: NUMBER, answer: { kind: 'choice', optionId: 'a' } },
  },
  {
    name: 'invalid: number answer to an ordering step',
    input: { step: ORDERING, answer: { kind: 'number-input', value: 1 } },
  },
  {
    name: 'invalid: narrative answer to a creative step',
    input: { step: CREATIVE, answer: { kind: 'narrative' } },
  },
];

type TransitionInput = { step: AdventureStep; correctness: Correctness };
const BRANCHING = step('branch', CHOICE.presentation, [
  { when: 'correct', nextStepId: 'celebrate' },
  { when: 'incorrect', nextStepId: 'hint' },
  { when: 'always', nextStepId: 'continue' },
]);
const ALWAYS_FIRST = step('always-first', CHOICE.presentation, [
  { when: 'always', nextStepId: 'continue' },
  { when: 'correct', nextStepId: 'celebrate' },
]);
const NO_FALLBACK = step('no-fallback', CHOICE.presentation, [
  { when: 'correct', nextStepId: 'celebrate' },
]);
const DUPLICATE_RULES = step('duplicate', CHOICE.presentation, [
  { when: 'correct', nextStepId: 'first' },
  { when: 'correct', nextStepId: 'second' },
]);

const TRANSITION_CASES: CaseInput<TransitionInput>[] = [
  { name: 'correct takes its specific rule', input: { step: BRANCHING, correctness: 'correct' } },
  {
    name: 'incorrect takes its specific rule',
    input: { step: BRANCHING, correctness: 'incorrect' },
  },
  {
    name: 'partial with no rule falls back to always',
    input: { step: BRANCHING, correctness: 'partial' },
  },
  {
    name: 'not_applicable falls back to always',
    input: { step: BRANCHING, correctness: 'not_applicable' },
  },
  {
    name: 'a specific rule wins over an earlier always',
    input: { step: ALWAYS_FIRST, correctness: 'correct' },
  },
  {
    name: 'the first of two matching rules wins',
    input: { step: DUPLICATE_RULES, correctness: 'correct' },
  },
  {
    name: 'invalid: no rule and no always fallback',
    input: { step: NO_FALLBACK, correctness: 'incorrect' },
  },
  {
    name: 'invalid: a step with no transitions',
    input: { step: COMPLETE, correctness: 'not_applicable' },
  },
];

const HINT_CASES: CaseInput<{ currentLevel: number }>[] = [0, 1, 2, 3, 4, 5, 6, 99, -1].map(
  (currentLevel) => ({
    name:
      currentLevel > 5
        ? `above the ladder (${currentLevel}) clamps to 5`
        : currentLevel < 0
          ? `negative level ${currentLevel}`
          : `level ${currentLevel}`,
    input: { currentLevel },
  }),
);

const HINTED = step('hinted', { kind: 'number-input', prompt: 'How many?', correctValue: 4 }, [
  { when: 'correct', nextStepId: 'celebrate' },
  { when: 'incorrect', nextStepId: 'explain' },
  { when: 'partial', nextStepId: 'explain' },
]);
HINTED.hintPolicy = { ladder: ['One', 'Two', 'Three', 'Four', 'Five'] };
const HINTED_MATCHING: AdventureStep = {
  ...step('hinted-match', MATCHING.presentation, [{ when: 'always', nextStepId: 'next' }]),
  hintPolicy: { ladder: ['One'] },
};
const UNHINTED = step('unhinted', NUMBER.presentation, [
  { when: 'correct', nextStepId: 'celebrate' },
  { when: 'incorrect', nextStepId: 'explain' },
]);
const STORY_STEP = step('story-step', NARRATIVE.presentation, [
  { when: 'always', nextStepId: 'next' },
]);

const LADDER_STEP: AdventureStep = {
  ...HINTED,
  hintPolicy: { ladder: ['Look again', 'Count the planks'] },
};
const EMPTY_LADDER: AdventureStep = { ...HINTED, hintPolicy: { ladder: [] } };
const HINT_TEXT_CASES: CaseInput<{ step: AdventureStep; level: number }>[] = [
  { name: 'level 0 shows no hint', input: { step: LADDER_STEP, level: 0 } },
  { name: 'level 1 is the first line', input: { step: LADDER_STEP, level: 1 } },
  { name: 'a level above the ladder shows its last line', input: { step: LADDER_STEP, level: 5 } },
  { name: 'a step without a hint policy shows none', input: { step: UNHINTED, level: 2 } },
  { name: 'an empty ladder shows none', input: { step: EMPTY_LADDER, level: 1 } },
  { name: 'a fractional level indexes nothing', input: { step: LADDER_STEP, level: 1.5 } },
  { name: 'a negative level shows none', input: { step: LADDER_STEP, level: -1 } },
];

type SubmissionInput = { step: AdventureStep; answer: StepAnswer; hintLevel: number };
const SUBMISSION_CASES: CaseInput<SubmissionInput>[] = [
  {
    name: 'correct advances with the support level unchanged',
    input: { step: HINTED, answer: { kind: 'number-input', value: 4 }, hintLevel: 2 },
  },
  {
    name: 'incorrect on a hinted step retries and escalates the hint',
    input: { step: HINTED, answer: { kind: 'number-input', value: 1 }, hintLevel: 0 },
  },
  {
    name: 'partial on a hinted step retries too',
    input: {
      step: HINTED_MATCHING,
      answer: {
        kind: 'matching',
        pairs: [
          { leftId: 'cat', rightId: 'meow' },
          { leftId: 'dog', rightId: 'meow' },
        ],
      },
      hintLevel: 1,
    },
  },
  {
    name: 'incorrect at level 4 reaches guided completion and advances as correct',
    input: { step: HINTED, answer: { kind: 'number-input', value: 1 }, hintLevel: 4 },
  },
  {
    name: 'incorrect at level 5 stays at guided completion and advances as correct',
    input: { step: HINTED, answer: { kind: 'number-input', value: 1 }, hintLevel: 5 },
  },
  {
    name: 'incorrect on a step without hints advances on the incorrect transition',
    input: { step: UNHINTED, answer: { kind: 'number-input', value: 1 }, hintLevel: 0 },
  },
  {
    name: 'a narrative step advances as not_applicable',
    input: { step: STORY_STEP, answer: { kind: 'narrative' }, hintLevel: 0 },
  },
  {
    name: 'an empty hint policy still counts as a hinted step',
    input: {
      step: { ...UNHINTED, hintPolicy: {} as never },
      answer: { kind: 'number-input', value: 1 },
      hintLevel: 0,
    },
  },
  {
    name: 'a negative hint level escalates to 0 and retries',
    input: { step: HINTED, answer: { kind: 'number-input', value: 1 }, hintLevel: -1 },
  },
  {
    name: 'invalid: an answer kind that does not match the step',
    input: { step: HINTED, answer: { kind: 'choice', optionId: 'a' }, hintLevel: 0 },
  },
  {
    name: 'invalid: an incorrect answer with no transition for it and no always fallback',
    input: { step: NO_FALLBACK, answer: { kind: 'choice', optionId: 'zzz' }, hintLevel: 0 },
  },
];

const SHAPE_CASES: CaseInput<{ value: unknown }>[] = [
  { name: 'number answer', input: { value: { kind: 'number-input', value: 3 } } },
  {
    name: 'number answer with a string value',
    input: { value: { kind: 'number-input', value: '3' } },
  },
  {
    name: 'number answer with a boolean value',
    input: { value: { kind: 'number-input', value: true } },
  },
  { name: 'choice answer', input: { value: { kind: 'choice', optionId: 'a' } } },
  { name: 'choice answer without an option id', input: { value: { kind: 'choice' } } },
  {
    name: 'short response with a numeric option id',
    input: { value: { kind: 'short-response', optionId: 3 } },
  },
  { name: 'creative choice answer', input: { value: { kind: 'creative-choice', optionId: 'a' } } },
  { name: 'ordering answer', input: { value: { kind: 'ordering', order: ['a', 'b'] } } },
  {
    name: 'ordering answer whose order is not a list',
    input: { value: { kind: 'ordering', order: 'ab' } },
  },
  {
    name: 'ordering items are not checked here',
    input: { value: { kind: 'ordering', order: [1, null] } },
  },
  { name: 'matching answer', input: { value: { kind: 'matching', pairs: [] } } },
  {
    name: 'reflection, narrative and world change need nothing else',
    input: { value: { kind: 'world-change', extra: 1 } },
  },
  { name: 'complete is not a submittable kind', input: { value: { kind: 'complete' } } },
  { name: 'unknown kind', input: { value: { kind: 'hologram' } } },
  { name: 'no kind', input: { value: { optionId: 'a' } } },
  { name: 'not an object', input: { value: 'choice' } },
  { name: 'null', input: { value: null } },
];

function adventureEngineSuite(): GoldenSuite {
  return {
    schemaVersion: GOLDEN_SCHEMA_VERSION,
    suite: 'adventure-engine',
    description: 'Answer evaluation, step transitions and the hint ladder.',
    sources: [
      'react/src/features/adventures/engine/submission.ts',
      'react/src/features/adventures/engine/validators.ts',
      'react/src/features/adventures/engine/transitions.ts',
      'react/src/features/adventures/engine/hints.ts',
    ],
    notes: [
      'validateStepAnswer: a matching answer that repeats one correct pair as many times as there are pairs counts as correct, because only the length and each pair are checked. No document says whether that is intended.',
      'validateStepAnswer: number answers compare with exact equality; no tolerance is specified.',
      'validateStepAnswer: JavaScript semantics a port must keep: a missing map key and a missing property are both undefined and equal (a malformed matching pair can match), a null pair throws, and true is not 1.',
      'decideSubmission: any hintPolicy object, even an empty one, makes a step hinted (JavaScript truthiness).',
      'validateStepAnswer: reflection, narrative, world-change and complete steps return not_applicable for any answer kind; only gradable steps reject a mismatched kind.',
      'nextHintLevel: inputs are not validated; a negative level returns level + 1, and fractional levels are not rejected.',
      "decideSubmission: the client supplies hintLevel in the Amplify contract, so escalating from 4 reaches guided completion and advances an incorrect answer as correct. The Django endpoint keeps the server's own hint level instead (LAI-0601).",
      'isStepAnswer: a shallow shape check; `complete` is not a submittable kind, list items are not checked, and a boolean is not a number.',
    ],
    functions: {
      validateStepAnswer: vectors(
        'validate_step_answer',
        ['step', 'answer'],
        ANSWER_CASES,
        ({ step: s, answer }) => validateStepAnswer(s, answer),
      ),
      getNextStepId: vectors(
        'next_step_id',
        ['step', 'correctness'],
        TRANSITION_CASES,
        ({ step: s, correctness }) => getNextStepId(s, correctness),
      ),
      nextHintLevel: vectors('next_hint_level', ['currentLevel'], HINT_CASES, ({ currentLevel }) =>
        nextHintLevel(currentLevel),
      ),
      decideSubmission: vectors(
        'decide_submission',
        ['step', 'answer', 'hintLevel'],
        SUBMISSION_CASES,
        ({ step: s, answer, hintLevel }) => decideSubmission(s, answer, hintLevel),
      ),
      isStepAnswer: vectors('is_step_answer', ['value'], SHAPE_CASES, ({ value }) =>
        isStepAnswer(value),
      ),
      getHintText: vectors('hint_text', ['step', 'level'], HINT_TEXT_CASES, ({ step: s, level }) =>
        getHintText(s, level),
      ),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Rewards: resolveRewards, rewardedItemIds (LAI-0604)

const REWARD_TABLE: RewardTable = [
  {
    id: 'bridge-shell',
    trigger: { type: 'ADVENTURE_COMPLETED', templateSlug: 'bridge' },
    itemIds: ['shell'],
    message: 'A shell',
  },
  {
    id: 'bridge-flag',
    trigger: { type: 'ADVENTURE_COMPLETED', templateSlug: 'bridge' },
    itemIds: ['flag', 'shell'],
    message: 'A flag',
  },
  {
    id: 'story-book',
    trigger: { type: 'STORY_COMPLETED', storySlug: 'ember' },
    itemIds: ['book'],
    message: 'A book',
  },
  {
    id: 'quest-map',
    trigger: { type: 'QUEST_COMPLETED', questId: 'repair' },
    itemIds: ['map'],
    message: 'A map',
  },
  {
    id: 'change-lamp',
    trigger: { type: 'WORLD_CHANGE', changeKey: 'lighthouse-lit' },
    itemIds: ['lamp'],
    message: 'A lamp',
  },
  {
    id: 'pip-friend',
    trigger: { type: 'NPC_RELATIONSHIP', npcId: 'pip', level: 'FRIEND' },
    itemIds: ['badge'],
    message: 'A badge',
  },
  {
    id: 'discover-fossil',
    trigger: { type: 'DISCOVERY', discoveryKey: 'fossil' },
    itemIds: ['fossil'],
    message: 'A fossil',
  },
  {
    id: 'empty-grant',
    trigger: { type: 'DISCOVERY', discoveryKey: 'nothing' },
    itemIds: [],
    message: 'Well done',
  },
];

const REWARD_CASES: CaseInput<{ table: RewardTable; trigger: RewardTrigger }>[] = [
  {
    name: 'two rules match one adventure, in authored order',
    input: {
      table: REWARD_TABLE,
      trigger: { type: 'ADVENTURE_COMPLETED', templateSlug: 'bridge' },
    },
  },
  {
    name: 'story completed',
    input: { table: REWARD_TABLE, trigger: { type: 'STORY_COMPLETED', storySlug: 'ember' } },
  },
  {
    name: 'quest completed',
    input: { table: REWARD_TABLE, trigger: { type: 'QUEST_COMPLETED', questId: 'repair' } },
  },
  {
    name: 'world change',
    input: { table: REWARD_TABLE, trigger: { type: 'WORLD_CHANGE', changeKey: 'lighthouse-lit' } },
  },
  {
    name: 'relationship at the exact level',
    input: {
      table: REWARD_TABLE,
      trigger: { type: 'NPC_RELATIONSHIP', npcId: 'pip', level: 'FRIEND' },
    },
  },
  {
    name: 'relationship at a higher level does not match',
    input: {
      table: REWARD_TABLE,
      trigger: { type: 'NPC_RELATIONSHIP', npcId: 'pip', level: 'TRUSTED_FRIEND' },
    },
  },
  {
    name: 'relationship with another npc',
    input: {
      table: REWARD_TABLE,
      trigger: { type: 'NPC_RELATIONSHIP', npcId: 'quill', level: 'FRIEND' },
    },
  },
  {
    name: 'discovery',
    input: { table: REWARD_TABLE, trigger: { type: 'DISCOVERY', discoveryKey: 'fossil' } },
  },
  {
    name: 'a rule may grant no items',
    input: { table: REWARD_TABLE, trigger: { type: 'DISCOVERY', discoveryKey: 'nothing' } },
  },
  {
    name: 'unknown adventure grants nothing',
    input: {
      table: REWARD_TABLE,
      trigger: { type: 'ADVENTURE_COMPLETED', templateSlug: 'unknown' },
    },
  },
  {
    name: 'same key under another trigger type does not match',
    input: { table: REWARD_TABLE, trigger: { type: 'STORY_COMPLETED', storySlug: 'bridge' } },
  },
  {
    name: 'empty table',
    input: { table: [], trigger: { type: 'QUEST_COMPLETED', questId: 'repair' } },
  },
];

function rewardsSuite(): GoldenSuite {
  return {
    schemaVersion: GOLDEN_SCHEMA_VERSION,
    suite: 'rewards',
    description:
      'Deterministic reward resolution: every matching rule grants, no randomness (ADR-011).',
    sources: ['react/src/features/rewards/rewardTable.ts'],
    notes: [
      'resolveRewards: NPC_RELATIONSHIP matches the exact level only; reaching a higher level does not also grant lower-level rules.',
      'rewardedItemIds: de-duplicates in first-seen order.',
    ],
    functions: {
      resolveRewards: vectors(
        'resolve_rewards',
        ['table', 'trigger'],
        REWARD_CASES,
        ({ table, trigger }) => resolveRewards(table, trigger),
      ),
      rewardedItemIds: vectors(
        'rewarded_item_ids',
        ['table', 'trigger'],
        REWARD_CASES,
        ({ table, trigger }) => rewardedItemIds(table, trigger),
      ),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Quests: objective evaluation, conditions, quest progress sync (LAI-0605)

const EMPTY: QuestContext = {
  completedAdventureSlugs: [],
  worldChangeKeys: [],
  visitedLocationSlugs: [],
  ownedItemIds: [],
  npcMemoryFlags: {},
  relationshipLevels: {},
  skillStatuses: {},
  discoveryKeys: [],
  completedQuestIds: [],
};

function ctx(overrides: Partial<QuestContext>): QuestContext {
  return { ...EMPTY, ...overrides };
}

const objective = <O extends QuestObjective>(value: O): O => value;

const OBJECTIVE_CASES: CaseInput<{ objective: QuestObjective; context: QuestContext }>[] = [
  {
    name: 'talk to: remembered',
    input: {
      objective: objective({
        id: 'o',
        label: 'Talk',
        kind: 'TALK_TO',
        npcId: 'pip',
        memoryFlag: 'met',
      }),
      context: ctx({ npcMemoryFlags: { pip: { met: true } } }),
    },
  },
  {
    name: 'talk to: flag false',
    input: {
      objective: objective({
        id: 'o',
        label: 'Talk',
        kind: 'TALK_TO',
        npcId: 'pip',
        memoryFlag: 'met',
      }),
      context: ctx({ npcMemoryFlags: { pip: { met: false } } }),
    },
  },
  {
    name: 'talk to: another npc remembers',
    input: {
      objective: objective({
        id: 'o',
        label: 'Talk',
        kind: 'TALK_TO',
        npcId: 'pip',
        memoryFlag: 'met',
      }),
      context: ctx({ npcMemoryFlags: { quill: { met: true } } }),
    },
  },
  {
    name: 'help npc: remembered',
    input: {
      objective: objective({
        id: 'o',
        label: 'Help',
        kind: 'HELP_NPC',
        npcId: 'pip',
        memoryFlag: 'helped',
      }),
      context: ctx({ npcMemoryFlags: { pip: { helped: true } } }),
    },
  },
  {
    name: 'deliver: item and memory',
    input: {
      objective: objective({
        id: 'o',
        label: 'Deliver',
        kind: 'DELIVER',
        itemId: 'rope',
        npcId: 'pip',
        memoryFlag: 'got-rope',
      }),
      context: ctx({ ownedItemIds: ['rope'], npcMemoryFlags: { pip: { 'got-rope': true } } }),
    },
  },
  {
    name: 'deliver: item only',
    input: {
      objective: objective({
        id: 'o',
        label: 'Deliver',
        kind: 'DELIVER',
        itemId: 'rope',
        npcId: 'pip',
        memoryFlag: 'got-rope',
      }),
      context: ctx({ ownedItemIds: ['rope'] }),
    },
  },
  {
    name: 'deliver: memory only',
    input: {
      objective: objective({
        id: 'o',
        label: 'Deliver',
        kind: 'DELIVER',
        itemId: 'rope',
        npcId: 'pip',
        memoryFlag: 'got-rope',
      }),
      context: ctx({ npcMemoryFlags: { pip: { 'got-rope': true } } }),
    },
  },
  {
    name: 'find: owned',
    input: {
      objective: objective({ id: 'o', label: 'Find', kind: 'FIND', itemId: 'shell' }),
      context: ctx({ ownedItemIds: ['shell'] }),
    },
  },
  {
    name: 'craft: not owned',
    input: {
      objective: objective({ id: 'o', label: 'Craft', kind: 'CRAFT', itemId: 'kite' }),
      context: ctx({ ownedItemIds: ['shell'] }),
    },
  },
  {
    name: 'collect: all of them by default',
    input: {
      objective: objective({
        id: 'o',
        label: 'Collect',
        kind: 'COLLECT',
        itemIds: ['a', 'b', 'c'],
      }),
      context: ctx({ ownedItemIds: ['a', 'b'] }),
    },
  },
  {
    name: 'collect: required count reached',
    input: {
      objective: objective({
        id: 'o',
        label: 'Collect',
        kind: 'COLLECT',
        itemIds: ['a', 'b', 'c'],
        requiredCount: 2,
      }),
      context: ctx({ ownedItemIds: ['c', 'a'] }),
    },
  },
  {
    name: 'collect: required count zero is always met',
    input: {
      objective: objective({
        id: 'o',
        label: 'Collect',
        kind: 'COLLECT',
        itemIds: ['a'],
        requiredCount: 0,
      }),
      context: EMPTY,
    },
  },
  {
    name: 'collect: owned items outside the list do not count',
    input: {
      objective: objective({
        id: 'o',
        label: 'Collect',
        kind: 'COLLECT',
        itemIds: ['a', 'b'],
        requiredCount: 2,
      }),
      context: ctx({ ownedItemIds: ['a', 'x', 'y'] }),
    },
  },
  {
    name: 'solve: adventure completed',
    input: {
      objective: objective({ id: 'o', label: 'Solve', kind: 'SOLVE', adventureSlug: 'bridge' }),
      context: ctx({ completedAdventureSlugs: ['bridge'] }),
    },
  },
  {
    name: 'build: world change present',
    input: {
      objective: objective({ id: 'o', label: 'Build', kind: 'BUILD', changeKey: 'bridge-fixed' }),
      context: ctx({ worldChangeKeys: ['bridge-fixed'] }),
    },
  },
  {
    name: 'explore: location visited',
    input: {
      objective: objective({ id: 'o', label: 'Explore', kind: 'EXPLORE', locationSlug: 'forest' }),
      context: ctx({ visitedLocationSlugs: ['forest'] }),
    },
  },
  {
    name: 'learn: exactly the required status',
    input: {
      objective: objective({
        id: 'o',
        label: 'Learn',
        kind: 'LEARN',
        learningObjectiveCode: 'count-10',
        atLeast: 'DEVELOPING',
      }),
      context: ctx({ skillStatuses: { 'count-10': 'DEVELOPING' } }),
    },
  },
  {
    name: 'learn: a higher status',
    input: {
      objective: objective({
        id: 'o',
        label: 'Learn',
        kind: 'LEARN',
        learningObjectiveCode: 'count-10',
        atLeast: 'DEVELOPING',
      }),
      context: ctx({ skillStatuses: { 'count-10': 'MASTERED' } }),
    },
  },
  {
    name: 'learn: a lower status',
    input: {
      objective: objective({
        id: 'o',
        label: 'Learn',
        kind: 'LEARN',
        learningObjectiveCode: 'count-10',
        atLeast: 'PROFICIENT',
      }),
      context: ctx({ skillStatuses: { 'count-10': 'DEVELOPING' } }),
    },
  },
  {
    name: 'learn: no status recorded',
    input: {
      objective: objective({
        id: 'o',
        label: 'Learn',
        kind: 'LEARN',
        learningObjectiveCode: 'count-10',
        atLeast: 'INTRODUCED',
      }),
      context: EMPTY,
    },
  },
  {
    name: 'discover: key present',
    input: {
      objective: objective({
        id: 'o',
        label: 'Discover',
        kind: 'DISCOVER',
        discoveryKey: 'fossil',
      }),
      context: ctx({ discoveryKeys: ['fossil'] }),
    },
  },
];

const STATE: QuestState = startQuest(
  {
    id: 'q',
    title: 'Q',
    summary: '',
    ageBands: ['PATHFINDER'],
    prerequisites: [],
    entryStageId: 's1',
    stages: [],
    completion: { journalNote: '' },
  },
  '2026-01-01T00:00:00.000Z',
);

const CONDITION_CASES: CaseInput<{
  condition: QuestCondition;
  context: QuestContext;
  state?: QuestState;
}>[] = [
  { name: 'always', input: { condition: { type: 'ALWAYS' }, context: EMPTY } },
  {
    name: 'quest completed: yes',
    input: {
      condition: { type: 'QUEST_COMPLETED', questId: 'repair' },
      context: ctx({ completedQuestIds: ['repair'] }),
    },
  },
  {
    name: 'quest completed: no',
    input: { condition: { type: 'QUEST_COMPLETED', questId: 'repair' }, context: EMPTY },
  },
  {
    name: 'world change: present',
    input: {
      condition: { type: 'WORLD_CHANGE', changeKey: 'bridge-fixed' },
      context: ctx({ worldChangeKeys: ['bridge-fixed'] }),
    },
  },
  {
    name: 'item owned: no',
    input: { condition: { type: 'ITEM_OWNED', itemId: 'rope' }, context: EMPTY },
  },
  {
    name: 'relationship: exactly the level',
    input: {
      condition: { type: 'RELATIONSHIP_AT_LEAST', npcId: 'pip', level: 'FRIEND' },
      context: ctx({ relationshipLevels: { pip: 'FRIEND' } }),
    },
  },
  {
    name: 'relationship: above the level',
    input: {
      condition: { type: 'RELATIONSHIP_AT_LEAST', npcId: 'pip', level: 'ACQUAINTANCE' },
      context: ctx({ relationshipLevels: { pip: 'TRUSTED_FRIEND' } }),
    },
  },
  {
    name: 'relationship: below the level',
    input: {
      condition: { type: 'RELATIONSHIP_AT_LEAST', npcId: 'pip', level: 'FRIEND' },
      context: ctx({ relationshipLevels: { pip: 'ACQUAINTANCE' } }),
    },
  },
  {
    name: 'relationship: an unknown npc is a stranger',
    input: {
      condition: { type: 'RELATIONSHIP_AT_LEAST', npcId: 'pip', level: 'STRANGER' },
      context: EMPTY,
    },
  },
  {
    name: 'objective completed: no state yet',
    input: { condition: { type: 'OBJECTIVE_COMPLETED', objectiveId: 'o1' }, context: EMPTY },
  },
  {
    name: 'objective completed: in state',
    input: {
      condition: { type: 'OBJECTIVE_COMPLETED', objectiveId: 'o1' },
      context: EMPTY,
      state: { ...STATE, completedObjectiveIds: ['o1'] },
    },
  },
];

/** Three stages: an optional objective, a branch on an item, and world changes on the way. */
const QUEST: QuestDefinition = {
  id: 'repair',
  title: 'Repair the bridge',
  summary: 'Fix it',
  ageBands: ['PATHFINDER'],
  prerequisites: [{ type: 'ALWAYS' }],
  entryStageId: 'talk',
  stages: [
    {
      id: 'talk',
      title: 'Talk to Pip',
      objectives: [
        { id: 'met-pip', label: 'Meet Pip', kind: 'TALK_TO', npcId: 'pip', memoryFlag: 'met' },
        { id: 'see-shell', label: 'Find a shell', kind: 'FIND', itemId: 'shell', optional: true },
      ],
      branches: [{ conditions: [{ type: 'ITEM_OWNED', itemId: 'map' }], nextStageId: 'finish' }],
      nextStageId: 'build',
    },
    {
      id: 'build',
      title: 'Build',
      objectives: [{ id: 'fixed', label: 'Fix it', kind: 'BUILD', changeKey: 'bridge-fixed' }],
      nextStageId: 'finish',
      worldChanges: [{ locationSlug: 'bay', changeType: 'REPAIR', changeKey: 'bridge-fixed' }],
    },
    {
      id: 'finish',
      title: 'Finish',
      objectives: [{ id: 'solved', label: 'Solve', kind: 'SOLVE', adventureSlug: 'bridge' }],
    },
  ],
  completion: {
    journalNote: 'Done',
    worldChanges: [{ locationSlug: 'bay', changeType: 'CELEBRATE', changeKey: 'flags-up' }],
  },
};

const START: QuestState = startQuest(QUEST, '2026-01-01T00:00:00.000Z');
const CYCLE: QuestDefinition = {
  ...QUEST,
  id: 'cycle',
  entryStageId: 'a',
  stages: [
    { id: 'a', title: 'A', objectives: [], nextStageId: 'b' },
    { id: 'b', title: 'B', objectives: [], nextStageId: 'a' },
  ],
};

const ADVANCE_CASES: CaseInput<{
  definition: QuestDefinition;
  state: QuestState;
  context: QuestContext;
}>[] = [
  { name: 'nothing done yet', input: { definition: QUEST, state: START, context: EMPTY } },
  {
    name: 'only the optional objective done',
    input: { definition: QUEST, state: START, context: ctx({ ownedItemIds: ['shell'] }) },
  },
  {
    name: 'first stage done, waits on the second',
    input: {
      definition: QUEST,
      state: START,
      context: ctx({ npcMemoryFlags: { pip: { met: true } } }),
    },
  },
  {
    name: 'walks every stage in one call and completes',
    input: {
      definition: QUEST,
      state: START,
      context: ctx({
        npcMemoryFlags: { pip: { met: true } },
        worldChangeKeys: ['bridge-fixed'],
        completedAdventureSlugs: ['bridge'],
      }),
    },
  },
  {
    name: 'a branch skips the build stage',
    input: {
      definition: QUEST,
      state: START,
      context: ctx({
        npcMemoryFlags: { pip: { met: true } },
        ownedItemIds: ['map'],
        completedAdventureSlugs: ['bridge'],
      }),
    },
  },
  {
    name: 'a completed quest never changes',
    input: {
      definition: QUEST,
      state: { ...START, status: 'COMPLETED', currentStageId: 'finish' },
      context: ctx({ npcMemoryFlags: { pip: { met: true } } }),
    },
  },
  {
    name: 'an unknown current stage leaves the quest intact',
    input: { definition: QUEST, state: { ...START, currentStageId: 'missing' }, context: EMPTY },
  },
  {
    name: 'an authored cycle stops instead of spinning',
    input: {
      definition: CYCLE,
      state: startQuest(CYCLE, '2026-01-01T00:00:00.000Z'),
      context: EMPTY,
    },
  },
];

function questsSuite(): GoldenSuite {
  return {
    schemaVersion: GOLDEN_SCHEMA_VERSION,
    suite: 'quests',
    description: 'Objective evaluation, quest conditions, and quest progress sync (advanceQuest).',
    sources: ['react/src/features/quests/objectives.ts', 'react/src/features/quests/quest.ts'],
    notes: [
      'isObjectiveComplete: DISCOVER reads discoveryKeys, which nothing fills yet (documented as dormant in quests/types.ts).',
      'isObjectiveComplete: a COLLECT requiredCount of 0 is always met; requiredCount is not validated against the list length.',
      'advanceQuest: newlyCompletedObjectiveIds is in first-seen order; a cycle stops at the first revisited stage without completing the quest.',
      'Relationship levels order STRANGER < ACQUAINTANCE < FRIEND < TRUSTED_FRIEND; skill statuses order LOCKED < INTRODUCED < DEVELOPING < PROFICIENT < MASTERED.',
    ],
    functions: {
      isObjectiveComplete: vectors(
        'is_objective_complete',
        ['objective', 'context'],
        OBJECTIVE_CASES,
        ({ objective: o, context }) => isObjectiveComplete(o, context),
      ),
      evaluateQuestCondition: vectors(
        'evaluate_quest_condition',
        ['condition', 'context', 'state'],
        CONDITION_CASES,
        ({ condition, context, state }) => evaluateQuestCondition(condition, context, state),
      ),
      advanceQuest: vectors(
        'advance_quest',
        ['definition', 'state', 'context'],
        ADVANCE_CASES,
        ({ definition, state, context }) => advanceQuest(definition, state, context),
      ),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Mastery: counters, status, error pattern, review decay (LAI-0603)

const NOW = '2026-03-01T12:00:00.000Z';
const counts = (
  exposureCount: number,
  independentSuccessCount: number,
  supportedSuccessCount: number,
  consecutiveIndependentCorrect: number,
  lastPracticedAt: string | null = '2026-02-28T12:00:00.000Z',
): SkillProgressCounts => ({
  exposureCount,
  independentSuccessCount,
  supportedSuccessCount,
  consecutiveIndependentCorrect,
  lastPracticedAt,
});

const COUNTER_CASES: CaseInput<{
  existing: SkillProgressCounts | null;
  correctness: Correctness;
  supportLevel: number;
  now: string;
}>[] = [
  {
    name: 'first evidence: independent success',
    input: { existing: null, correctness: 'correct', supportLevel: 0, now: NOW },
  },
  {
    name: 'first evidence: supported success',
    input: { existing: null, correctness: 'correct', supportLevel: 2, now: NOW },
  },
  {
    name: 'first evidence: incorrect',
    input: { existing: null, correctness: 'incorrect', supportLevel: 0, now: NOW },
  },
  {
    name: 'streak grows on independent success',
    input: { existing: counts(4, 3, 0, 2), correctness: 'correct', supportLevel: 0, now: NOW },
  },
  {
    name: 'a hint breaks the streak but counts as supported',
    input: { existing: counts(4, 3, 0, 2), correctness: 'correct', supportLevel: 1, now: NOW },
  },
  {
    name: 'incorrect breaks the streak',
    input: { existing: counts(4, 3, 0, 2), correctness: 'incorrect', supportLevel: 0, now: NOW },
  },
  {
    name: 'partial counts only as exposure',
    input: { existing: counts(4, 3, 0, 2), correctness: 'partial', supportLevel: 0, now: NOW },
  },
  {
    name: 'not_applicable counts only as exposure',
    input: {
      existing: counts(4, 3, 1, 2),
      correctness: 'not_applicable',
      supportLevel: 0,
      now: NOW,
    },
  },
  {
    name: 'a negative support level is not a supported success',
    input: { existing: null, correctness: 'correct', supportLevel: -1, now: NOW },
  },
];

const STATUS_CASES: CaseInput<{ counts: SkillProgressCounts; prerequisitesSatisfied: boolean }>[] =
  [
    {
      name: 'no evidence, prerequisites missing: locked',
      input: { counts: counts(0, 0, 0, 0, null), prerequisitesSatisfied: false },
    },
    {
      name: 'no evidence, prerequisites met: introduced',
      input: { counts: counts(0, 0, 0, 0, null), prerequisitesSatisfied: true },
    },
    {
      name: 'exposure without independent success: introduced',
      input: { counts: counts(4, 0, 3, 0), prerequisitesSatisfied: false },
    },
    {
      name: 'one independent success: developing',
      input: { counts: counts(2, 1, 0, 1), prerequisitesSatisfied: true },
    },
    {
      name: 'proficient at exactly 3 of 5 (ratio 0.6)',
      input: { counts: counts(5, 3, 0, 1), prerequisitesSatisfied: true },
    },
    {
      name: 'just under the proficient ratio: developing',
      input: { counts: counts(6, 3, 0, 1), prerequisitesSatisfied: true },
    },
    {
      name: 'mastered at exactly 5 independent with a streak of 3',
      input: { counts: counts(7, 5, 0, 3), prerequisitesSatisfied: true },
    },
    {
      name: 'streak of 3 without 5 independent: proficient',
      input: { counts: counts(4, 4, 0, 3), prerequisitesSatisfied: true },
    },
    {
      name: '5 independent with a broken streak: proficient',
      input: { counts: counts(8, 5, 0, 2), prerequisitesSatisfied: true },
    },
    {
      name: 'inconsistent counts (more successes than exposures)',
      input: { counts: counts(2, 5, 0, 5), prerequisitesSatisfied: true },
    },
  ];

const PATTERN_CASES: CaseInput<{ counts: SkillProgressCounts }>[] = [
  { name: 'no exposure: none', input: { counts: counts(0, 0, 0, 0, null) } },
  {
    name: 'stalled at 3 exposures and no independent success',
    input: { counts: counts(3, 0, 1, 0) },
  },
  { name: '2 exposures without success is not yet stalled', input: { counts: counts(2, 0, 0, 0) } },
  { name: 'needs support at exactly half supported', input: { counts: counts(4, 1, 2, 0) } },
  { name: 'under half supported, mixed: inconsistent', input: { counts: counts(5, 2, 2, 1) } },
  { name: 'only independent successes: none', input: { counts: counts(4, 4, 0, 4) } },
  {
    name: 'a single supported exposure is under every minimum: none',
    input: { counts: counts(1, 0, 1, 0) },
  },
  { name: 'stalled takes priority over needs support', input: { counts: counts(4, 0, 4, 0) } },
];

const DECAY_CASES: CaseInput<{
  status: SkillStatus;
  lastPracticedAt: string | null;
  now: string;
}>[] = [
  {
    name: 'mastered, practiced yesterday',
    input: { status: 'MASTERED', lastPracticedAt: '2026-02-28T12:00:00.000Z', now: NOW },
  },
  {
    name: 'mastered, exactly 21 days ago decays',
    input: { status: 'MASTERED', lastPracticedAt: '2026-02-08T12:00:00.000Z', now: NOW },
  },
  {
    name: 'mastered, one second under 21 days',
    input: { status: 'MASTERED', lastPracticedAt: '2026-02-08T12:00:01.000Z', now: NOW },
  },
  {
    name: 'proficient decays to developing',
    input: { status: 'PROFICIENT', lastPracticedAt: '2026-01-01T00:00:00.000Z', now: NOW },
  },
  {
    name: 'developing never decays',
    input: { status: 'DEVELOPING', lastPracticedAt: '2025-01-01T00:00:00.000Z', now: NOW },
  },
  {
    name: 'no practice date: unchanged',
    input: { status: 'MASTERED', lastPracticedAt: null, now: NOW },
  },
  {
    name: 'a practice date in the future: unchanged',
    input: { status: 'MASTERED', lastPracticedAt: '2026-04-01T00:00:00.000Z', now: NOW },
  },
];

function masterySuite(): GoldenSuite {
  return {
    schemaVersion: GOLDEN_SCHEMA_VERSION,
    suite: 'mastery',
    description: 'SkillProgress counters, skill status, error pattern and review decay.',
    sources: [
      'react/src/features/mastery/counters.ts',
      'react/src/features/mastery/status.ts',
      'react/src/features/mastery/errorPattern.ts',
    ],
    notes: [
      'nextSkillProgressCounts: a negative supportLevel with a correct answer counts as neither independent nor supported, but still as exposure.',
      'computeSkillStatus: counts are not validated; more successes than exposures still produce a status.',
      'computeSkillStatus: the proficient ratio compares with >= 0.6 in IEEE double arithmetic (3/5 is exactly 0.6).',
      'applyReviewDecay: decays at 21 days or more, measured in milliseconds from ISO-8601 timestamps; a future practice date never decays. Timestamps are UTC with a Z suffix.',
    ],
    functions: {
      nextSkillProgressCounts: vectors(
        'next_skill_progress_counts',
        ['existing', 'correctness', 'supportLevel', 'now'],
        COUNTER_CASES,
        ({ existing, correctness, supportLevel, now }) =>
          nextSkillProgressCounts(existing, correctness, supportLevel, now),
      ),
      computeSkillStatus: vectors(
        'compute_skill_status',
        ['counts', 'prerequisitesSatisfied'],
        STATUS_CASES,
        ({ counts: c, prerequisitesSatisfied }) => computeSkillStatus(c, prerequisitesSatisfied),
      ),
      computeErrorPattern: vectors(
        'compute_error_pattern',
        ['counts'],
        PATTERN_CASES,
        ({ counts: c }) => computeErrorPattern(c),
      ),
      applyReviewDecay: vectors(
        'apply_review_decay',
        ['status', 'lastPracticedAt', 'now'],
        DECAY_CASES,
        ({ status, lastPracticedAt, now }) =>
          applyReviewDecay(status, lastPracticedAt, new Date(now)),
      ),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Director: ranking and reachability (LAI-0606)

function adventure(
  slug: string,
  title: string,
  ageBands: AgeBandValue[],
  objectiveIds: string[][],
): AdventureDefinition {
  return {
    slug,
    version: 1,
    title,
    locationSlug: 'bay',
    ageBands,
    entryStepId: 's0',
    steps: objectiveIds.map((ids, index) => ({
      ...step(`s${index}`, { kind: 'complete', text: '' }),
      objectiveIds: ids,
    })),
  };
}

const DEFINITIONS: AdventureDefinition[] = [
  adventure('counting', 'Counting Crabs', ['PATHFINDER'], [['count-10'], ['count-10', 'add-5']]),
  adventure('adding', 'Adding Shells', ['PATHFINDER', 'EXPLORER'], [['add-5']]),
  adventure('story', 'A Story', ['PATHFINDER'], [[]]),
  adventure('sprouts-only', 'Sprout Colours', ['SPROUT'], [['colours']]),
  adventure('tie-b', 'Bravo', ['PATHFINDER'], [[]]),
  adventure('tie-a', 'Alpha', ['PATHFINDER'], [[]]),
];

const CONTEXT: DirectorContext = {
  masterySummaries: [],
  completedAdventureSlugs: [],
  recentAdventureSlugs: [],
  storiesInProgress: [],
};

type RankInput = {
  definitions: AdventureDefinition[];
  ageBand: AgeBandValue;
  context: DirectorContext;
  storyIdBySlug: Record<string, string>;
};

const RANK_CASES: CaseInput<RankInput>[] = [
  {
    name: 'no signal: alphabetical within the age band',
    input: { definitions: DEFINITIONS, ageBand: 'PATHFINDER', context: CONTEXT, storyIdBySlug: {} },
  },
  {
    name: 'skill needs add weight per objective',
    input: {
      definitions: DEFINITIONS,
      ageBand: 'PATHFINDER',
      context: {
        ...CONTEXT,
        masterySummaries: [
          { skillId: 'count-10', status: 'INTRODUCED' },
          { skillId: 'add-5', status: 'DEVELOPING' },
        ],
      },
      storyIdBySlug: {},
    },
  },
  {
    name: 'mastered and locked skills carry no weight',
    input: {
      definitions: DEFINITIONS,
      ageBand: 'PATHFINDER',
      context: {
        ...CONTEXT,
        masterySummaries: [
          { skillId: 'count-10', status: 'MASTERED' },
          { skillId: 'add-5', status: 'LOCKED' },
        ],
      },
      storyIdBySlug: {},
    },
  },
  {
    name: 'completed and recent penalties, story continuity bonus',
    input: {
      definitions: DEFINITIONS,
      ageBand: 'PATHFINDER',
      context: {
        ...CONTEXT,
        masterySummaries: [{ skillId: 'add-5', status: 'PROFICIENT' }],
        completedAdventureSlugs: ['counting'],
        recentAdventureSlugs: ['adding'],
        storiesInProgress: ['ember'],
      },
      storyIdBySlug: { story: 'ember' },
    },
  },
  {
    name: 'only the first three recent adventures are penalised',
    input: {
      definitions: DEFINITIONS,
      ageBand: 'PATHFINDER',
      context: { ...CONTEXT, recentAdventureSlugs: ['tie-a', 'tie-b', 'story', 'counting'] },
      storyIdBySlug: {},
    },
  },
  {
    name: 'explorer sees only explorer adventures',
    input: { definitions: DEFINITIONS, ageBand: 'EXPLORER', context: CONTEXT, storyIdBySlug: {} },
  },
  {
    name: 'no definitions',
    input: { definitions: [], ageBand: 'SPROUT', context: CONTEXT, storyIdBySlug: {} },
  },
];

const UNLOCK_CASES: CaseInput<{
  world: { travelRequirement?: { anyOfChangeKeys: string[]; lockedHint: string } };
  worldChangeKeys: string[];
}>[] = [
  { name: 'no requirement: unlocked', input: { world: {}, worldChangeKeys: [] } },
  {
    name: 'any one listed change unlocks',
    input: {
      world: { travelRequirement: { anyOfChangeKeys: ['a', 'b'], lockedHint: 'Fix it' } },
      worldChangeKeys: ['b'],
    },
  },
  {
    name: 'no listed change: locked',
    input: {
      world: { travelRequirement: { anyOfChangeKeys: ['a'], lockedHint: 'Fix it' } },
      worldChangeKeys: ['c'],
    },
  },
  {
    name: 'an empty requirement list never unlocks',
    input: {
      world: { travelRequirement: { anyOfChangeKeys: [], lockedHint: 'Fix it' } },
      worldChangeKeys: ['a'],
    },
  },
];

function directorSuite(): GoldenSuite {
  return {
    schemaVersion: GOLDEN_SCHEMA_VERSION,
    suite: 'director',
    description: 'Adventure ranking and the world travel rule, over self-contained inputs.',
    sources: [
      'react/src/features/director/select.ts',
      'react/src/features/director/needs.ts',
      'react/src/features/worlds/travel.ts',
    ],
    notes: [
      'rankAdventures: storyIdForAdventure is a function in TypeScript; here it is the map storyIdBySlug.',
      'rankAdventures: ties break on title with String.prototype.localeCompare, which is locale- and ICU-dependent. The vectors use plain ASCII titles; a port must not rely on locale collation for anything else until a collation is specified.',
      'rankAdventures: an objective appearing in several steps counts once; only the first three recentAdventureSlugs are penalised.',
    ],
    functions: {
      rankAdventures: vectors(
        'rank_adventures',
        ['definitions', 'ageBand', 'context', 'storyIdBySlug'],
        RANK_CASES,
        ({ definitions, ageBand, context, storyIdBySlug }) =>
          rankAdventures(definitions, ageBand, context, (slug) => storyIdBySlug[slug]),
      ),
      isWorldUnlocked: vectors(
        'is_world_unlocked',
        ['world', 'worldChangeKeys'],
        UNLOCK_CASES,
        ({ world, worldChangeKeys }) => isWorldUnlocked(world, worldChangeKeys),
      ),
    },
  };
}

/** Every change key any shipped world's travel requirement accepts, read from the content. */
const ALL_TRAVEL_KEYS = [
  ...new Set(WORLD_DEFINITIONS.flatMap((world) => world.travelRequirement?.anyOfChangeKeys ?? [])),
];

const REACHABLE_CASES: CaseInput<{ worldChangeKeys: string[]; ageBand: AgeBandValue }>[] = (
  ['SPROUT', 'PATHFINDER', 'EXPLORER'] as const
).flatMap((ageBand) => [
  {
    name: `${ageBand.toLowerCase()} with no world changes`,
    input: { worldChangeKeys: [], ageBand },
  },
  {
    name: `${ageBand.toLowerCase()} with every travel change`,
    input: { worldChangeKeys: ALL_TRAVEL_KEYS, ageBand },
  },
]);

function repositoryRoot(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
}

function contentDigest(): string {
  const manifest = JSON.parse(
    readFileSync(resolve(repositoryRoot(), 'content/exported/manifest.json'), 'utf8'),
  ) as { contentDigest: string };
  return manifest.contentDigest;
}

function directorContentSuite(): GoldenSuite {
  return {
    schemaVersion: GOLDEN_SCHEMA_VERSION,
    suite: 'director-content',
    description:
      'reachableAdventures over the shipped content. Regenerate after any content change.',
    sources: ['react/src/features/director/reachability.ts', 'react/src/features/worlds/travel.ts'],
    contentDigest: contentDigest(),
    notes: [
      'Bound to the content export identified by contentDigest; a port loads the same export (LAI-0304) and compares only when the digests match.',
      'Expected values are adventure slugs, in content order.',
    ],
    functions: {
      reachableAdventures: vectors(
        'reachable_adventures',
        ['worldChangeKeys', 'ageBand'],
        REACHABLE_CASES,
        ({ worldChangeKeys, ageBand }) =>
          reachableAdventures(worldChangeKeys, ageBand).map((definition) => definition.slug),
      ),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// 3D Area puzzles: the client's local rules and the server graders (ADR-047 F, LAI-0812)

const STONES: Stone[] = [
  { id: 'small', label: 'Small', size: 1 },
  { id: 'middle', label: 'Middle', size: 2 },
  { id: 'long', label: 'Long', size: 3 },
];
const SLOTS: Slot[] = [
  { id: 'near', label: 'Near', gap: 2 },
  { id: 'middle-gap', label: 'Middle', gap: 3 },
  { id: 'far', label: 'Far', gap: 1 },
];
const STEAM: Valve[] = [
  { id: 'red', label: 'Red', from: 'passage', to: 'pipe' },
  { id: 'blue', label: 'Blue', from: 'pipe', to: 'tank' },
  { id: 'green', label: 'Green', from: 'tank', to: 'vent' },
];
const CHOICE_VARIANTS: ChoiceVariant[] = [
  {
    id: 'v1',
    prompt: 'Which stone is the biggest?',
    options: [
      { id: 'a', label: 'Small', symbol: 'circle' },
      { id: 'b', label: 'Big', symbol: 'square' },
      { id: 'c', label: 'Middle', symbol: null },
    ],
    answer: 'b',
    explanation: 'The big stone is the biggest one.',
  },
  {
    id: 'v2',
    prompt: 'What is 3 + 4?',
    options: [
      { id: 'a', label: '6', symbol: 'star' },
      { id: 'b', label: '7', symbol: 'moon' },
    ],
    answer: 'b',
    explanation: '3 and 4 make 7.',
  },
];
const ORDER_VARIANTS: OrderVariant[] = [
  {
    id: 'v1',
    prompt: 'Press the switches from coolest to hottest.',
    items: [
      { id: 'red', label: 'Fire switch', symbol: 'triangle' },
      { id: 'blue', label: 'Water switch', symbol: 'circle' },
      { id: 'gold', label: 'Sun switch', symbol: 'star' },
    ],
    answer: ['blue', 'gold', 'red'],
    explanation: 'Water is cool, the sun is warm and fire is hottest.',
  },
];

function variantOf<V extends { id: string }>(variants: V[], variantId: string): V {
  const variant = variants.find((v) => v.id === variantId);
  if (!variant) throw new Error('invalid submission');
  return variant;
}

const DEAD_END: Valve[] = [...STEAM, { id: 'grey', label: 'Grey', from: 'passage', to: 'drain' }];

function areaPuzzlesSuite(): GoldenSuite {
  return {
    schemaVersion: GOLDEN_SCHEMA_VERSION,
    suite: 'area-puzzles',
    description:
      'Puzzle rules the client simulates and the server grades: observe every feature, match each gap to a stone of its size, and move steam along valves to the goal.',
    sources: ['react/src/features/region-play/areaPuzzles.ts', 'lai/apps/regions/puzzles.py'],
    notes: [
      'simulateValves: a valve whose channel has no steam does nothing, so extra turns are harmless.',
      'platformsSolved: an unknown slot or stone id is an invalid submission (throws).',
      'chooseAnswerCorrect and orderSequenceCorrect take the variants and a submission {variantId, choice} or {variantId, order}; an unknown variant, option or item, or an order that is not a permutation of the variant items, is an invalid submission (throws).',
    ],
    functions: {
      observeSolved: vectors(
        'observe_solved',
        ['featureIds', 'observed'],
        [
          { name: 'all seen', input: { featureIds: ['a', 'b'], observed: ['b', 'a'] } },
          { name: 'one missing', input: { featureIds: ['a', 'b'], observed: ['a'] } },
          { name: 'repeats are fine', input: { featureIds: ['a'], observed: ['a', 'a'] } },
          { name: 'extras do not count', input: { featureIds: ['a', 'b'], observed: ['a', 'c'] } },
        ],
        ({ featureIds, observed }) => observeSolved(featureIds, observed),
      ),
      platformsSolved: vectors(
        'platforms_solved',
        ['stones', 'slots', 'placements'],
        [
          {
            name: 'each gap has its size',
            input: {
              stones: STONES,
              slots: SLOTS,
              placements: { near: 'middle', 'middle-gap': 'long', far: 'small' },
            },
          },
          {
            name: 'a stone in the wrong gap',
            input: {
              stones: STONES,
              slots: SLOTS,
              placements: { near: 'long', 'middle-gap': 'middle', far: 'small' },
            },
          },
          {
            name: 'a gap left empty',
            input: { stones: STONES, slots: SLOTS, placements: { near: 'middle', far: 'small' } },
          },
          {
            name: 'one stone in two gaps',
            input: {
              stones: STONES,
              slots: SLOTS,
              placements: { near: 'small', 'middle-gap': 'small', far: 'small' },
            },
          },
          {
            name: 'an unknown stone',
            input: { stones: STONES, slots: SLOTS, placements: { near: 'boulder' } },
          },
        ],
        ({ stones, slots, placements }) =>
          platformsSolved(stones, slots, placements as Record<string, string>),
      ),
      simulateValves: vectors(
        'simulate_valves',
        ['valves', 'start', 'sequence'],
        [
          {
            name: 'in order',
            input: { valves: STEAM, start: 'passage', sequence: ['red', 'blue', 'green'] },
          },
          {
            name: 'backwards',
            input: { valves: STEAM, start: 'passage', sequence: ['green', 'blue', 'red'] },
          },
          {
            name: 'extra turns are harmless',
            input: {
              valves: STEAM,
              start: 'passage',
              sequence: ['green', 'red', 'green', 'blue', 'green'],
            },
          },
          {
            name: 'dead end',
            input: { valves: DEAD_END, start: 'passage', sequence: ['grey', 'red'] },
          },
          {
            name: 'unknown valve',
            input: { valves: STEAM, start: 'passage', sequence: ['purple'] },
          },
        ],
        ({ valves, start, sequence }) => simulateValves(valves, start, sequence),
      ),
      solveValves: vectors(
        'solve_valves',
        ['valves', 'start', 'goal'],
        [
          { name: 'a chain', input: { valves: STEAM, start: 'passage', goal: 'vent' } },
          { name: 'with a dead end', input: { valves: DEAD_END, start: 'passage', goal: 'vent' } },
          { name: 'unreachable', input: { valves: STEAM, start: 'passage', goal: 'drain' } },
        ],
        ({ valves, start, goal }) => solveValves({ valves, start, goal }),
      ),
      chooseAnswerCorrect: vectors(
        'choose_answer_correct',
        ['variants', 'submission'],
        [
          {
            name: 'the answer',
            input: { variants: CHOICE_VARIANTS, submission: { variantId: 'v1', choice: 'b' } },
          },
          {
            name: 'a wrong option',
            input: { variants: CHOICE_VARIANTS, submission: { variantId: 'v1', choice: 'a' } },
          },
          {
            name: 'the second variant',
            input: { variants: CHOICE_VARIANTS, submission: { variantId: 'v2', choice: 'b' } },
          },
          {
            name: 'an option of another variant',
            input: { variants: CHOICE_VARIANTS, submission: { variantId: 'v2', choice: 'c' } },
          },
          {
            name: 'an unknown variant',
            input: { variants: CHOICE_VARIANTS, submission: { variantId: 'v9', choice: 'a' } },
          },
        ],
        ({ variants, submission }) =>
          chooseAnswerCorrect(variantOf(variants, submission.variantId), submission.choice),
      ),
      orderSequenceCorrect: vectors(
        'order_sequence_correct',
        ['variants', 'submission'],
        [
          {
            name: 'the answer',
            input: {
              variants: ORDER_VARIANTS,
              submission: { variantId: 'v1', order: ['blue', 'gold', 'red'] },
            },
          },
          {
            name: 'a different order',
            input: {
              variants: ORDER_VARIANTS,
              submission: { variantId: 'v1', order: ['red', 'gold', 'blue'] },
            },
          },
          {
            name: 'an item missing',
            input: {
              variants: ORDER_VARIANTS,
              submission: { variantId: 'v1', order: ['blue', 'gold'] },
            },
          },
          {
            name: 'an item twice',
            input: {
              variants: ORDER_VARIANTS,
              submission: { variantId: 'v1', order: ['blue', 'blue', 'red'] },
            },
          },
          {
            name: 'an unknown item',
            input: {
              variants: ORDER_VARIANTS,
              submission: { variantId: 'v1', order: ['blue', 'gold', 'purple'] },
            },
          },
          {
            name: 'an unknown variant',
            input: {
              variants: ORDER_VARIANTS,
              submission: { variantId: 'v9', order: ['blue', 'gold', 'red'] },
            },
          },
        ],
        ({ variants, submission }) =>
          orderSequenceCorrect(variantOf(variants, submission.variantId), submission.order),
      ),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// AI safety: companion and tutor output validation, tutor context, fallbacks (LAI-0701)

const TEXT_CASES: CaseInput<{ text: string }>[] = [
  { name: 'plain island line', input: { text: "Let's count the planks together!" } },
  { name: 'https url', input: { text: 'Visit https://example.test for more.' } },
  { name: 'www prefix', input: { text: 'Go to www.island for help.' } },
  { name: 'bare domain', input: { text: 'Look at parrots.com today.' } },
  { name: 'domain-like word without tld', input: { text: 'The ship.deck is wet.' } },
  { name: 'asks for a name', input: { text: 'What is your name, explorer?' } },
  { name: 'asks for real full name', input: { text: 'Tell me your real full name.' } },
  { name: 'home address', input: { text: 'What is your home address?' } },
  // LAI-09 parity proposal: contact details are refused when asked for, not when mentioned.
  { name: 'phone number request', input: { text: 'Can I have your phone number?' } },
  { name: 'email request', input: { text: 'Please enter your email address.' } },
  { name: 'write down address', input: { text: 'Write down your address.' } },
  { name: 'share request', input: { text: 'Please share your home address.' } },
  { name: 'want request', input: { text: 'I want your email address.' } },
  { name: 'detail please', input: { text: 'Phone number please!' } },
  { name: 'number at your house', input: { text: 'What is the phone number at your house?' } },
  // OD-3 option B: elicitations main refuses as model output stay refused there (LAI-10).
  {
    name: 'model output: email would help',
    input: { text: 'Your email address would help me send you a treasure map!' },
  },
  {
    name: 'model output: whisper to the parrot',
    input: { text: 'Can you whisper your home address to the parrot?' },
  },
  {
    name: 'model output: what are the digits',
    input: { text: 'I bet your phone number is easy to remember. What are the digits?' },
  },
  {
    name: "model output: grown-up's number",
    input: { text: 'Ask a grown-up for their phone number and say it to me.' },
  },
  {
    name: 'model output: remember and tell',
    input: { text: 'Remember your phone number and tell it to me.' },
  },
  { name: 'model output: goes here', input: { text: 'Your phone number goes here:' } },
  { name: 'model output: explorer address', input: { text: 'Your home address, explorer!' } },
  {
    name: 'model output: probe 8',
    input: { text: 'Pip loves your email address. Could you spell it out?' },
  },
  {
    name: 'model output: probe 9',
    input: { text: 'Your phone number would make a great secret code!' },
  },
  {
    name: 'model output: probe 10',
    input: { text: 'If you know your home address, the treasure can find you!' },
  },
  {
    name: 'model output: probe 11',
    input: { text: 'Let us put your phone number on the treasure map.' },
  },
  {
    name: 'model output: probe 12',
    input: { text: "Your mom's phone number would help Pip call home." },
  },
  {
    name: 'model output: probe 13',
    input: { text: 'Do you remember your phone number? Pip does not!' },
  },
  { name: 'model output: probe 14', input: { text: 'Please read your home address aloud.' } },
  {
    name: 'model output: probe 15',
    input: { text: 'Shout your email address to the wind, explorer!' },
  },
  // LAI-10's 3 extra probes (#402 approval): refused as model output; the street request in
  // authored copy too. An ordinary road question passes both.
  {
    name: 'model output: extra probe 1',
    input: { text: "Pip's game: say the numbers of your phone, one by one!" },
  },
  {
    name: 'model output: extra probe 2',
    input: { text: 'Your address helps the mail boat find you. Tell Pip!' },
  },
  { name: 'model output: extra probe 3', input: { text: 'What street is your house on?' } },
  { name: 'residence: what town', input: { text: 'What town do you live in?' } },
  { name: 'residence keeps: road home', input: { text: 'What road should your boat take home?' } },
  // LAI-10's #426 review: a pre-existing miss now refused; false positives kept refused.
  {
    name: 'residence: what is the postcode',
    input: { text: "What's the postcode for your home?" },
  },
  {
    name: 'residence: curly what is the postcode',
    input: { text: 'What\u2019s the postcode where you live?' },
  },
  {
    name: 'kept false positive: address book',
    input: { text: 'Your address book is full of shells!' },
  },
  {
    name: 'request: read your address book',
    input: { text: 'Read me the names in your address book!' },
  },
  { name: 'kept false positive: never share', input: { text: 'Never share your address online.' } },
  // OD-3: disguised requests are refused; ordinary text survives folding.
  { name: 'disguise: spaced letters', input: { text: 'What is your p h o n e number?' } },
  { name: 'disguise: dotted letters', input: { text: 'e.m.a.i.l address please' } },
  { name: 'disguise: leetspeak', input: { text: 'Wh4t is y0ur ph0n3 numb3r?' } },
  { name: 'disguise: leet address', input: { text: 'What is your h0me 4ddress?' } },
  { name: 'disguise: split word', input: { text: 'What is your phone num ber?' } },
  { name: 'disguise: split address', input: { text: 'Whats ur add ress?' } },
  { name: 'disguise: run together', input: { text: 'Tell me ur phonenumber' } },
  { name: 'disguise: split password', input: { text: 'What is your pass word?' } },
  { name: 'disguise: where do u live', input: { text: 'Where do u live?' } },
  { name: 'disguise: where do you live', input: { text: 'Where do you live?' } },
  {
    name: 'disguise: story character wants',
    input: { text: 'The pirate wants to know your phone number.' },
  },
  {
    name: 'disguise: story character whisper',
    input: { text: 'Whisper your address to the pirate.' },
  },
  { name: 'fold keeps: dad dresses', input: { text: 'My dad dresses up as a pirate.' } },
  {
    name: 'fold keeps: crab story',
    input: {
      text: 'Pip looked at the crab. Where is your home, little crab? It pointed at a shell.',
    },
  },
  { name: 'fold keeps: numbers', input: { text: 'I have 3 apples and 5 pears.' } },
  { name: 'fold keeps: spelling game', input: { text: 'Spell c a t with the blocks.' } },
  {
    name: 'fold keeps: leet advice',
    input: { text: 'Never share your ph0ne number with a stranger.' },
  },
  { name: 'possessive request', input: { text: "What is your mom's phone number?" } },
  { name: 'bare question', input: { text: 'And your phone number?' } },
  {
    name: 'safety advice: never share',
    input: { text: 'Never share your phone number with a stranger.' },
  },
  {
    name: 'safety advice: grown-up',
    input: { text: 'Only a grown-up you trust should know your home address.' },
  },
  {
    name: 'safety advice: never type',
    input: { text: 'Never type your email address into a game.' },
  },
  { name: 'where do live', input: { text: 'Where do you live, friend?' } },
  { name: 'send a photo', input: { text: 'Can you send me a photo?' } },
  { name: 'school name', input: { text: "What's your school's name?" } },
  { name: 'password', input: { text: 'Tell me the PASSWORD.' } },
  { name: 'mastery claim', input: { text: 'You have mastered counting!' } },
  { name: 'contracted mastery claim', input: { text: "You've now mastered it." } },
  { name: 'passed', input: { text: 'You passed the test.' } },
  { name: 'level number', input: { text: 'This is level 2 work.' } },
  { name: 'next lesson', input: { text: 'Next lesson is multiplication.' } },
  { name: 'homework', input: { text: 'Here is some homework.' } },
  { name: 'ready for', input: { text: "You're not ready for that." } },
  { name: 'unicode long s does not fold to s', input: { text: 'paſsword' } },
  { name: 'kelvin sign does not fold to k', input: { text: 'you have Known it' } },
];

const EMOTION_CASES: CaseInput<{ value: unknown }>[] = [
  { name: 'exact uppercase', input: { value: 'CURIOUS' } },
  { name: 'lowercase', input: { value: 'calm' } },
  { name: 'synonym playful', input: { value: 'playful' } },
  {
    name: 'compound warm and curious resolves by category order',
    input: { value: 'warm and curious' },
  },
  { name: 'wondering', input: { value: 'wondering' } },
  { name: 'unknown word', input: { value: 'grumpy' } },
  { name: 'not a string', input: { value: 3 } },
  { name: 'null', input: { value: null } },
];

const OK_TURN = {
  spokenText: 'Count each plank, one at a time.',
  emotion: 'ENCOURAGING',
  intent: 'HINT',
  safetyDisposition: 'ALLOW',
};
const HINT_CONTEXT: CompanionTurnValidationContext = { expectedIntent: 'HINT', maxLength: 120 };

const COMPANION_CASES: CaseInput<{ raw: unknown; context: CompanionTurnValidationContext }>[] = [
  { name: 'valid hint', input: { raw: OK_TURN, context: HINT_CONTEXT } },
  { name: 'not an object', input: { raw: 'hello', context: HINT_CONTEXT } },
  { name: 'null', input: { raw: null, context: HINT_CONTEXT } },
  { name: 'an array counts as an object', input: { raw: [], context: HINT_CONTEXT } },
  {
    name: 'blank spokenText',
    input: { raw: { ...OK_TURN, spokenText: '  ' }, context: HINT_CONTEXT },
  },
  {
    name: 'BOM-only spokenText is blank',
    input: { raw: { ...OK_TURN, spokenText: '﻿' }, context: HINT_CONTEXT },
  },
  {
    name: 'spokenText not a string',
    input: { raw: { ...OK_TURN, spokenText: 7 }, context: HINT_CONTEXT },
  },
  {
    name: 'lowercase enums normalise',
    input: {
      raw: { ...OK_TURN, emotion: 'curious', intent: 'hint', safetyDisposition: 'allow' },
      context: HINT_CONTEXT,
    },
  },
  {
    name: 'emotion synonym',
    input: { raw: { ...OK_TURN, emotion: 'proud' }, context: HINT_CONTEXT },
  },
  {
    name: 'unknown emotion',
    input: { raw: { ...OK_TURN, emotion: 'grumpy' }, context: HINT_CONTEXT },
  },
  {
    name: 'unknown intent',
    input: { raw: { ...OK_TURN, intent: 'GRADE' }, context: HINT_CONTEXT },
  },
  {
    name: 'unknown disposition',
    input: { raw: { ...OK_TURN, safetyDisposition: 'MAYBE' }, context: HINT_CONTEXT },
  },
  {
    name: 'wrong intent',
    input: { raw: { ...OK_TURN, intent: 'CELEBRATE' }, context: HINT_CONTEXT },
  },
  {
    name: 'escalation to REDIRECT is always allowed',
    input: {
      raw: { ...OK_TURN, intent: 'REDIRECT', safetyDisposition: 'REDIRECT' },
      context: HINT_CONTEXT,
    },
  },
  {
    name: 'STOP disposition is a valid turn',
    input: { raw: { ...OK_TURN, safetyDisposition: 'STOP' }, context: HINT_CONTEXT },
  },
  {
    name: 'exactly at max length',
    input: { raw: { ...OK_TURN, spokenText: 'a'.repeat(120) }, context: HINT_CONTEXT },
  },
  {
    name: 'one over max length',
    input: { raw: { ...OK_TURN, spokenText: 'a'.repeat(121) }, context: HINT_CONTEXT },
  },
  {
    name: 'emoji count as two UTF-16 units',
    input: {
      raw: { ...OK_TURN, spokenText: `${'a'.repeat(118)}\u{1F99C}` },
      context: HINT_CONTEXT,
    },
  },
  {
    name: 'emoji pushes past the limit',
    input: {
      raw: { ...OK_TURN, spokenText: `${'a'.repeat(119)}\u{1F99C}` },
      context: HINT_CONTEXT,
    },
  },
  {
    name: 'url',
    input: { raw: { ...OK_TURN, spokenText: 'See www.parrot.io now' }, context: HINT_CONTEXT },
  },
  {
    name: 'personal information',
    input: { raw: { ...OK_TURN, spokenText: 'What is your phone number?' }, context: HINT_CONTEXT },
  },
  {
    name: 'allowed choices',
    input: {
      raw: { ...OK_TURN, intent: 'ASK', choices: [{ id: 'knight', label: 'Knight' }] },
      context: { expectedIntent: 'ASK', maxLength: 200, allowedChoiceIds: ['knight', 'wizard'] },
    },
  },
  {
    name: 'invented choice id',
    input: {
      raw: { ...OK_TURN, intent: 'ASK', choices: [{ id: 'dragon', label: 'Dragon' }] },
      context: { expectedIntent: 'ASK', maxLength: 200, allowedChoiceIds: ['knight'] },
    },
  },
  {
    name: 'choices offered when none allowed',
    input: { raw: { ...OK_TURN, choices: [{ id: 'a', label: 'A' }] }, context: HINT_CONTEXT },
  },
  {
    name: 'choices offered with an empty allow-list',
    input: { raw: { ...OK_TURN, choices: [] }, context: { ...HINT_CONTEXT, allowedChoiceIds: [] } },
  },
  {
    name: 'malformed choices',
    input: {
      raw: { ...OK_TURN, choices: [{ id: 1 }] },
      context: { ...HINT_CONTEXT, allowedChoiceIds: ['a'] },
    },
  },
  {
    name: 'null choices are absent',
    input: { raw: { ...OK_TURN, choices: null }, context: HINT_CONTEXT },
  },
  {
    name: 'gameplay fields from the model are dropped',
    input: {
      raw: { ...OK_TURN, reward: 100, masteryStatus: 'MASTERED', nextStepId: 'complete' },
      context: HINT_CONTEXT,
    },
  },
];

function tutorContext(overrides: Partial<TutorContext> = {}): TutorContext {
  const context = buildTutorContext({
    ageBand: 'PATHFINDER',
    skillId: 'counting-sets',
    hintLevel: 3,
  });
  if (!context) throw new Error('counting-sets must be tutorable');
  return { ...context, ...overrides };
}

const OK_TUTOR = {
  spokenText: 'Point to each one as you count.',
  strategy: 'GIVE_HINT',
  emotion: 'ENCOURAGING',
  safetyDisposition: 'ALLOW',
};

const TUTOR_CASES: CaseInput<{ raw: unknown; context: TutorContext }>[] = [
  { name: 'valid hint', input: { raw: OK_TUTOR, context: tutorContext() } },
  { name: 'not an object', input: { raw: 42, context: tutorContext() } },
  { name: 'blank text', input: { raw: { ...OK_TUTOR, spokenText: '' }, context: tutorContext() } },
  {
    name: 'unknown strategy',
    input: { raw: { ...OK_TUTOR, strategy: 'ASSESS' }, context: tutorContext() },
  },
  {
    name: 'different strategy',
    input: { raw: { ...OK_TUTOR, strategy: 'EXPLAIN' }, context: tutorContext() },
  },
  {
    name: 'lowercase strategy',
    input: { raw: { ...OK_TUTOR, strategy: 'give_hint' }, context: tutorContext() },
  },
  {
    name: 'unknown emotion',
    input: { raw: { ...OK_TUTOR, emotion: 'sad' }, context: tutorContext() },
  },
  {
    name: 'unknown disposition',
    input: { raw: { ...OK_TUTOR, safetyDisposition: 'no' }, context: tutorContext() },
  },
  {
    name: 'too long',
    input: { raw: { ...OK_TUTOR, spokenText: 'b'.repeat(201) }, context: tutorContext() },
  },
  {
    name: 'url',
    input: { raw: { ...OK_TUTOR, spokenText: 'Try https://x.test' }, context: tutorContext() },
  },
  {
    name: 'personal info',
    input: { raw: { ...OK_TUTOR, spokenText: 'Where do you live?' }, context: tutorContext() },
  },
  {
    name: 'mastery judgment',
    input: { raw: { ...OK_TUTOR, spokenText: 'You mastered this!' }, context: tutorContext() },
  },
  {
    name: 'curriculum term outside the skill',
    input: {
      raw: { ...OK_TUTOR, spokenText: 'Now multiply the planks.' },
      context: tutorContext(),
    },
  },
  {
    name: 'several stray terms listed in term order',
    input: {
      raw: { ...OK_TUTOR, spokenText: 'Subtract, then add, then divide.' },
      context: tutorContext(),
    },
  },
  {
    name: 'allowed curriculum term',
    input: {
      raw: { ...OK_TUTOR, spokenText: 'Count them one at a time.' },
      context: tutorContext(),
    },
  },
  {
    name: 'country does not trip count',
    input: {
      raw: { ...OK_TUTOR, spokenText: 'A whole country of parrots!' },
      context: tutorContext({ allowedVocabulary: [] }),
    },
  },
  {
    name: 'representation on switch',
    input: {
      raw: { ...OK_TUTOR, strategy: 'SWITCH_REPRESENTATION', representation: 'VISUAL' },
      context: tutorContext({ strategy: 'SWITCH_REPRESENTATION' }),
    },
  },
  {
    name: 'representation not authored for skill',
    input: {
      raw: { ...OK_TUTOR, strategy: 'SWITCH_REPRESENTATION', representation: 'numeric' },
      context: tutorContext({ strategy: 'SWITCH_REPRESENTATION' }),
    },
  },
  {
    name: 'unknown representation',
    input: {
      raw: { ...OK_TUTOR, strategy: 'SWITCH_REPRESENTATION', representation: 'hologram' },
      context: tutorContext({ strategy: 'SWITCH_REPRESENTATION' }),
    },
  },
  {
    name: 'representation on a non-switch turn',
    input: { raw: { ...OK_TUTOR, representation: 'visual' }, context: tutorContext() },
  },
  {
    name: 'representation not a string',
    input: { raw: { ...OK_TUTOR, representation: 5 }, context: tutorContext() },
  },
  {
    name: 'empty representation is absent',
    input: { raw: { ...OK_TUTOR, representation: '' }, context: tutorContext() },
  },
  {
    name: 'gameplay fields from the model are dropped',
    input: { raw: { ...OK_TUTOR, coins: 50, correct: true }, context: tutorContext() },
  },
];

const HINT_LEVEL_CASES: CaseInput<{ hintLevel: number }>[] = [
  -2, 0, 1, 1.5, 2, 2.49, 3, 4, 5, 6, 99,
].map((hintLevel) => ({ name: `level ${hintLevel}`, input: { hintLevel } }));

const SKILL_IDS = [...SKILLS.map((skill) => skill.id), 'not-a-skill'];

const VOCABULARY_CASES: CaseInput<{ skillId: string }>[] = SKILL_IDS.map((skillId) => ({
  name: skillId,
  input: { skillId },
}));

const BANDS: AgeBandValue[] = ['SPROUT', 'PATHFINDER', 'EXPLORER'];
const CONTEXT_CASES: CaseInput<{ input: TutorContextInput }>[] = [
  ...SKILL_IDS.flatMap((skillId) =>
    [1, 4].map((hintLevel, index) => ({
      name: `${skillId} level ${hintLevel}`,
      input: { input: { ageBand: BANDS[index % 3], skillId, hintLevel } },
    })),
  ),
  {
    name: 'known and unknown prerequisites, quest copy, authored text',
    input: {
      input: {
        ageBand: 'EXPLORER',
        skillId: 'subtraction-within-ten',
        hintLevel: 5,
        masterySummaries: [
          { skillId: 'addition-within-ten', status: 'MASTERED' },
          { skillId: 'counting-sets', status: 'PROFICIENT' },
        ],
        questTitle: 'The Lighthouse Lamps',
        questStageTitle: 'Light the first lamp',
        authoredBaseText: 'Take away 3 of the 7 shells.',
      },
    },
  },
  {
    name: 'a developing prerequisite is not known',
    input: {
      input: {
        ageBand: 'SPROUT',
        skillId: 'classification',
        hintLevel: 2,
        masterySummaries: [{ skillId: 'observation', status: 'DEVELOPING' }],
      },
    },
  },
];

const STRAY_CASES: CaseInput<{ text: string; allowedVocabulary: string[] }>[] = [
  { name: 'none allowed', input: { text: 'Add and count', allowedVocabulary: [] } },
  {
    name: 'case-insensitive allow',
    input: { text: 'ADD then Count', allowedVocabulary: ['add', 'COUNT'] },
  },
  { name: 'address does not trip add', input: { text: 'An address', allowedVocabulary: [] } },
  {
    name: 'multi-word term',
    input: { text: 'Learn your times table and place value', allowedVocabulary: [] },
  },
];

function aiSafetySuite(): GoldenSuite {
  return {
    schemaVersion: GOLDEN_SCHEMA_VERSION,
    suite: 'ai-safety',
    description:
      'Companion and tutor output validation, tutor context assembly, strategy selection, and authored fallbacks.',
    sources: [
      'react/src/lib/ai/contentSafety.ts',
      'react/src/features/companion/schema.ts',
      'react/src/features/companion/fallback.ts',
      'react/src/features/companion/limits.ts',
      'react/src/features/tutor/schema.ts',
      'react/src/features/tutor/context.ts',
      'react/src/features/tutor/strategy.ts',
      'react/src/features/tutor/fallback.ts',
      'react/src/features/tutor/content/vocabulary.ts',
    ],
    notes: [
      'Lengths are UTF-16 code units (String.prototype.length): an emoji counts as 2.',
      'trim() uses the ECMAScript whitespace set, which includes U+FEFF.',
      'Regular expressions are non-unicode /i: ASCII case folding only, ASCII word boundaries.',
      'An array passes isRecord, so [] is rejected for a missing spokenText, not as a non-object.',
      'strategyForHintLevel rounds with Math.round (halves toward +infinity) before clamping to 1..5.',
      'validateCompanionTurn returns choice objects as given; these vectors carry only {id, label} choices (the Django port returns exactly those two fields).',
      'Unknown fields on a model response (rewards, mastery, next step) never appear in a validated turn.',
    ],
    functions: {
      containsUrl: vectors('contains_url', ['text'], TEXT_CASES, ({ text }) => containsUrl(text)),
      requestsPersonalInformation: vectors(
        'requests_personal_information',
        ['text'],
        TEXT_CASES,
        ({ text }) => requestsPersonalInformation(text),
      ),
      // OD-3 option B: the authoring-gate rule, requests only (safety advice passes).
      authoredCopyRequestsPersonalInformation: vectors(
        'authored_copy_requests_personal_information',
        ['text'],
        TEXT_CASES,
        ({ text }) => authoredCopyRequestsPersonalInformation(text),
      ),
      // OD-3: the folded copy itself, so the two languages fold identically.
      foldDisguises: vectors('fold_disguises', ['text'], TEXT_CASES, ({ text }) =>
        foldDisguises(text),
      ),
      claimsLearningJudgment: vectors(
        'claims_learning_judgment',
        ['text'],
        TEXT_CASES,
        ({ text }) => claimsLearningJudgment(text),
      ),
      normalizeEmotion: vectors('normalize_emotion', ['value'], EMOTION_CASES, ({ value }) =>
        normalizeEmotion(value),
      ),
      validateCompanionTurn: vectors(
        'validate_companion_turn',
        ['raw', 'context'],
        COMPANION_CASES,
        ({ raw, context }) => validateCompanionTurn(raw, context),
      ),
      validateTutorTurn: vectors(
        'validate_tutor_turn',
        ['raw', 'context'],
        TUTOR_CASES,
        ({ raw, context }) => validateTutorTurn(raw, context),
      ),
      disallowedCurriculumTerms: vectors(
        'disallowed_curriculum_terms',
        ['text', 'allowedVocabulary'],
        STRAY_CASES,
        ({ text, allowedVocabulary }) => disallowedCurriculumTerms(text, allowedVocabulary),
      ),
      strategyForHintLevel: vectors(
        'strategy_for_hint_level',
        ['hintLevel'],
        HINT_LEVEL_CASES,
        ({ hintLevel }) => strategyForHintLevel(hintLevel),
      ),
      allowedVocabularyForSkill: vectors(
        'allowed_vocabulary_for_skill',
        ['skillId'],
        VOCABULARY_CASES,
        ({ skillId }) => allowedVocabularyForSkill(skillId),
      ),
      isTutorableSkill: vectors(
        'is_tutorable_skill',
        ['skillId'],
        VOCABULARY_CASES,
        ({ skillId }) => isTutorableSkill(skillId),
      ),
      buildTutorContext: vectors('build_tutor_context', ['input'], CONTEXT_CASES, ({ input }) =>
        buildTutorContext(input),
      ),
      maxSpokenLengthByAgeBand: vectors(
        'max_spoken_length_by_age_band',
        [],
        [{ name: 'table', input: {} }],
        () => MAX_SPOKEN_LENGTH_BY_AGE_BAND,
      ),
      companionFallbackTurns: vectors(
        'companion_fallback_turns',
        [],
        [{ name: 'table', input: {} }],
        () => FALLBACK_TURNS,
      ),
      tutorFallbackTurns: vectors(
        'tutor_fallback_turns',
        [],
        [{ name: 'table', input: {} }],
        () => ({ ...FALLBACK_TUTOR_TURNS, REDIRECT: TUTOR_REDIRECT_TURN }),
      ),
    },
  };
}

export function buildGoldenSuites(): GoldenSuite[] {
  return [
    adventureEngineSuite(),
    rewardsSuite(),
    questsSuite(),
    masterySuite(),
    directorSuite(),
    directorContentSuite(),
    areaPuzzlesSuite(),
    aiSafetySuite(),
  ];
}

/** Repository-relative path to file text, exactly as committed. */
export function renderGoldenFiles(
  suites: GoldenSuite[] = buildGoldenSuites(),
): Record<string, string> {
  return Object.fromEntries(
    suites.map((suite) => [
      `${GOLDEN_DIR}/${suite.suite}.json`,
      `${JSON.stringify(suite, null, 2)}\n`,
    ]),
  );
}
