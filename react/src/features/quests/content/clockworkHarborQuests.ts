import type { QuestDefinition } from '../types';

/**
 * Clockwork Harbor's quests (`docs/regions/clockwork.md` sections 6 and 10).
 *
 * Section 6 requires the harbor to "use the shared LAI quest system" rather
 * than grow one of its own, so this is an ordinary `QuestDefinition` beside
 * the island's existing four, and it obeys the same two authoring rules
 * `islandQuests.ts` states:
 *
 * 1. Every objective must be satisfiable by content that exists today. The
 *    island's adaptive entrance serves one of the three lighthouse variants by
 *    Learning Profile level (`resolveAdventureForSkillLevel`: counting 1,
 *    groups 3, two-step 5), and every variant records the same
 *    `CLOCKWORK_LIGHTHOUSE_FIXED`. So `restart-the-machine` is a `BUILD` on
 *    that world change, not a `SOLVE` naming one variant, which a child served
 *    another variant could never complete (owner decision OD-39, 2026-12-14).
 *    The key is protected (OD-41): only the three variants record it, through
 *    the server's graded step, so a forged write cannot complete the stage.
 *    `questReachability.test.ts` guards both rules for every quest.
 * 2. A branch never leads somewhere harder to leave than the path it skipped.
 *    The branch here lets a child who already lit the lighthouse - by walking
 *    into it and using the machine, before ever speaking to the Harbor Master
 *    - skip straight to the end rather than being asked to do it twice.
 */
export const CLOCKWORK_HARBOR_QUESTS: QuestDefinition[] = [
  {
    id: 'light-the-harbor',
    title: 'The Dark Lighthouse',
    summary: 'Help the Harbor Master get the lighthouse turning again.',
    giverNpcId: 'harbor-master',
    /*
      PATHFINDER and EXPLORER, by owner decision OD-38 (2026-12-14), which
      removed SPROUT. Since OD-39 the repair stage is a BUILD on the world
      change every variant records, so any variant a listed band is served
      completes it. A Sprout's progress already recorded is kept and stays in
      their journal; the counting variant still serves Sprouts and records the
      key, so a Sprout on the quest can still finish it.
    */
    ageBands: ['PATHFINDER', 'EXPLORER'],
    prerequisites: [{ type: 'ALWAYS' }],
    entryStageId: 'hear-the-harbor-master-out',
    stages: [
      {
        id: 'hear-the-harbor-master-out',
        title: 'Ask the Harbor Master about the gate',
        objectives: [
          {
            id: 'lighthouse-talk-to-harbor-master',
            kind: 'TALK_TO',
            npcId: 'harbor-master',
            memoryFlag: 'heardAboutLighthouse',
            label: 'Talk to the Harbor Master on the docks',
          },
        ],
        branches: [
          {
            conditions: [{ type: 'WORLD_CHANGE', changeKey: 'CLOCKWORK_LIGHTHOUSE_FIXED' }],
            nextStageId: 'the-lamp-turns-again',
          },
        ],
        nextStageId: 'restart-the-machine',
      },
      {
        id: 'restart-the-machine',
        title: 'Get the lighthouse machine running',
        objectives: [
          {
            // The id is kept from the SOLVE it replaced (OD-39), so a recorded
            // completion still names it.
            id: 'lighthouse-solve',
            kind: 'BUILD',
            changeKey: 'CLOCKWORK_LIGHTHOUSE_FIXED',
            label: 'Power up the machine inside the lighthouse',
          },
        ],
        branches: [
          {
            conditions: [{ type: 'WORLD_CHANGE', changeKey: 'CLOCKWORK_LIGHTHOUSE_FIXED' }],
            nextStageId: 'the-lamp-turns-again',
          },
        ],
        nextStageId: 'the-lamp-turns-again',
      },
      {
        id: 'the-lamp-turns-again',
        title: 'See the harbor gate open',
        objectives: [
          {
            id: 'lighthouse-world-change',
            kind: 'BUILD',
            changeKey: 'CLOCKWORK_LIGHTHOUSE_FIXED',
            label: 'The lighthouse turns again',
          },
        ],
      },
    ],
    completion: {
      journalNote:
        'You got the lighthouse turning again. Its beam sweeps the water, and the harbor gate is open.',
      setsNpcMemoryFlags: [
        { npcId: 'harbor-master', flags: ['lighthouseLit'] },
        // Professor Ticktock has a line that only makes sense afterwards, and
        // nothing else would ever set it.
        { npcId: 'professor-ticktock', flags: ['lighthouseLit'] },
      ],
    },
  },
];
