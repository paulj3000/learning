import { createApiClient } from '../client';
import { ApiError } from '../errors';
import { createPlayApi } from './playApi';
import type { AnswerSubmission } from './types';
import {
  ATTEMPT_ID,
  CHILD_A,
  SESSION_ID,
  bootstrapJson,
  challengeJson,
  errorJson,
  jsonResponse,
  outcomeJson,
  progressJson,
  questJson,
  sessionJson,
} from '../../test/playFixtures';
import { firepeakBootstrapJson, puzzleOutcomeJson } from '../../test/firepeakFixtures';

function setup(...responses: Response[]) {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  const client = createApiClient({ baseUrl: '', getAccessToken: async () => 'tok', fetch });
  return { api: createPlayApi(client, CHILD_A), fetch };
}

function sent(fetch: ReturnType<typeof setup>['fetch'], index = 0) {
  const [url, init] = fetch.mock.calls[index];
  return {
    url,
    method: init?.method,
    body: init?.body ? JSON.parse(init.body as string) : undefined,
  };
}

const child = `/api/v1/children/${CHILD_A}/`;

describe('3D Area puzzles in the play API (ADR-047, LAI-0812)', () => {
  it('reads a bootstrap from before puzzles existed as having none', async () => {
    const { api } = setup(jsonResponse(200, bootstrapJson()));
    const region = await api.getRegion('treasure-rush-cove');
    expect(region.puzzles).toEqual([]);
    expect(region.catalog).toEqual({ worldSlug: '', assets: [] });
    expect(region.npcs[0].dialogue).toEqual([]);
  });

  it('reads the parent’s platforming setting, and an older server as Standard (TR2-06)', async () => {
    const platforming = { setting: 'CHALLENGE', easiestAllowed: 'STANDARD' };
    const { api } = setup(
      jsonResponse(200, bootstrapJson({ platforming })),
      jsonResponse(200, bootstrapJson()),
      jsonResponse(
        200,
        bootstrapJson({ platforming: { setting: 'TURBO', easiestAllowed: 'RELAXED' } }),
      ),
    );
    expect((await api.getRegion('treasure-rush-cove')).platforming).toEqual(platforming);
    expect((await api.getRegion('treasure-rush-cove')).platforming).toEqual({
      setting: 'STANDARD',
      easiestAllowed: 'RELAXED',
    });
    await expect(api.getRegion('treasure-rush-cove')).rejects.toThrow();
  });

  it('reads the Area’s doubloon count and flags, and an older server as none (TR2-06)', async () => {
    const { api } = setup(
      jsonResponse(200, bootstrapJson({ doubloons: { found: 3, total: 20 } })),
      jsonResponse(200, bootstrapJson()),
    );
    const region = await api.getRegion('treasure-rush-cove');
    expect(region.doubloons).toEqual({ found: 3, total: 20 });
    expect(region.objects.every((o) => o.doubloon === false)).toBe(true);
    expect((await api.getRegion('treasure-rush-cove')).doubloons).toEqual({ found: 0, total: 0 });
  });

  it('reads Firepeak’s puzzles, dialogue and catalog', async () => {
    const { api } = setup(jsonResponse(200, firepeakBootstrapJson()));
    const region = await api.getRegion('firepeak-volcano');
    expect(region.puzzles.map((p) => p.kind)).toEqual([
      'OBSERVE_FEATURES',
      'PLACE_PLATFORMS',
      'VALVE_SEQUENCE',
      'COLLECT_OBJECT',
      'RETURN_TO_NPC',
    ]);
    expect(region.npcs[0].dialogue[0].nodeId).toBe('ember-greeting');
    expect(region.catalog.worldSlug).toBe('learning-adventure-island');
  });

  it('sends exactly the submission and reads the graded outcome', async () => {
    const { api, fetch } = setup(
      jsonResponse(200, puzzleOutcomeJson({ correct: false, feedback: 'TRY_AGAIN' })),
    );
    const outcome = await api.solvePuzzle(SESSION_ID, 'firepeak-steam', { sequence: ['a'] });
    expect(sent(fetch)).toEqual({
      url: `${child}sessions/${SESSION_ID}/puzzles/firepeak-steam/solve/`,
      method: 'POST',
      body: { submission: { sequence: ['a'] } },
    });
    expect(outcome.correct).toBe(false);
  });

  it('sends hintsUsed only when the host counted hints (issue #102)', async () => {
    const { api, fetch } = setup(jsonResponse(200, puzzleOutcomeJson()));
    await api.solvePuzzle(SESSION_ID, 'sort-cargo', { variantId: 'v1' }, undefined, {
      hintsUsed: 1,
    });
    expect(sent(fetch).body).toEqual({ submission: { variantId: 'v1' }, hintsUsed: 1 });
  });

  it('sends commitMethod only when a gameplay commit chose the answer (TR2-06)', async () => {
    const { api, fetch } = setup(
      jsonResponse(200, puzzleOutcomeJson()),
      jsonResponse(200, puzzleOutcomeJson()),
    );
    await api.solvePuzzle(SESSION_ID, 'creek', { variantId: 'v1' }, undefined, {
      hintsUsed: 0,
      commitMethod: 'LAND',
    });
    expect(sent(fetch).body).toEqual({
      submission: { variantId: 'v1' },
      hintsUsed: 0,
      commitMethod: 'LAND',
    });
    await api.solvePuzzle(SESSION_ID, 'creek', { variantId: 'v1' });
    expect(sent(fetch, 1).body).toEqual({ submission: { variantId: 'v1' } });
  });

  it('reads the skill practised, and an older server without it as null', async () => {
    const skill = { code: 'classification', title: 'Sorting into groups' };
    const { api } = setup(
      jsonResponse(200, puzzleOutcomeJson({ skillPracticed: skill })),
      jsonResponse(200, puzzleOutcomeJson()),
      jsonResponse(200, puzzleOutcomeJson({ skillPracticed: null })),
    );
    expect((await api.solvePuzzle(SESSION_ID, 'p', {})).skillPracticed).toEqual(skill);
    expect((await api.solvePuzzle(SESSION_ID, 'p', {})).skillPracticed).toBeNull();
    expect((await api.solvePuzzle(SESSION_ID, 'p', {})).skillPracticed).toBeNull();
  });

  it('loads an Area that publishes the issue #102 kinds even before a scene renders them', async () => {
    const json = firepeakBootstrapJson();
    const [first] = json.puzzles;
    const extra = (['NAVIGATE_ROUTE', 'SORT_ITEMS', 'SHARE_ITEMS'] as const).map((kind, i) => ({
      ...first,
      puzzleId: `new-${i}`,
      kind,
    }));
    const { api } = setup(jsonResponse(200, { ...json, puzzles: [...json.puzzles, ...extra] }));
    const region = await api.getRegion('firepeak-volcano');
    expect(region.puzzles.slice(-3).map((p) => p.kind)).toEqual([
      'NAVIGATE_ROUTE',
      'SORT_ITEMS',
      'SHARE_ITEMS',
    ]);
  });

  it('refuses a malformed outcome rather than guessing', async () => {
    const { api } = setup(jsonResponse(200, { correct: 'yes' }));
    await expect(api.solvePuzzle(SESSION_ID, 'p', {})).rejects.toBeInstanceOf(ApiError);
  });
});

describe('play API requests', () => {
  it('reads the region bootstrap', async () => {
    const { api, fetch } = setup(jsonResponse(200, bootstrapJson()));
    const region = await api.getRegion('treasure-rush-cove');
    expect(sent(fetch)).toEqual({
      url: `${child}regions/treasure-rush-cove/`,
      method: 'GET',
      body: undefined,
    });
    expect(region.chests[0]).toMatchObject({
      entityId: 'cove-chest',
      isOpen: false,
      challengeAvailable: true,
    });
    expect(region.npcs[0].npcId).toBe('pirate-pip');
    expect(region.objects[0].kind).toBe('SCENERY');
    expect(region.spawn?.checkpointId).toBe('cove-landing');
    expect(region.quests[0].status).toBe('AVAILABLE');
  });

  it('starts a session and tells created from resumed', async () => {
    const { api, fetch } = setup(
      jsonResponse(201, sessionJson()),
      jsonResponse(200, sessionJson()),
    );
    expect((await api.startSession('treasure-rush-cove')).created).toBe(true);
    expect((await api.startSession('treasure-rush-cove')).created).toBe(false);
    expect(sent(fetch)).toEqual({
      url: `${child}regions/treasure-rush-cove/session/`,
      method: 'POST',
      body: {},
    });
  });

  it('reads a session and changes its status', async () => {
    const { api, fetch } = setup(
      jsonResponse(200, sessionJson()),
      jsonResponse(200, sessionJson({ status: 'PAUSED' })),
    );
    await api.getSession(SESSION_ID);
    const paused = await api.changeSession(SESSION_ID, 'pause');
    expect(paused.status).toBe('PAUSED');
    expect(sent(fetch, 0).url).toBe(`${child}sessions/${SESSION_ID}/`);
    expect(sent(fetch, 1)).toEqual({
      url: `${child}sessions/${SESSION_ID}/pause/`,
      method: 'POST',
      body: {},
    });
  });

  it('refuses an action the API does not have, without calling it', async () => {
    const { api, fetch } = setup();
    await expect(api.changeSession(SESSION_ID, 'explode' as never)).rejects.toMatchObject({
      kind: 'invalid_request',
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('accepts a quest', async () => {
    const { api, fetch } = setup(
      jsonResponse(201, questJson({ status: 'ACTIVE', currentStageId: 'open-the-chest' })),
    );
    const accepted = await api.acceptQuest('treasure-rush-cove');
    expect(accepted).toMatchObject({ created: true, value: { status: 'ACTIVE' } });
    expect(sent(fetch).url).toBe(`${child}quests/treasure-rush-cove/accept/`);
  });

  it('requests a chest challenge, which has no answer', async () => {
    const { api, fetch } = setup(jsonResponse(201, challengeJson()));
    const { value } = await api.requestChestChallenge(SESSION_ID, 'cove-chest');
    expect(sent(fetch).url).toBe(`${child}sessions/${SESSION_ID}/chests/cove-chest/challenge/`);
    expect(value.challenge).toEqual({
      skillId: 'addition-within-ten',
      operation: 'ADD',
      operands: [2, 3],
      responseMode: 'CHOICE',
      choices: [3, 4, 5, 6],
    });
    expect(JSON.stringify(value)).not.toContain('"answer"');
  });

  it('submits only the accepted answer fields', async () => {
    const { api, fetch } = setup(jsonResponse(200, outcomeJson(true)));
    const submission = {
      answer: 5,
      hintLevel: 1,
      durationMs: 8400,
      correct: true,
    } as AnswerSubmission;
    const outcome = await api.submitAnswer(ATTEMPT_ID, submission);
    expect(sent(fetch)).toEqual({
      url: `${child}attempts/${ATTEMPT_ID}/answer/`,
      method: 'POST',
      body: { answer: 5, hintLevel: 1, durationMs: 8400 },
    });
    expect(outcome.correct).toBe(true);
    expect(outcome.newItems.map((item) => item.itemId)).toEqual(['golden-doubloon']);
    expect(outcome.questUpdates[0]).toMatchObject({ status: 'COMPLETED', justCompleted: true });
  });

  it('never sends a non-integer answer', async () => {
    const { api, fetch } = setup();
    await expect(api.submitAnswer(ATTEMPT_ID, { answer: 4.5 })).rejects.toMatchObject({
      kind: 'invalid_request',
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('reads progress', async () => {
    const { api, fetch } = setup(jsonResponse(200, progressJson()));
    const progress = await api.getProgress();
    expect(sent(fetch).url).toBe(`${child}progress/`);
    expect(progress.openedChests).toEqual([
      { regionId: 'treasure-rush-cove', entityId: 'cove-chest' },
    ]);
    expect(progress.inventory[0].item.category).toBe('KEEPSAKE');
    expect(progress.practice).toEqual([
      { objectiveCode: 'addition-within-ten', attempts: 2, correct: 1 },
    ]);
  });

  it('encodes ids so one cannot change the route', async () => {
    const { api, fetch } = setup(jsonResponse(200, bootstrapJson()));
    await api.getRegion('../progress');
    expect(sent(fetch).url).toBe(`${child}regions/..%2Fprogress/`);
    await expect(api.getRegion('')).rejects.toMatchObject({ code: 'empty_id' });
  });

  it('turns gameplay conflicts into typed errors', async () => {
    const { api } = setup(jsonResponse(409, errorJson('attempt_already_answered')));
    const error = await api.submitAnswer(ATTEMPT_ID, { answer: 5 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'conflict', code: 'attempt_already_answered' });
  });
});

describe('play API response checking', () => {
  it('rejects a response that breaks the contract, naming where', async () => {
    const broken = bootstrapJson({}, { isOpen: 'yes' });
    const { api } = setup(jsonResponse(200, broken));
    await expect(api.getRegion('treasure-rush-cove')).rejects.toMatchObject({
      kind: 'invalid_response',
      code: 'expected boolean at $.chests[0].isOpen',
    });
  });

  it('rejects an unknown status value', async () => {
    const { api } = setup(jsonResponse(200, sessionJson({ status: 'WON' })));
    await expect(api.getSession(SESSION_ID)).rejects.toMatchObject({ kind: 'invalid_response' });
  });

  it('reads the bank hints of a chest challenge (LAI-AI-22)', async () => {
    const { api } = setup(
      jsonResponse(201, challengeJson({ hints: ['Count the first pile, then keep going.'] })),
    );
    const { value } = await api.requestChestChallenge(SESSION_ID, 'cove-chest');
    expect(value.hints).toEqual(['Count the first pile, then keep going.']);
  });

  it('treats a challenge without hints as having none', async () => {
    const { api } = setup(jsonResponse(201, challengeJson()));
    const { value } = await api.requestChestChallenge(SESSION_ID, 'cove-chest');
    expect(value.hints).toEqual([]);
  });

  it.each([
    ['null', null],
    ['a string', 'Count the coins.'],
    ['an object', { text: 'Count the coins.' }],
    ['a number', 3],
  ])('ignores hints that are %s instead of failing the challenge', async (_label, hints) => {
    const { api } = setup(jsonResponse(201, challengeJson({ hints })));
    const { value } = await api.requestChestChallenge(SESSION_ID, 'cove-chest');
    expect(value.hints).toEqual([]);
    expect(value.challenge.operation).toBe('ADD');
  });

  it('drops unusable hint entries and keeps the good ones', async () => {
    const hints = [
      42,
      '',
      '   ',
      null,
      'x'.repeat(301),
      '  Count   the coins\n slowly. ',
      'Count the coins slowly.',
      { text: 'no' },
      'Look at each pile \u2014 then count.',
      'Third.',
      'Fourth is past the cap.',
    ];
    const { api } = setup(jsonResponse(201, challengeJson({ hints })));
    const { value } = await api.requestChestChallenge(SESSION_ID, 'cove-chest');
    expect(value.hints).toEqual([
      'Count the coins slowly.',
      'Look at each pile, then count.',
      'Third.',
    ]);
    for (const hint of value.hints ?? []) expect(hint).not.toContain('\u2014');
  });

  it('rejects a float where the contract has an integer', async () => {
    const { api } = setup(jsonResponse(201, challengeJson({ attemptNumber: 1.5 })));
    await expect(api.requestChestChallenge(SESSION_ID, 'cove-chest')).rejects.toMatchObject({
      kind: 'invalid_response',
    });
  });
});

describe("Pip's Missing Treasure requests (TR-14)", () => {
  const empty = { flagsSet: [], questUpdates: [], completionRewards: [] };
  const key = {
    itemId: 'old-brass-key',
    displayName: 'Old Brass Key',
    description: 'A heavy key.',
    category: 'QUEST_ITEM',
    assetId: '',
  };

  it('reads chest locks, presentations, clues and pickups, and defaults them for an older server', async () => {
    const { pipsBootstrapJson } = await import('../../test/playFixtures');
    const { api } = setup(
      jsonResponse(200, pipsBootstrapJson()),
      jsonResponse(200, bootstrapJson()),
    );
    const region = await api.getRegion('treasure-rush-cove');
    const beach = region.chests.find((c) => c.entityId === 'cove-beach-chest');
    expect(beach).toMatchObject({
      locked: true,
      lockReason: 'PROGRESS',
      requiredItemId: 'old-brass-key',
    });
    const pedestal = region.chests.find((c) => c.entityId === 'cove-ruins-pedestal');
    expect(pedestal?.presentation).toBe('PUZZLE');
    expect(pedestal?.answerEntityIds).toHaveLength(3);
    expect(region.objects[0]).toMatchObject({ pickup: true, collected: false });

    const older = await api.getRegion('treasure-rush-cove');
    expect(older.chests[0]).toMatchObject({
      presentation: 'CHEST',
      sortOrder: 0,
      locked: false,
      lockReason: null,
      requiredItemId: null,
      answerEntityIds: [],
      clue: '',
    });
    expect(older.objects[0]).toMatchObject({ pickup: false, collected: false });
  });

  it('picks up through the session and tells a new pickup from a repeat', async () => {
    const body = {
      entityId: 'cove-brass-key',
      pickedUp: true,
      collected: true,
      newItems: [key],
      rewardMessage: 'You found an Old Brass Key!',
      questUpdates: [],
      completionRewards: [],
    };
    const { api, fetch } = setup(
      jsonResponse(201, body),
      jsonResponse(200, { ...body, pickedUp: false, newItems: [], rewardMessage: null }),
    );
    const first = await api.collectPickup(SESSION_ID, 'cove-brass-key');
    expect(sent(fetch)).toEqual({
      url: `${child}sessions/${SESSION_ID}/pickups/cove-brass-key/`,
      method: 'POST',
      body: {},
    });
    expect(first.created).toBe(true);
    expect(first.value.newItems[0]?.itemId).toBe('old-brass-key');
    const again = await api.collectPickup(SESSION_ID, 'cove-brass-key');
    expect(again.created).toBe(false);
    expect(again.value.pickedUp).toBe(false);
  });

  it('tells the server about talking to an NPC and reads the quest it completed', async () => {
    const done = {
      flagsSet: ['cove-treasure-returned'],
      questUpdates: [
        {
          questId: 'pips-missing-treasure',
          status: 'COMPLETED',
          currentStageId: 'return-to-pip',
          justCompleted: true,
          newlyCompletedObjectiveIds: ['cove-return-to-pip'],
        },
      ],
      completionRewards: [
        {
          ruleId: 'reward-pips',
          items: [{ ...key, itemId: 'treasure-cove-explorer', category: 'KEEPSAKE' }],
          message: 'Explorer!',
        },
      ],
    };
    const { api, fetch } = setup(jsonResponse(200, done), jsonResponse(200, empty));
    const outcome = await api.talkToNpc(SESSION_ID, 'cove-pip');
    expect(sent(fetch).url).toBe(`${child}sessions/${SESSION_ID}/npcs/cove-pip/talk/`);
    expect(outcome.questUpdates[0]?.justCompleted).toBe(true);
    expect(outcome.completionRewards[0]?.items[0]?.itemId).toBe('treasure-cove-explorer');
    expect(await api.talkToNpc(SESSION_ID, 'cove-pip')).toEqual(empty);
  });

  it('reads the completion rewards an answer earned, and none from an older server', async () => {
    const { api } = setup(
      jsonResponse(200, { ...outcomeJson(true), completionRewards: [] }),
      jsonResponse(200, outcomeJson(true)),
    );
    expect((await api.submitAnswer(ATTEMPT_ID, { answer: 5 })).completionRewards).toEqual([]);
    expect((await api.submitAnswer(ATTEMPT_ID, { answer: 5 })).completionRewards).toEqual([]);
  });
});

describe('WSE region visits in the play API (ADR-087)', () => {
  const LOOKOUT = 'treasure-rush-cove:cove-lookout';

  it('reads a session without the engine’s fields exactly as before', async () => {
    const { api } = setup(jsonResponse(200, sessionJson()));
    const session = await api.getSession(SESSION_ID);
    expect(session).not.toHaveProperty('checkpointId');
    expect(session).not.toHaveProperty('actions');
  });

  it('reads the visit’s checkpoint and choices, dropping an unknown choice', async () => {
    const { api } = setup(
      jsonResponse(
        200,
        sessionJson({ checkpointId: LOOKOUT, actions: ['CONTINUE', 'EXPLODE', 'GO_BACK'] }),
      ),
    );
    const session = await api.getSession(SESSION_ID);
    expect(session.checkpointId).toBe(LOOKOUT);
    expect(session.actions).toEqual(['CONTINUE', 'GO_BACK']);
  });

  it('lists every authored checkpoint only when the bootstrap sends them', async () => {
    const lookout = { checkpointId: 'cove-lookout', label: 'the lookout', x: 4, z: -6, yaw: 1 };
    const { api } = setup(
      jsonResponse(200, bootstrapJson()),
      jsonResponse(200, bootstrapJson({ checkpoints: [lookout] })),
    );
    expect(await api.getRegion('treasure-rush-cove')).not.toHaveProperty('checkpoints');
    expect((await api.getRegion('treasure-rush-cove')).checkpoints).toEqual([lookout]);
  });

  it('saves a checkpoint into the visit with only its id', async () => {
    const { api, fetch } = setup(jsonResponse(200, sessionJson({ checkpointId: LOOKOUT })));
    const saved = await api.saveRegionCheckpoint(SESSION_ID, LOOKOUT);
    expect(sent(fetch)).toEqual({
      url: `${child}sessions/${SESSION_ID}/checkpoint/`,
      method: 'POST',
      body: { checkpointId: LOOKOUT },
    });
    expect(saved.checkpointId).toBe(LOOKOUT);
  });

  it('starts a visit over with a request id and reads the visit set aside', async () => {
    const fresh = sessionJson({ sessionId: ATTEMPT_ID, checkpointId: null, actions: ['CONTINUE'] });
    const { api, fetch } = setup(
      jsonResponse(201, {
        session: fresh,
        created: true,
        replayed: false,
        abandonedSessionId: SESSION_ID,
      }),
      jsonResponse(409, errorJson('start_over_not_allowed')),
    );
    const outcome = await api.startOverRegionSession(SESSION_ID, 'req-1');
    expect(sent(fetch)).toEqual({
      url: `${child}sessions/${SESSION_ID}/start-over/`,
      method: 'POST',
      body: { requestId: 'req-1' },
    });
    expect(outcome.session.sessionId).toBe(ATTEMPT_ID);
    expect(outcome.abandonedSessionId).toBe(SESSION_ID);
    await expect(api.startOverRegionSession(SESSION_ID, 'req-2')).rejects.toMatchObject({
      kind: 'conflict',
      code: 'start_over_not_allowed',
    });
  });
});
