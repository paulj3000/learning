import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FirstPersonController } from '../movement/firstPersonController';
import {
  AVATAR_HIDE_DISTANCE,
  colliderClearance,
  colliderObstruction,
  PlayerCameraController,
  thirdPersonPitch,
} from './playerCamera';
import { DEFAULT_PLAYER_CAMERA } from './playerPresentation';

/**
 * LAI-CORE-T139 (P0, owner directive 2026-12-20): walking into a solid object, backward or any
 * other way, the child simply stops at its boundary, and the camera KEEPS THE CHILD'S VIEWING
 * ANGLE: it only shortens its distance when obstructed, and never rises or looks down by itself.
 *
 * The camera used to "lift the boom" over a wall behind the child, so backing into anything
 * raised the view and pitched it downward. These tests drive the real controller and the real
 * camera against the same colliders, for every direction of travel into a solid.
 */

const FRAME = 1 / 60;
const FRAMES = 240;

/** A tall wall whose near face is at `face` on the Z axis, or at x for the X variants. */
const wallZ = (face: number): Box3 =>
  new Box3(new Vector3(-50, 0, face - 0.3), new Vector3(50, 3, face));
const wallX = (face: number): Box3 =>
  new Box3(new Vector3(face - 0.3, 0, -50), new Vector3(face, 3, 50));

interface Case {
  label: string;
  yaw: number;
  input: { forward: number; strafe: number };
  boxes: Box3[];
  /** The wall face the child must stop in front of, on the axis they travel. */
  contact: (position: Vector3) => number;
}

// The child starts at the origin. Yaw 0 faces +Z; forward moves along (sin yaw, cos yaw) and a
// positive strafe goes to their right, which is -X.
const CASES: Case[] = [
  {
    label: 'backward into a wall behind them',
    yaw: 0,
    input: { forward: -1, strafe: 0 },
    boxes: [wallZ(-1)],
    contact: (p) => p.z + 1,
  },
  {
    label: 'forward into a wall in front of them',
    yaw: 0,
    input: { forward: 1, strafe: 0 },
    boxes: [new Box3(new Vector3(-50, 0, 1), new Vector3(50, 3, 1.3))],
    contact: (p) => 1 - p.z,
  },
  {
    label: 'sideways into a wall beside them',
    yaw: 0,
    input: { forward: 0, strafe: 1 },
    boxes: [wallX(-1)],
    contact: (p) => p.x + 1,
  },
  {
    label: 'diagonally (backward and sideways) into a corner of two walls',
    yaw: 0,
    input: { forward: -1, strafe: 1 },
    boxes: [wallZ(-1), wallX(-1)],
    contact: (p) => Math.min(p.z + 1, p.x + 1),
  },
];

const PITCHES = [-0.25, 0, 0.3, -0.9];

function run(testCase: Case, pitch: number) {
  const controller = new FirstPersonController({
    acceleration: 1000,
    maxSpeed: 4,
    colliders: testCase.boxes,
  });
  controller.yaw = testCase.yaw;
  controller.pitch = pitch;
  const camera = new PlayerCameraController(DEFAULT_PLAYER_CAMERA, 'third-person', {
    eyeHeight: 1.6,
    obstruction: colliderObstruction(testCase.boxes),
    clearance: colliderClearance(testCase.boxes),
  });
  const frames: {
    pitch: number;
    yaw: number;
    distance: number;
    cameraY: number;
    pivotY: number;
    position: Vector3;
    avatarVisible: boolean;
    feetY: number;
    contact: number;
  }[] = [];
  for (let i = 0; i < FRAMES; i += 1) {
    controller.update(FRAME, testCase.input);
    const feet = { x: controller.position.x, y: controller.position.y, z: controller.position.z };
    const frame = camera.update(FRAME, {
      feet,
      grounded: true,
      yaw: controller.yaw,
      pitch: controller.pitch,
    });
    frames.push({
      pitch: frame.pitch,
      yaw: frame.yaw,
      distance: frame.distance,
      cameraY: frame.position.y,
      pivotY: feet.y + DEFAULT_PLAYER_CAMERA.heightOffset,
      position: frame.position.clone(),
      avatarVisible: frame.avatarVisible,
      feetY: feet.y,
      contact: testCase.contact(controller.position),
    });
  }
  return frames;
}

describe.each(CASES)('T139: $label', (testCase) => {
  it.each(PITCHES)(
    'the child stops at the boundary and stays on the ground (pitch %f)',
    (pitch) => {
      const frames = run(testCase, pitch);
      for (const frame of frames) {
        expect(frame.contact).toBeGreaterThan(-1e-6); // never into the solid
        expect(frame.feetY).toBeCloseTo(0, 6); // never lifted or dropped by the contact
      }
      // Settled against it: close to the face, not stuck far away and not through it.
      expect(frames.at(-1)!.contact).toBeLessThan(0.6);
    },
  );

  it.each(PITCHES)('the camera keeps the viewing angle on every frame (pitch %f)', (pitch) => {
    const frames = run(testCase, pitch);
    for (const frame of frames) {
      expect(frame.pitch).toBeCloseTo(thirdPersonPitch(pitch), 9); // never lifted or lowered
      expect(frame.yaw).toBeCloseTo(testCase.yaw, 9);
    }
  });

  it.each(PITCHES)('the camera only shortens its distance, never rises (pitch %f)', (pitch) => {
    const frames = run(testCase, pitch);
    const sin = Math.sin(thirdPersonPitch(pitch));
    for (const frame of frames) {
      expect(frame.distance).toBeLessThanOrEqual(DEFAULT_PLAYER_CAMERA.distance + 1e-9);
      // On the child's own view line: height above the follow point is -sin(pitch) x distance,
      // so a shorter boom is a LOWER camera, never one above the line (or above the obstacle).
      const expected = frame.pivotY - sin * frame.distance;
      if (frame.avatarVisible) expect(frame.cameraY).toBeLessThanOrEqual(expected + 0.02);
      for (const box of testCase.boxes) expect(box.containsPoint(frame.position)).toBe(false);
    }
  });

  it('hides the avatar rather than moving the view when the camera is pressed against them', () => {
    const frames = run(testCase, -0.25);
    const last = frames.at(-1)!;
    if (last.distance <= AVATAR_HIDE_DISTANCE) expect(last.avatarVisible).toBe(false);
    expect(last.pitch).toBeCloseTo(-0.25, 9);
  });
});

describe('T139: open ground is unchanged', () => {
  it('a child walking in the open keeps the full boom and their own angle', () => {
    const frames = run(
      {
        label: 'open',
        yaw: 0,
        input: { forward: 1, strafe: 0 },
        boxes: [],
        contact: () => 1,
      },
      -0.25,
    );
    const last = frames.at(-1)!;
    expect(last.pitch).toBeCloseTo(-0.25, 9);
    expect(last.distance).toBeCloseTo(DEFAULT_PLAYER_CAMERA.distance, 1);
  });
});
