import type { AdventureDefinition } from '../engine/types';

/**
 * "Repair the Moonlight Bridge", authored in full in
 * docs/ADVENTURE_ENGINE.md. Targets Pathfinders (ages 5-6) only for this
 * first authored adventure — see the Phase 3 plan's scope note. No AI is
 * involved: every prompt, option, and hint below is fixed, deterministic
 * copy (docs/ROADMAP.md Phase 3 "author one complete ... adventure without
 * AI"; AI-assisted variation arrives in Phase 4).
 */
/*
 * LAI-NAV-01 (owner QA finding 6, 2026-12-06): the steps now show the bridge (`scene`): its four
 * gaps (start, middle, two near the end, as the hint ladder already said), then the one gap left
 * for the final plank. The opening says what the child will do. Step ids, answers, transitions
 * and BRIDGE_REPAIRED are unchanged (LAI 06 confirmed; version stays 1).
 */
export const REPAIR_THE_MOONLIGHT_BRIDGE: AdventureDefinition = {
  slug: 'repair-the-moonlight-bridge',
  version: 1,
  title: 'Repair the Moonlight Bridge',
  locationSlug: 'pirate-builder-bay',
  ageBands: ['PATHFINDER'],
  entryStepId: 'inspect-bridge',
  steps: [
    {
      id: 'inspect-bridge',
      type: 'NARRATIVE',
      objectiveIds: [],
      presentation: {
        kind: 'narrative',
        speaker: 'Pirate Pip',
        text: 'Ahoy! The Moonlight Bridge into the bay has planks missing, so nobody can cross. Will you help me count the gaps, pick the planks and fix it?',
        scene: { kind: 'bridge', planks: 9, missing: [0, 4, 7, 8] },
      },
      transitions: [{ when: 'always', nextStepId: 'count-planks' }],
      fallback: { text: 'The bridge into the bay needs repairing.' },
    },
    {
      id: 'count-planks',
      type: 'NUMBER_INPUT',
      objectiveIds: ['counting-sets'],
      presentation: {
        kind: 'number-input',
        prompt: 'Look at the bridge. Each gap has a yellow circle. How many planks are missing?',
        correctValue: 4,
        scene: { kind: 'bridge', planks: 9, missing: [0, 4, 7, 8] },
      },
      transitions: [
        { when: 'correct', nextStepId: 'choose-bundle' },
        { when: 'incorrect', nextStepId: 'count-planks' },
      ],
      hintPolicy: {
        ladder: [
          "You can do this! Let's count the missing planks together.",
          'Look closely at the gaps in the bridge deck.',
          'Try touching each gap and counting out loud: one, two, three...',
          'There are gaps at the start, the middle, and two more near the end.',
          'There are 4 missing planks. Type 4 to keep going.',
        ],
      },
      fallback: { text: 'There are 4 missing planks.' },
    },
    {
      id: 'choose-bundle',
      type: 'CHOICE',
      objectiveIds: ['addition-within-ten'],
      presentation: {
        kind: 'choice',
        prompt: 'Which bundle of planks adds up to the number of gaps in the bridge?',
        scene: { kind: 'bridge', planks: 9, missing: [0, 4, 7, 8] },
        options: [
          { id: 'bundle-2-2', label: '2 planks and 2 planks', groups: [2, 2] },
          { id: 'bundle-1-2', label: '1 plank and 2 planks', groups: [1, 2] },
          { id: 'bundle-3-3', label: '3 planks and 3 planks', groups: [3, 3] },
        ],
        correctOptionId: 'bundle-2-2',
      },
      transitions: [
        { when: 'correct', nextStepId: 'order-planks' },
        { when: 'incorrect', nextStepId: 'choose-bundle' },
      ],
      hintPolicy: {
        ladder: [
          "You've got this! Which bundle makes the planks we need?",
          'Pirate Pip needs 4 planks in total.',
          'Add the two numbers in each bundle together.',
          '2 planks plus 2 planks makes 4 planks.',
          'The bundle with 2 planks and 2 planks is the one you need.',
        ],
      },
      fallback: { text: 'The bundle with 2 planks and 2 planks makes 4 planks.' },
    },
    {
      id: 'order-planks',
      type: 'ORDERING',
      objectiveIds: ['comparing-lengths'],
      presentation: {
        kind: 'ordering',
        prompt: 'Put the planks in order from shortest to longest.',
        items: [
          { id: 'medium-plank', label: 'Medium plank' },
          { id: 'long-plank', label: 'Long plank' },
          { id: 'short-plank', label: 'Short plank' },
        ],
        correctOrder: ['short-plank', 'medium-plank', 'long-plank'],
      },
      transitions: [
        { when: 'correct', nextStepId: 'instruction-one' },
        { when: 'incorrect', nextStepId: 'order-planks' },
      ],
      hintPolicy: {
        ladder: [
          "Nice work so far! Let's put these planks in order.",
          'Look at how long each plank is.',
          'Find the shortest plank first, then work up to the longest.',
          'The short plank goes first, then the medium plank.',
          'Shortest, then medium, then longest: that is the order.',
        ],
      },
      fallback: { text: 'Shortest, then medium, then longest.' },
    },
    {
      id: 'instruction-one',
      type: 'NARRATIVE',
      objectiveIds: [],
      presentation: {
        kind: 'narrative',
        speaker: 'Pirate Pip',
        text: 'First, hold the plank steady against the gap.',
      },
      transitions: [{ when: 'always', nextStepId: 'instruction-two' }],
      fallback: { text: 'First, hold the plank steady against the gap.' },
    },
    {
      id: 'instruction-two',
      type: 'NARRATIVE',
      objectiveIds: [],
      presentation: {
        kind: 'narrative',
        speaker: 'Pirate Pip',
        text: 'Next, line up the nail holes with the beam.',
      },
      transitions: [{ when: 'always', nextStepId: 'instruction-three' }],
      fallback: { text: 'Next, line up the nail holes with the beam.' },
    },
    {
      id: 'instruction-three',
      type: 'NARRATIVE',
      objectiveIds: [],
      presentation: {
        kind: 'narrative',
        speaker: 'Pirate Pip',
        text: 'Last, hammer the nail in firmly. Three gaps are fixed. Now, where does the final plank go?',
        scene: { kind: 'bridge', planks: 9, missing: [4], repaired: [0, 7, 8] },
      },
      transitions: [{ when: 'always', nextStepId: 'place-final-plank' }],
      fallback: { text: 'Last, hammer the nail in firmly.' },
    },
    {
      id: 'place-final-plank',
      type: 'CHOICE',
      objectiveIds: ['following-instructions'],
      presentation: {
        kind: 'choice',
        prompt: 'Look at the bridge. Where does the final plank go?',
        scene: { kind: 'bridge', planks: 9, missing: [4], repaired: [0, 7, 8] },
        options: [
          { id: 'left-gap', label: 'The left gap' },
          { id: 'middle-gap', label: 'The middle gap' },
          { id: 'right-gap', label: 'The right gap' },
        ],
        correctOptionId: 'middle-gap',
      },
      transitions: [
        { when: 'correct', nextStepId: 'bridge-repaired' },
        { when: 'incorrect', nextStepId: 'place-final-plank' },
      ],
      hintPolicy: {
        ladder: [
          'Almost there! One more plank to place.',
          'Look for the last empty gap in the bridge.',
          'Look at the middle of the bridge. Is that gap still empty?',
          'The gap right in the middle is still empty.',
          'Place the final plank in the middle gap.',
        ],
      },
      fallback: { text: 'The final plank goes in the middle gap.' },
    },
    {
      id: 'bridge-repaired',
      type: 'WORLD_CHANGE',
      objectiveIds: [],
      presentation: {
        kind: 'world-change',
        text: 'The last plank slides into place. The Moonlight Bridge is repaired!',
        payload: {
          changeType: 'REPAIR',
          changeKey: 'BRIDGE_REPAIRED',
          locationSlug: 'pirate-builder-bay',
        },
      },
      transitions: [{ when: 'always', nextStepId: 'complete' }],
      fallback: { text: 'The Moonlight Bridge is repaired!' },
    },
    {
      id: 'complete',
      type: 'COMPLETE',
      objectiveIds: [],
      presentation: {
        kind: 'complete',
        text: 'You repaired the Moonlight Bridge! The path across Pirate Builder Bay is open.',
      },
      transitions: [],
      fallback: { text: 'You repaired the Moonlight Bridge!' },
    },
  ],
};
