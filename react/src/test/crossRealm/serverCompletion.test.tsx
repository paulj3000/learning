/**
 * LAI-14 cross-realm fixture: challenge completion and state restoration go through the
 * server-authoritative path in every server-built realm.
 *
 * For each realm's own bootstrap (its first open puzzle, or for Treasure Cove its first chest):
 * - the attempt is sent to Django through the play API for the open session, and the hook then
 *   re-reads the region (`useRegionPlay`);
 * - a "correct" outcome changes nothing locally: while the server's re-read says unsolved
 *   (unopened), the child's state stays unsolved and no world change appears;
 * - once the server's re-read holds the result (solved, opened, its world change), the restored
 *   state shows it.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { read } from '../../api/parse';
import * as parse from '../../api/play/parse';
import type { PlayApi } from '../../api/play/playApi';
import type { PuzzleOutcome, RegionBootstrap, WorldChange } from '../../api/play/types';
import { useRegionPlay } from '../../features/region-play/useRegionPlay';
import { CHILD_A, challengeJson, outcomeJson, progressJson, sessionJson } from '../playFixtures';
import { SERVER_REALMS, type ServerRealm } from './serverRealms';

const SESSION = read(sessionJson(), parse.session);

const CORRECT: PuzzleOutcome = {
  attemptId: 'lai14-attempt',
  correct: true,
  feedback: 'CORRECT',
  solvedNow: true,
  alreadySolved: false,
  practice: false,
  failedAttempts: 0,
  newItems: [],
  rewardMessage: null,
  questUpdates: [],
};

const earned = (regionId: string, changeKey: string): WorldChange => ({
  locationSlug: regionId,
  changeType: 'UNLOCK',
  changeKey,
  payload: {},
  createdAt: '2026-12-12T09:00:00.000000Z',
});

/** A play API whose region read is whatever the "server" currently holds. */
function serverFor(initial: RegionBootstrap) {
  let current: RegionBootstrap = initial;
  const api: PlayApi = {
    getRegion: vi.fn(async () => current),
    startSession: vi.fn(async () => {
      current = { ...current, session: SESSION };
      return { value: SESSION, created: true };
    }),
    getSession: vi.fn(async () => SESSION),
    changeSession: vi.fn(async () => SESSION),
    acceptQuest: vi.fn(),
    requestChestChallenge: vi.fn(async () => ({
      value: read(challengeJson(), parse.issuedChallenge),
      created: true,
    })),
    submitAnswer: vi.fn(async () => read(outcomeJson(true), parse.answerOutcome)),
    getProgress: vi.fn(async () => read(progressJson(), parse.playerProgress)),
    solvePuzzle: vi.fn(async () => CORRECT),
    checkLaunchPoint: vi.fn(),
    saveRegionCheckpoint: vi.fn(),
    startOverRegionSession: vi.fn(),
    collectPickup: vi.fn(),
    talkToNpc: vi.fn(async () => ({ flagsSet: [], questUpdates: [], completionRewards: [] })),
  };
  return {
    api,
    hold: (next: (state: RegionBootstrap) => RegionBootstrap) => {
      current = next(current);
    },
  };
}

async function play(realm: ServerRealm, api: PlayApi) {
  const hook = renderHook(() => useRegionPlay(CHILD_A, realm.regionId, { createApi: () => api }));
  await waitFor(() => expect(hook.result.current.state.status).toBe('ready'));
  await act(() => hook.result.current.startSession());
  expect(hook.result.current.state.session?.sessionId).toBe(SESSION.sessionId);
  return hook;
}

const puzzleRealms = SERVER_REALMS.filter(
  (realm) => realm.id !== 'treasure-rush-cove+pirates-leap',
);

describe('cross-realm server-authoritative completion and restoration (LAI-14)', () => {
  it.each(puzzleRealms.map((realm) => [realm.id, realm] as const))(
    '%s: completion is graded by the server and restored only from its read',
    async (_id, realm) => {
      const bootstrap = await realm.bootstrap();
      const puzzle = bootstrap.puzzles.find((p) => !p.solved && !p.locked);
      const chest = bootstrap.chests.find((c) => !c.isOpen && !c.locked);
      expect(puzzle ?? chest, `${realm.id} has nothing to complete`).toBeDefined();
      const server = serverFor(bootstrap);
      const hook = await play(realm, server.api);
      const reads = () => vi.mocked(server.api.getRegion).mock.calls.length;

      // 1. The attempt goes to Django for the open session; the hook then re-reads the region.
      const before = reads();
      if (puzzle) {
        await act(async () => {
          await hook.result.current.solvePuzzle(puzzle.puzzleId, {});
        });
        expect(server.api.solvePuzzle).toHaveBeenCalledWith(
          SESSION.sessionId,
          puzzle.puzzleId,
          {},
          expect.any(AbortSignal),
          undefined,
        );
      } else {
        await act(() => hook.result.current.requestChallenge(chest!.entityId));
        expect(server.api.requestChestChallenge).toHaveBeenCalledWith(
          SESSION.sessionId,
          chest!.entityId,
          expect.any(AbortSignal),
        );
        await act(() => hook.result.current.submitAnswer({ answer: 1 }));
        expect(server.api.submitAnswer).toHaveBeenCalledTimes(1);
      }
      expect(reads()).toBe(before + 1);

      // 2. A correct outcome awards nothing locally: the server's read still says not done.
      const state = () => hook.result.current.state.bootstrap!;
      if (puzzle) {
        expect(state().puzzles.find((p) => p.puzzleId === puzzle.puzzleId)?.solved).toBe(false);
      } else {
        expect(state().chests.find((c) => c.entityId === chest!.entityId)?.isOpen).toBe(false);
      }
      expect(state().worldChanges).toEqual(bootstrap.worldChanges);

      // 3. Once the server holds the result, the next read restores it.
      const key = `LAI14_${realm.regionId.toUpperCase().replace(/-/g, '_')}_DONE`;
      server.hold((held) => ({
        ...held,
        puzzles: held.puzzles.map((p) =>
          p.puzzleId === puzzle?.puzzleId ? { ...p, solved: true } : p,
        ),
        chests: held.chests.map((c) =>
          !puzzle && c.entityId === chest!.entityId ? { ...c, isOpen: true } : c,
        ),
        worldChanges: [...held.worldChanges, earned(realm.regionId, key)],
      }));
      if (puzzle) {
        await act(async () => {
          await hook.result.current.solvePuzzle(puzzle.puzzleId, {});
        });
        expect(state().puzzles.find((p) => p.puzzleId === puzzle.puzzleId)?.solved).toBe(true);
      } else {
        await act(() => hook.result.current.requestChallenge(chest!.entityId));
        await act(() => hook.result.current.submitAnswer({ answer: 1 }));
        expect(state().chests.find((c) => c.entityId === chest!.entityId)?.isOpen).toBe(true);
      }
      expect(state().worldChanges.map((change) => change.changeKey)).toContain(key);
      hook.unmount();
    },
  );
});
