import { Box3, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  CAMERA_CLEARANCE_RADIUS,
  colliderClearance,
  colliderObstruction,
  PlayerCameraController,
  type CameraClearance,
  type PlayerCameraInput,
} from './playerCamera';
import { DEFAULT_PLAYER_CAMERA, resolvePlayerCamera } from './playerPresentation';

// GE-CAM-01: the third-person camera never ends inside, or clips through, a collider.

const FRAME = 1 / 60;
const EYE = 1.6;

function input(overrides: Partial<PlayerCameraInput> = {}): PlayerCameraInput {
  return { feet: { x: 0, y: 0, z: 0 }, grounded: true, yaw: 0, pitch: -0.25, ...overrides };
}

function camera(
  boxes: Box3[],
  options: { clearance?: boolean; ignored?: Set<Box3>; config?: typeof DEFAULT_PLAYER_CAMERA } = {},
) {
  const ignored = options.ignored ?? new Set<Box3>();
  return new PlayerCameraController(options.config ?? DEFAULT_PLAYER_CAMERA, 'third-person', {
    eyeHeight: EYE,
    obstruction: colliderObstruction(boxes, ignored),
    clearance: options.clearance === false ? undefined : colliderClearance(boxes, ignored),
  });
}

/** Where the unobstructed camera sits for `input()`. */
function openCameraPosition(): Vector3 {
  return camera([]).update(FRAME, input()).position.clone();
}

function cameraBox(at: Vector3, radius = CAMERA_CLEARANCE_RADIUS): Box3 {
  return new Box3(
    new Vector3(at.x - radius, at.y - radius, at.z - radius),
    new Vector3(at.x + radius, at.y + radius, at.z + radius),
  );
}

/**
 * A thin vertical post just beside the boom, at the camera's depth: the centre ray (x = 0) misses
 * it, but the camera's own box would overlap it (the near plane would clip through it).
 */
function postBesideCamera(open: Vector3): Box3 {
  return new Box3(new Vector3(0.05, -10, open.z - 0.05), new Vector3(0.15, 10, open.z + 0.05));
}

describe('camera clearance (GE-CAM-01)', () => {
  it('a thin post beside the boom used to leave the camera clipping it (the defect)', () => {
    const open = openCameraPosition();
    const post = postBesideCamera(open);
    const frame = camera([post], { clearance: false }).update(FRAME, input());
    expect(frame.position.distanceTo(open)).toBeLessThan(1e-9);
    expect(cameraBox(frame.position).intersectsBox(post)).toBe(true);
  });

  it('pulls the camera toward the child until it is clear of the post, at once', () => {
    const open = openCameraPosition();
    const post = postBesideCamera(open);
    const frame = camera([post]).update(FRAME, input());
    expect(cameraBox(frame.position).intersectsBox(post)).toBe(false);
    expect(frame.distance).toBeLessThan(DEFAULT_PLAYER_CAMERA.distance);
    // Still on the line from the follow point to where it wanted to be: no sideways jump.
    expect(frame.position.x).toBeCloseTo(0, 9);
    // Only as far in as needed: just past the post's near face plus the clearance box.
    expect(frame.position.z).toBeGreaterThan(post.max.z);
    expect(frame.position.z).toBeLessThan(post.max.z + CAMERA_CLEARANCE_RADIUS + 0.01);
  });

  it('keeps the camera clear frame after frame, and avatar visibility follows the real distance', () => {
    const open = openCameraPosition();
    const post = postBesideCamera(open);
    const cam = camera([post]);
    let frame = cam.update(FRAME, input());
    for (let i = 0; i < 120; i += 1) {
      frame = cam.update(FRAME, input());
      expect(cameraBox(frame.position).intersectsBox(post)).toBe(false);
    }
    expect(frame.avatarVisible).toBe(frame.distance > 0.8);
  });

  it('eases back out once the post is gone', () => {
    const open = openCameraPosition();
    const boxes = [postBesideCamera(open)];
    const cam = camera(boxes);
    const pulled = cam.update(FRAME, input()).distance;
    boxes.length = 0;
    const next = cam.update(FRAME, input()).distance;
    expect(next).toBeGreaterThan(pulled);
    expect(next).toBeLessThan(DEFAULT_PLAYER_CAMERA.distance);
  });

  it('passes through the world-edge boundaries it is told to ignore', () => {
    const open = openCameraPosition();
    const post = postBesideCamera(open);
    const frame = camera([post], { ignored: new Set([post]) }).update(FRAME, input());
    expect(frame.position.distanceTo(open)).toBeLessThan(1e-9);
  });

  it('ignores a box the follow point is inside (a crate the child stands in front of)', () => {
    const open = openCameraPosition();
    // Contains both the follow point and the camera.
    const crate = new Box3(new Vector3(-5, -1, -5), new Vector3(5, 5, 5));
    const frame = camera([crate]).update(FRAME, input());
    expect(frame.position.distanceTo(open)).toBeLessThan(1e-9);
  });

  it('is not consulted in first-person or with camera collision off', () => {
    const clearance = vi.fn<CameraClearance>();
    const firstPerson = new PlayerCameraController(DEFAULT_PLAYER_CAMERA, 'first-person', {
      eyeHeight: EYE,
      clearance,
    });
    firstPerson.update(FRAME, input());
    const noCollision = new PlayerCameraController(
      resolvePlayerCamera({ collisionEnabled: false }),
      'third-person',
      { eyeHeight: EYE, clearance },
    );
    noCollision.update(FRAME, input());
    expect(clearance).not.toHaveBeenCalled();
  });

  it('leaves the distance alone when it does not move the camera', () => {
    const untouched = vi.fn<CameraClearance>();
    const cam = new PlayerCameraController(DEFAULT_PLAYER_CAMERA, 'third-person', {
      eyeHeight: EYE,
      clearance: untouched,
    });
    // Looking up drives the boom toward the ground, where the ground clamp lifts the camera
    // off the boom line; the stored distance must still be the boom's.
    const frame = cam.update(FRAME, input({ pitch: 0.45 }));
    expect(untouched).toHaveBeenCalledTimes(1);
    expect(frame.distance).toBeCloseTo(DEFAULT_PLAYER_CAMERA.distance, 9);
  });
});

describe('colliderClearance (GE-CAM-01)', () => {
  const anchor = new Vector3(0, 2, 0);

  it('leaves a clear camera exactly where it is', () => {
    const position = new Vector3(0, 3, -4);
    colliderClearance([new Box3(new Vector3(5, 0, 5), new Vector3(6, 1, 6))])(anchor, position);
    expect(position.toArray()).toEqual([0, 3, -4]);
  });

  it('moves a camera inside a wall to the farthest clear spot toward the anchor', () => {
    const wall = new Box3(new Vector3(-3, -1, -4.5), new Vector3(3, 6, -3.5));
    const position = new Vector3(0, 2, -4);
    colliderClearance([wall])(anchor, position);
    expect(cameraBox(position).intersectsBox(wall)).toBe(false);
    expect(position.x).toBe(0);
    expect(position.y).toBeCloseTo(2, 9);
    expect(position.z).toBeGreaterThan(-3.5 + CAMERA_CLEARANCE_RADIUS - 1e-6);
    expect(position.z).toBeLessThan(-3.5 + CAMERA_CLEARANCE_RADIUS + 0.01);
  });

  it('skips empty boxes (a removed platform)', () => {
    const position = new Vector3(0, 3, -4);
    colliderClearance([new Box3()])(anchor, position);
    expect(position.toArray()).toEqual([0, 3, -4]);
  });

  it('honours a custom radius', () => {
    const wall = new Box3(new Vector3(-3, -1, -4.5), new Vector3(3, 6, -3.5));
    const position = new Vector3(0, 2, -4);
    colliderClearance([wall], new Set(), 0.5)(anchor, position);
    expect(position.z).toBeGreaterThan(-3.0 - 1e-6);
  });
});
