/**
 * Regression coverage for presentation events hosts rely on for sound, animation and HUD cues
 * (2026-12-04 audit). Each component's behaviour is tested in its own file; these tests pin the
 * event names and payloads that had no assertion, so a rename or a dropped emit fails here.
 * Presentation events never carry progress (claims do), so nothing here grades anything.
 */
import { describe, expect, it } from 'vitest';
import { signalBoard } from './common';
import { ChestsService } from './chests';
import { DoorsService } from './doors';
import { PlatformsService } from './platforms';
import { registerGameplayComponents } from './registerGameplayComponents';
import { createHarness } from './testHarness';
import { TriggersService } from './triggers';

const harness = () => createHarness(registerGameplayComponents);
const origin = { x: 0, y: 0, z: 0 };

describe('presentation event contract (regression)', () => {
  it('ChestBlocked names the reason: TOO_FAR, then LOCKED_BY_CHALLENGE', async () => {
    const h = harness();
    await h.start([
      {
        id: 'gameplay.chests',
        config: { chests: [{ id: 'chest.gated', position: origin, challengeGated: true }] },
      },
    ]);
    const api = h.runtime.services.require(ChestsService);
    h.setPlayer({ x: 50, y: 0, z: 50 });
    api.requestOpen('chest.gated');
    h.setPlayer(origin);
    api.requestOpen('chest.gated');
    expect(h.eventsNamed('ChestBlocked')).toEqual([
      { chestId: 'chest.gated', reason: 'TOO_FAR' },
      { chestId: 'chest.gated', reason: 'LOCKED_BY_CHALLENGE' },
    ]);
    api.requestOpen('unknown');
    expect(h.eventsNamed('ChestBlocked')).toHaveLength(2);
    h.dispose();
  });

  it('DoorStateChanged reports each phase once: UNLOCKED, OPENING, OPEN, CLOSING, UNLOCKED', async () => {
    const h = harness();
    await h.start([
      {
        id: 'gameplay.doors',
        config: {
          doors: [
            {
              id: 'door.gate',
              position: origin,
              size: { x: 2, y: 3, z: 0.4 },
              requirementId: 'quest.key',
            },
          ],
        },
      },
    ]);
    const api = h.runtime.services.require(DoorsService);
    h.setPlayer({ x: 5, y: 0, z: 5 });
    h.advance(0.1);
    expect(h.eventsNamed('DoorStateChanged')).toEqual([]);
    signalBoard(h.runtime).set('quest.key', true);
    h.advance(0.1);
    api.requestOpen('door.gate');
    h.advance(1.5);
    api.requestClose('door.gate');
    h.advance(1.5);
    expect(h.eventsNamed('DoorStateChanged')).toEqual([
      { doorId: 'door.gate', state: 'UNLOCKED' },
      { doorId: 'door.gate', state: 'OPENING' },
      { doorId: 'door.gate', state: 'OPEN' },
      { doorId: 'door.gate', state: 'CLOSING' },
      { doorId: 'door.gate', state: 'UNLOCKED' },
    ]);
    h.dispose();
  });

  it('SwitchToggled carries the new state on each toggle, and nothing when too far', async () => {
    const h = harness();
    await h.start([
      { id: 'gameplay.triggers', config: { switches: [{ id: 'switch.a', position: origin }] } },
    ]);
    const api = h.runtime.services.require(TriggersService);
    h.setPlayer({ x: 1, y: 0, z: 0 });
    api.toggle('switch.a');
    api.toggle('switch.a');
    h.setPlayer({ x: 30, y: 0, z: 0 });
    api.toggle('switch.a');
    expect(h.eventsNamed('SwitchToggled')).toEqual([
      { switchId: 'switch.a', on: true },
      { switchId: 'switch.a', on: false },
    ]);
    h.dispose();
  });

  it('PuzzleProgress counts up with the total, and a restart at step one reports progress 1', async () => {
    const h = harness();
    await h.start([
      {
        id: 'gameplay.puzzles',
        config: {
          puzzles: [
            {
              id: 'puz.seq',
              kind: 'SEQUENCE',
              steps: ['p1', 'p2', 'p3'],
              alternativeActionId: 'action.skip.by.button',
            },
          ],
        },
      },
    ]);
    const board = signalBoard(h.runtime);
    board.set('p1', true);
    board.set('p2', true);
    board.set('p1', false);
    board.set('p1', true);
    board.set('p2', false);
    board.set('p2', true);
    board.set('p3', true);
    expect(h.eventsNamed('PuzzleProgress')).toEqual([
      { puzzleId: 'puz.seq', progress: 1, total: 3 },
      { puzzleId: 'puz.seq', progress: 2, total: 3 },
      { puzzleId: 'puz.seq', progress: 1, total: 3 },
      { puzzleId: 'puz.seq', progress: 2, total: 3 },
      { puzzleId: 'puz.seq', progress: 3, total: 3 },
    ]);
    expect(h.eventsNamed('PuzzleReset')).toEqual([{ puzzleId: 'puz.seq' }]);
    h.dispose();
  });

  it('PlatformGoalReached fires once per goal alongside the course.completed claim', async () => {
    const h = harness();
    await h.start([
      {
        id: 'gameplay.checkpoints',
        config: {
          checkpoints: [{ id: 'cp.1', courseId: 'course.a', position: origin, label: 'the dock' }],
          goals: [
            { id: 'goal.a', courseId: 'course.a', rect: { minX: 20, maxX: 22, minZ: -1, maxZ: 1 } },
          ],
        },
      },
    ]);
    h.setPlayer({ x: 21, y: 0, z: 0 });
    h.advance(0.1);
    h.advance(0.1);
    h.setPlayer({ x: 40, y: 0, z: 0 });
    h.advance(0.1);
    h.setPlayer({ x: 21, y: 0, z: 0 });
    h.advance(0.1);
    expect(h.eventsNamed('PlatformGoalReached')).toEqual([{ goalId: 'goal.a' }]);
    expect(h.claimsOfType('course.completed').map((c) => c.payload)).toEqual([
      { courseId: 'course.a', goalId: 'goal.a' },
    ]);
    h.dispose();
  });

  it('PlatformLaunch carries the bounce height, once per landing, with PlayerBounced', async () => {
    const h = harness();
    await h.start([
      {
        id: 'gameplay.platforms',
        config: {
          platforms: [
            { id: 'pad', position: origin, size: { x: 3, y: 0.4, z: 3 }, bounceHeight: 2.5 },
          ],
        },
      },
    ]);
    h.setPlayer({ x: 0, y: 0.4, z: 0 }, 'pad');
    h.advance(0.2);
    h.setPlayer({ x: 10, y: 3, z: 0 });
    h.advance(0.1);
    h.setPlayer({ x: 0, y: 0.4, z: 0 }, 'pad');
    h.advance(0.1);
    expect(h.eventsNamed('PlatformLaunch')).toEqual([
      { platformId: 'pad', height: 2.5 },
      { platformId: 'pad', height: 2.5 },
    ]);
    expect(h.eventsNamed('PlayerBounced')).toHaveLength(2);
    expect(h.runtime.services.require(PlatformsService).consumeLaunch()).toEqual({
      platformId: 'pad',
      height: 2.5,
    });
    h.dispose();
  });

  it('JumpRouteChosen names the route and whether it is the accessible one, once per challenge', async () => {
    const challenge = {
      challengeId: 'jc.river',
      routes: [
        {
          routeId: 'route.stones',
          kind: 'JUMP',
          start: { minX: 0, maxX: 2, minZ: 0, maxZ: 2 },
          goal: { minX: 10, maxX: 12, minZ: 0, maxZ: 2 },
        },
        {
          routeId: 'route.bridge',
          kind: 'ACCESSIBLE',
          start: { minX: 0, maxX: 2, minZ: 5, maxZ: 7 },
          goal: { minX: 10, maxX: 12, minZ: 5, maxZ: 7 },
        },
      ],
    };
    const walk = harness();
    const jump = harness();
    for (const h of [walk, jump]) {
      await h.start([{ id: 'gameplay.jumpChallenges', config: { challenges: [challenge] } }]);
    }
    walk.setPlayer({ x: 1, y: 0, z: 6 });
    walk.advance(0.1);
    walk.setPlayer({ x: 1, y: 0, z: 1 });
    walk.advance(0.1);
    jump.setPlayer({ x: 1, y: 0, z: 1 });
    jump.advance(0.1);
    expect(walk.eventsNamed('JumpRouteChosen')).toEqual([
      { challengeId: 'jc.river', routeId: 'route.bridge', accessible: true },
    ]);
    expect(jump.eventsNamed('JumpRouteChosen')).toEqual([
      { challengeId: 'jc.river', routeId: 'route.stones', accessible: false },
    ]);
    walk.dispose();
    jump.dispose();
  });
});
