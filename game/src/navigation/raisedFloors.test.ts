import { describe, expect, it } from 'vitest';
import { DEFAULT_STEP_HEIGHT } from '../movement/firstPersonController';
import {
  buildWalkGrid,
  findWalkPath,
  isReachable,
  unreachableTargets,
  type WalkCollider,
  type WalkabilityInput,
} from './index';

/**
 * GE-NAV-VAL-01: raised floors built from boxes (stairs, ramps of steps, terraces) and reach to
 * the edge of a large solid object. The rules are the controller's: a link rises at most one
 * step, drops any amount, and a Solid box is never stood on.
 */

const YARD = { minX: -12, maxX: 12, minZ: -8, maxZ: 8 };

const block = (
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  top: number,
  jumpable = true,
): WalkCollider => ({
  id,
  min: { x: minX, y: 0, z: minZ },
  max: { x: maxX, y: top, z: maxZ },
  ...(jumpable ? { kind: 'JUMPABLE' as const } : {}),
});

/** A terrace (x 0..6) with `count` steps of `rise` on its west side, like the realm layouts. */
function terrace(rise: number, count: number, withStairs = true): WalkCollider[] {
  const top = rise * (count + 1);
  const colliders = [block('terrace', 0, 6, -3, 3, top)];
  if (withStairs) {
    for (let j = 1; j <= count; j += 1) {
      colliders.push(block(`step-${j}`, -0.8 * j, -0.8 * (j - 1), -1, 1, top - rise * j));
    }
  }
  return colliders;
}

const ON_TERRACE = { id: 'shelf', x: 4, z: 0, approachRange: 0.5 };
const START = { x: -10, z: 0 };

describe('raised floors (GE-NAV-VAL-01)', () => {
  it('walks up authored stairs of 0.2 m rises to a terrace', () => {
    const input: WalkabilityInput = {
      bounds: YARD,
      colliders: terrace(0.2, 7),
      targets: [ON_TERRACE],
    };
    expect(unreachableTargets(input, START)).toEqual([]);
    const grid = buildWalkGrid(input);
    expect(grid.heightAt(4, 0)).toBeCloseTo(1.6);
    expect(grid.heightAt(-0.4, 0)).toBeCloseTo(1.4);
    const path = findWalkPath(grid, START, { x: 4, z: 0 }, { smooth: false });
    expect(path.status).toBe('REACHED');
    for (let i = 2; i < path.points.length; i += 1) {
      const rise =
        grid.heightAt(path.points[i]!.x, path.points[i]!.z) -
        grid.heightAt(path.points[i - 1]!.x, path.points[i - 1]!.z);
      expect(rise).toBeLessThanOrEqual(DEFAULT_STEP_HEIGHT + 1e-6);
    }
    // String pulling keeps every straight run within a step per sample, too.
    const smooth = findWalkPath(grid, START, { x: 4, z: 0 });
    expect(smooth.status).toBe('REACHED');
    for (let i = 1; i < smooth.points.length; i += 1) {
      expect(grid.segmentClear(smooth.points[i - 1]!, smooth.points[i]!)).toBe(true);
    }
  });

  it('still never climbs the terrace without stairs, or stairs whose rise beats a step', () => {
    const none = { bounds: YARD, colliders: terrace(0.2, 7, false), targets: [ON_TERRACE] };
    expect(unreachableTargets(none, START)).toEqual(['shelf']);
    const steep = { bounds: YARD, colliders: terrace(0.3, 5), targets: [ON_TERRACE] };
    expect(unreachableTargets(steep, START)).toEqual(['shelf']);
  });

  it('walks back down the stairs from the terrace', () => {
    const input = { bounds: YARD, colliders: terrace(0.2, 7) };
    expect(isReachable(input, { x: 4, z: 0 }, { x: -10, z: 0, approachRange: 0.5 }).reachable).toBe(
      true,
    );
  });

  it('never stands on a Solid box, however low its steps', () => {
    const solid = terrace(0.2, 7).map(({ kind: _kind, ...collider }) => collider);
    const grid = buildWalkGrid({ bounds: YARD, colliders: solid });
    expect(grid.heightAt(4, 0)).toBe(0);
    expect(grid.isFreeAt(4, 0)).toBe(false);
    expect(grid.isFreeAt(-0.4, 0)).toBe(false);
    expect(findWalkPath(grid, START, { x: 4, z: 0 }).status).toBe('NEAREST');
  });

  it('keeps feet on a low floor block out of the hazard under it', () => {
    const input: WalkabilityInput = {
      bounds: YARD,
      colliders: [block('boardwalk', -6, 6, -0.6, 0.6, 0.2)],
      hazards: [{ id: 'mud', minX: -4, maxX: 4, minZ: -8, maxZ: 8 }],
      targets: [{ id: 'far-side', x: 10, z: 0, approachRange: 0.5 }],
    };
    const grid = buildWalkGrid(input);
    expect(grid.isFreeAt(0, 0)).toBe(true); // on the boardwalk
    expect(grid.isFreeAt(0, 3)).toBe(false); // in the mud
    expect(unreachableTargets(input, START)).toEqual([]);
  });

  it('applies a lintel at the height of the floor under it', () => {
    // A lintel from 2 m: walk-under from the ground (1.7 m body), a head bump from a 1 m floor.
    const lintel: WalkCollider = {
      id: 'lintel',
      min: { x: -1, y: 2, z: -1 },
      max: { x: 1, y: 3, z: 1 },
    };
    const low = buildWalkGrid({ bounds: YARD, colliders: [lintel] });
    expect(low.isFreeAt(0, 0)).toBe(true);
    const raised = buildWalkGrid({
      bounds: YARD,
      colliders: [lintel, block('dais', -2, 2, -2, 2, 1)],
    });
    expect(raised.isFreeAt(0, 0)).toBe(false);
  });
});

describe('reach to a large solid object (GE-NAV-VAL-01)', () => {
  const cottage = block('cottage', -3, 3, -2.5, 2.5, 4.5, false);

  it('measures the approach range from the cottage wall, not its centre', () => {
    const input: WalkabilityInput = {
      bounds: YARD,
      colliders: [cottage],
      targets: [{ id: 'cottage-look', x: 0, z: 0, approachRange: 2.5 }],
    };
    expect(buildWalkGrid(input).footprintAt(0, 0)).toEqual({
      minX: -3,
      maxX: 3,
      minZ: -2.5,
      maxZ: 2.5,
    });
    expect(unreachableTargets(input, START)).toEqual([]);
    // A small prop keeps the centre measure (inside its footprint, the edge is nearer anyway).
    expect(isReachable(input, START, { x: 0, z: 0, approachRange: 2.5 }).reachable).toBe(true);
  });

  it('still reports an object no walking path comes near', () => {
    const ring = [
      block('n', -8, 8, 6, 7, 3, false),
      block('s', -8, 8, -7, -6, 3, false),
      block('e', 7, 8, -7, 7, 3, false),
      block('w', -8, -7, -7, 7, 3, false),
    ];
    const input: WalkabilityInput = {
      bounds: YARD,
      colliders: [cottage, ...ring],
      targets: [{ id: 'cottage-look', x: 0, z: 0, approachRange: 2.5 }],
    };
    expect(unreachableTargets(input, START)).toEqual(['cottage-look']);
  });

  it('reaches a door in a long wall near the door only, not from along the wall (LAI-12)', () => {
    // LAI-12's #399 review: the footprint of a door inside a 32 m wall is the whole wall, so an
    // edge-of-footprint measure called the door reachable from 9.9 m away.
    const bounds = { minX: -20, maxX: 20, minZ: -8, maxZ: 8 };
    const wall = block('wall', -16, 16, -0.5, 0.5, 4, false);
    const fence = block('fence', 9, 9.5, -8, 8, 4, false);
    const door = { id: 'wall-door', x: 0, z: 0, approachRange: 2.5 };
    const fenced: WalkabilityInput = { bounds, colliders: [wall, fence], targets: [door] };
    const outside = { x: 12, z: 3 };
    expect(buildWalkGrid(fenced).insetAt(0, 0)).toBeCloseTo(0.5);
    const result = isReachable(fenced, outside, { id: 'wall-door' });
    expect(result.reachable).toBe(false);
    expect(result.nearestDistance).toBeGreaterThan(8);
    expect(unreachableTargets(fenced, outside)).toEqual(['wall-door']);
    // Without the fence the child walks up to the door and reaches it.
    const open: WalkabilityInput = { bounds, colliders: [wall], targets: [door] };
    expect(unreachableTargets(open, outside)).toEqual([]);
  });

  it('measures the cottage centre by its inset, and gives none where nothing blocks', () => {
    expect(buildWalkGrid({ bounds: YARD, colliders: [cottage] }).insetAt(0, 0)).toBeCloseTo(2.5);
    expect(buildWalkGrid({ bounds: YARD, colliders: [cottage] }).insetAt(9, 0)).toBeNull();
  });

  it('gives no footprint where nothing blocks', () => {
    expect(buildWalkGrid({ bounds: YARD, colliders: [cottage] }).footprintAt(9, 0)).toBeNull();
  });
});
