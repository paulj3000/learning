import { describe, expect, it } from 'vitest';
import { isArrivalRegionId, resolveArrival, type ArrivalCheckpoint } from './arrival';

const CHECKPOINTS: ArrivalCheckpoint[] = [
  { id: 'castle:entrance', regionId: 'castle', x: -12, z: 0 },
  { id: 'castle:hall', regionId: 'castle', x: 0, z: 0 },
  { id: 'castle:library', regionId: 'castle', x: 7, z: -6 },
  { id: 'room:entry', regionId: 'room', x: 0, z: 4 },
];

describe('resolveArrival (NAV-ENGINE-04b)', () => {
  it('arrives at the checkpoint nearest the door back to the scene the child came from', () => {
    const arrival = resolveArrival('castle', CHECKPOINTS, [{ x: 9.9, z: -2.7 }], 'room:entry');
    expect(arrival).toEqual({ checkpoint: CHECKPOINTS[2], reason: 'portal' });
  });

  it('lets a portal arrival win over a saved checkpoint in the same scene', () => {
    const arrival = resolveArrival('castle', CHECKPOINTS, [{ x: 9.9, z: -2.7 }], 'castle:entrance');
    expect(arrival.checkpoint.id).toBe('castle:library');
  });

  it('uses the nearest of several return anchors', () => {
    const anchors = [
      { x: 9.9, z: -2.7 },
      { x: -11, z: 1 },
    ];
    expect(resolveArrival('castle', CHECKPOINTS, anchors, undefined).checkpoint.id).toBe(
      'castle:entrance',
    );
  });

  it('keeps the saved checkpoint when the child did not come through a portal', () => {
    expect(resolveArrival('castle', CHECKPOINTS, [], 'castle:hall')).toEqual({
      checkpoint: CHECKPOINTS[1],
      reason: 'saved',
    });
  });

  it("falls back to the scene's first checkpoint for a saved checkpoint of another scene", () => {
    expect(resolveArrival('castle', CHECKPOINTS, [], 'room:entry')).toEqual({
      checkpoint: CHECKPOINTS[0],
      reason: 'first',
    });
    expect(resolveArrival('castle', CHECKPOINTS, [], 'no-such-checkpoint').reason).toBe('first');
  });

  it('never chooses a checkpoint of another scene, even if it is nearer the anchor', () => {
    expect(
      resolveArrival('castle', CHECKPOINTS, [{ x: 0, z: 4 }], undefined).checkpoint.regionId,
    ).toBe('castle');
  });

  it('is deterministic: the same inputs (a refresh mid-transition) give the same checkpoint', () => {
    const anchors = [{ x: 3.5, z: -3 }];
    const first = resolveArrival('castle', CHECKPOINTS, anchors, undefined);
    expect(resolveArrival('castle', CHECKPOINTS, anchors, undefined)).toEqual(first);
  });

  it('throws only for a region with no authored checkpoint', () => {
    expect(() => resolveArrival('nowhere', CHECKPOINTS, [], undefined)).toThrow(/nowhere/);
  });

  it('accepts only slug-shaped region ids from a link', () => {
    expect(isArrivalRegionId('castle-writing-room')).toBe(true);
    for (const bad of [null, undefined, '', 'Castle', '../x', 'a/b', 'a b', '-a', 'x'.repeat(65)]) {
      expect(isArrivalRegionId(bad)).toBe(false);
    }
  });
});
