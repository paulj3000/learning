// @vitest-environment jsdom
import { Box3, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { read } from '../../../../../api/parse';
import * as parse from '../../../../../api/play/parse';
import { bootstrapJson, coveSceneJson } from '../../../../../test/playFixtures';
import {
  publishRegionCheckpoints,
  unpublishRegionCheckpoints,
} from '../../../../discovery/checkpoints';
import { buildRegionManifest } from '../../../../region-play/regionManifest';
import { toRegionSceneModel } from '../../../../region-play/sceneModel';
import { AVATAR_ROOT_NAME } from '../../playerAvatar';
import { solidColliders } from '../../runtime/sceneLayout';
import { FACE_SOUTH, mount, named, standingBox } from '../../runtime/testing/engineHarness';
import { regionPlaySceneExtension } from './regionPlayScene';

/** LAI-JMP-01a: Treasure Cove (a Django region) in third-person, the default there. */

const REGION = 'treasure-rush-cove';

async function cove() {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const region = { ...bootstrapJson().region, scene: await coveSceneJson() };
  const model = toRegionSceneModel(read(bootstrapJson({ region }), parse.regionBootstrap));
  const built = buildRegionManifest(model, { worldSlug: 'learning-adventure-island' });
  publishRegionCheckpoints(REGION, built.checkpoints);
  const harness = mount({
    manifest: built.manifest,
    extensions: [regionPlaySceneExtension],
    loadModel: async () => standingBox(),
    cameraMode: null,
    avatarKey: 'OTTER',
  });
  await harness.engine.ready;
  return { harness, manifest: built.manifest };
}

afterEach(() => {
  unpublishRegionCheckpoints(REGION);
  vi.restoreAllMocks();
});

describe('Treasure Cove in third-person (LAI-JMP-01a)', () => {
  it('walks the child from the landing into the ruins with the camera never inside a wall', async () => {
    const { harness, manifest } = await cove();
    const walls = solidColliders(manifest).map(
      ({ box }) =>
        new Box3(
          new Vector3(box.minX, box.minY, box.minZ),
          new Vector3(box.maxX, box.maxY, box.maxZ),
        ),
    );
    expect(harness.engine.cameraMode()).toBe('third-person');
    let heading = FACE_SOUTH;
    let feetZ = 0;
    harness.setDrive((controller, delta) => {
      if (feetZ === 0) controller.position.set(0, 0, 2);
      controller.yaw = heading;
      controller.update(delta, { forward: 1, strafe: 0 });
      feetZ = controller.position.z;
    });
    // 480 frames (400 before #247): the ruins archway's jambs block since the GE-247 engine
    // follow-up, and a child swinging the view slides along one on the way through the opening.
    for (let i = 0; i < 480; i += 1) {
      // Swing the view now and then, as a child does while walking.
      heading = FACE_SOUTH + Math.sin(i / 20) * 0.6;
      harness.runFrames(1);
      const camera = harness.camera().position;
      expect(
        walls.some((wall) => wall.containsPoint(camera)),
        `frame ${i}`,
      ).toBe(false);
    }
    expect(feetZ).toBeLessThan(-20);
    expect(harness.scene().getObjectByName(AVATAR_ROOT_NAME)?.visible).toBe(true);
  });

  it('lets the child open the first chest in third-person, from the child’s own reach', async () => {
    const { harness } = await cove();
    // The first chest is seeded at (0, -6); stand 2.5 m north of it, facing it.
    harness.setDrive((controller) => {
      controller.position.set(0, 0, -3.5);
      controller.yaw = FACE_SOUTH;
      controller.pitch = -0.3;
    });
    harness.runFrames(2);
    const focused = named(harness.events, 'InteractableFocused') as { entityId: string | null }[];
    expect(focused.at(-1)?.entityId).toBeTruthy();
    harness.pressInteractKey();
    expect(named(harness.events, 'ObjectInteracted').length).toBeGreaterThan(0);
  });

  it('just stops at the edge of the world: no camera lift, the child always in view', async () => {
    // Owner QA 2026-11-15: from the landing (facing south), holding "back" to the north edge, the
    // camera stopped at the invisible boundary wall and the child walked on, off the bottom of
    // the screen. Then, with a boom lift, the camera zoomed up over the wall, which the owner
    // did not want. The edge now stops only the child: the camera keeps its normal view.
    const { harness } = await cove();
    let placed = false;
    let feetZ = 0;
    harness.setDrive((controller, delta) => {
      if (!placed) controller.position.set(0, 0, 36);
      placed = true;
      controller.yaw = FACE_SOUTH;
      controller.update(delta, { forward: -1, strafe: 0 });
      feetZ = controller.position.z;
    });
    const body = new Vector3();
    const pitches = new Set<string>();
    for (let i = 0; i < 360; i += 1) {
      harness.runFrames(1);
      const camera = harness.camera();
      const avatar = harness.scene().getObjectByName(AVATAR_ROOT_NAME)!;
      expect(avatar.visible, `frame ${i}`).toBe(true);
      // The middle of the child's body stays where it always is on screen.
      body
        .copy(avatar.position)
        .setY(avatar.position.y + 0.7)
        .project(camera);
      expect(Math.abs(body.y), `frame ${i}`).toBeLessThan(0.45);
      pitches.add(camera.rotation.x.toFixed(3));
    }
    // At the edge (bounds 44, footprint 0.37 m), not through it.
    expect(feetZ).toBeGreaterThan(43);
    expect(feetZ).toBeLessThan(44);
    // The view never tilted: the child's own pitch, every frame.
    expect([...pitches]).toEqual(['-0.250']);
  });

  it('cannot jump past the closed ruins gate in third-person', async () => {
    const { harness } = await cove();
    let z = 0;
    harness.setDrive((controller, delta) => {
      if (z === 0) controller.position.set(0, 0, -30);
      controller.yaw = FACE_SOUTH;
      controller.update(delta, { forward: 1, strafe: 0 });
      z = controller.position.z;
    });
    for (let i = 0; i < 12; i += 1) {
      harness.engine.pressJump();
      harness.runFrames(40);
    }
    // The gate's collider spans z -36 to -35.4: the child never gets past it.
    expect(z).toBeGreaterThan(-35.4);
  });
});

describe('Treasure Cove running & sprinting', () => {
  it('runs and sprints with the default speeds, and still cannot sprint-jump past the closed ruins gate', async () => {
    const { harness } = await cove();
    expect(harness.engine.locomotion.sprintSpeed).toBe(6.5);
    let z = 0;
    harness.setDrive((controller, delta) => {
      if (z === 0) controller.position.set(0, 0, -28);
      controller.yaw = FACE_SOUTH;
      controller.update(delta, { forward: 1, strafe: 0, sprint: true });
      z = controller.position.z;
    });
    for (let i = 0; i < 12; i += 1) {
      harness.engine.pressJump();
      harness.runFrames(30, 100);
    }
    expect(z).toBeGreaterThan(-35.4);
  });
});
