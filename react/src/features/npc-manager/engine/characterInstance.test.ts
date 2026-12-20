// @vitest-environment jsdom
import {
  BoxGeometry,
  Color,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Texture,
  type SkinnedMesh,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { cloneAssetScene } from '../../island-map/three/assets/cloneAsset';
import { parseRiggedTestCharacter } from '../../../test/riggedTestCharacter';
import {
  createCharacterInstance,
  MAX_PARTS_PER_CHARACTER,
  type CharacterInstance,
} from './characterInstance';
import { ownedSkeletons } from './npcModelCache';

const MAP = { idle: 'Idle', walk: 'Walk', wave: 'Wave' } as const;
const SOCKETS = {
  head: { node: 'Head', position: [0, 0.1, 0] as const },
  hand_right: { node: 'Hand_R' },
};

let gltf: GLTF;
beforeAll(async () => {
  gltf = await parseRiggedTestCharacter();
});

function spawn(
  reducedMotion = false,
  release = vi.fn(),
): { c: CharacterInstance; release: () => void } {
  const scene = cloneAssetScene(gltf.scene);
  const skeletons = ownedSkeletons(scene, gltf.scene);
  const wrapped = vi.fn(() => {
    for (const s of skeletons) s.dispose();
    release();
  });
  const c = createCharacterInstance({
    model: { scene, animations: gltf.animations, release: wrapped },
    animationMap: MAP,
    reducedMotion: () => reducedMotion,
    sockets: SOCKETS,
  });
  return { c, release: wrapped };
}

function colorOf(root: Object3D, name: string): Color {
  let found: Color | undefined;
  root.traverse((n) => {
    const m = (n as Mesh).material as MeshStandardMaterial | undefined;
    if (m?.name === name) found = m.color;
  });
  if (!found) throw new Error(`no material ${name}`);
  return found;
}

describe('material isolation', () => {
  it('a colour change stays on its own instance, the sibling and the source keep theirs', () => {
    const a = spawn().c;
    const b = spawn().c;
    const before = colorOf(gltf.scene, 'Body').getHex();
    expect(a.setColor('Body', 0xff0000)).toBe(true);
    expect(colorOf(a.root, 'Body').getHex()).toBe(0xff0000);
    expect(colorOf(b.root, 'Body').getHex()).toBe(before);
    expect(colorOf(gltf.scene, 'Body').getHex()).toBe(before);
    expect(a.ownedMaterialCount()).toBe(1);
    expect(b.ownedMaterialCount()).toBe(0);
  });

  it('two edits of one material share one copy; a second material gets its own', () => {
    const { c } = spawn();
    c.setColor('Body', 0x00ff00);
    c.setColor('Body', 0x0000ff);
    expect(c.ownedMaterialCount()).toBe(1);
    c.setColor('Arms', 0x123456);
    expect(c.ownedMaterialCount()).toBe(2);
  });

  it('a map goes on the copy only and the texture stays the caller own', () => {
    const a = spawn().c;
    const b = spawn().c;
    const skin = new Texture();
    const disposeTexture = vi.spyOn(skin, 'dispose');
    expect(a.setMap('Body', skin)).toBe(true);
    const mapOf = (root: Object3D) => {
      let map: Texture | null | undefined;
      root.traverse((n) => {
        const m = (n as Mesh).material as MeshStandardMaterial | undefined;
        if (m?.name === 'Body') map = m.map;
      });
      return map;
    };
    expect(mapOf(a.root)).toBe(skin);
    expect(mapOf(b.root)).not.toBe(skin);
    a.dispose();
    expect(disposeTexture).not.toHaveBeenCalled();
  });

  it('an unknown material changes nothing and reports false', () => {
    const { c } = spawn();
    expect(c.setColor('Nope', 1)).toBe(false);
    expect(c.ownedMaterialCount()).toBe(0);
    expect(c.materialNames().sort()).toEqual(['Arms', 'Body']);
  });
});

describe('independent instances', () => {
  it('each plays its own pose from the same source', () => {
    const a = spawn().c;
    const b = spawn().c;
    a.animator.setBase('walk');
    for (let i = 0; i < 10; i += 1) {
      a.update(0.1);
      b.update(0.1);
    }
    const pose = (c: CharacterInstance) =>
      ['UpperArm_L', 'UpperLeg_R', 'Hips'].map((n) =>
        c.root.getObjectByName(n)!.quaternion.toArray().join(','),
      );
    expect(a.animator.snapshot().base).toBe('walk');
    expect(b.animator.snapshot().base).toBe('idle');
    expect(pose(a)).not.toEqual(pose(b));
  });

  it('reduced motion is honoured by the shared animator', () => {
    const { c } = spawn(true);
    expect(() => c.update(0.1)).not.toThrow();
  });
});

describe('attachments', () => {
  const hat = (id = 'hat.captain') => {
    const object = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial());
    const dispose = vi.fn();
    return { item: { id, object, dispose }, dispose, object };
  };

  it('wears an item under the socket node with the socket offset', () => {
    const { c } = spawn();
    const h = hat();
    expect(c.wear('head', h.item)).toBe(true);
    expect(h.object.parent).toBe(c.root.getObjectByName('Head'));
    expect(h.object.position.y).toBeCloseTo(0.1);
    expect(c.worn()).toEqual({ head: 'hat.captain' });
  });

  it('refuses a socket the rig does not have and records nothing', () => {
    const { c } = spawn();
    const h = hat();
    expect(c.wear('back', h.item)).toBe(false);
    expect(c.worn()).toEqual({});
    expect(h.object.parent).toBeNull();
  });

  it('replacing disposes the old item once; removing returns its id', () => {
    const { c } = spawn();
    const first = hat('hat.a');
    const second = hat('hat.b');
    c.wear('head', first.item);
    c.wear('head', second.item);
    expect(first.dispose).toHaveBeenCalledTimes(1);
    expect(first.object.parent).toBeNull();
    expect(c.remove('head')).toBe('hat.b');
    expect(second.dispose).toHaveBeenCalledTimes(1);
    expect(c.remove('head')).toBeUndefined();
  });
});

describe('disposal', () => {
  it('disposes copies, items and the model exactly once, and is idempotent', () => {
    const { c, release } = spawn();
    c.setColor('Body', 0x111111);
    const h = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial());
    const itemDispose = vi.fn();
    c.wear('head', { id: 'hat', object: h, dispose: itemDispose });
    let copy: MeshStandardMaterial | undefined;
    c.root.traverse((n) => {
      const m = (n as Mesh).material as MeshStandardMaterial | undefined;
      if (m?.name === 'Body') copy = m;
    });
    const copyDispose = vi.spyOn(copy!, 'dispose');
    c.dispose();
    c.dispose();
    expect(copyDispose).toHaveBeenCalledTimes(1);
    expect(itemDispose).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledTimes(1);
    expect(c.ownedMaterialCount()).toBe(0);
  });

  it('never disposes the shared source material', () => {
    const sourceBody = (() => {
      let m: MeshStandardMaterial | undefined;
      gltf.scene.traverse((n) => {
        const mm = (n as Mesh).material as MeshStandardMaterial | undefined;
        if (mm?.name === 'Body') m = mm;
      });
      return m!;
    })();
    const spy = vi.spyOn(sourceBody, 'dispose');
    const { c } = spawn();
    c.setColor('Body', 0x222222);
    c.dispose();
    expect(spy).not.toHaveBeenCalled();
  });

  it('refuses changes after disposal', () => {
    const { c } = spawn();
    c.dispose();
    expect(c.setColor('Body', 1)).toBe(false);
    expect(c.wear('head', { id: 'x', object: new Object3D() })).toBe(false);
  });
});

describe('skinned parts', () => {
  /** The fixture's own Arms mesh as a modular part: same bone names, its own skeleton. */
  function armsPart(id = 'top.arms') {
    const scene = cloneAssetScene(gltf.scene);
    const arms = scene.getObjectByName('Arms')!;
    arms.parent?.remove(arms);
    const dispose = vi.fn();
    return { part: { id, object: arms, dispose }, dispose };
  }

  it('binds a part to this characters own bones, not the sources', () => {
    const { c } = spawn();
    const { part } = armsPart();
    expect(c.setPart('top', part)).toEqual({ ok: true });
    const mesh = part.object as SkinnedMesh;
    const bone = c.root.getObjectByName('Hand_R');
    expect(mesh.skeleton.bones.every((b) => c.root.getObjectByName(b.name) === b)).toBe(true);
    expect(mesh.skeleton.bones).toContain(bone);
    expect(c.parts()).toEqual({ top: 'top.arms' });
  });

  it('two characters wearing the same part kind deform independently', () => {
    const a = spawn().c;
    const b = spawn().c;
    a.setPart('top', armsPart().part);
    b.setPart('top', armsPart().part);
    const skeletonOf = (c: CharacterInstance) =>
      (c.root.getObjectByName('Arms') as SkinnedMesh).skeleton;
    expect(skeletonOf(a)).not.toBe(skeletonOf(b));
    expect(skeletonOf(a).bones[0]).not.toBe(skeletonOf(b).bones[0]);
  });

  it('refuses a part whose bone is not on the rig and changes nothing', () => {
    const { c } = spawn();
    const { part } = armsPart();
    (part.object as SkinnedMesh).skeleton.bones[0]!.name = 'NotARigBone';
    expect(c.setPart('top', part)).toEqual({ ok: false, reason: 'joint_missing' });
    expect(c.parts()).toEqual({});
    expect(part.object.parent).toBeNull();
  });

  it('refuses a part with no skinned mesh', () => {
    const { c } = spawn();
    const plain = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial());
    expect(c.setPart('hair', { id: 'x', object: plain })).toEqual({ ok: false, reason: 'no_skin' });
  });

  it('replacing a slot disposes the old part once; clearing returns its id', () => {
    const { c } = spawn();
    const first = armsPart('top.a');
    const second = armsPart('top.b');
    c.setPart('top', first.part);
    c.setPart('top', second.part);
    expect(first.dispose).toHaveBeenCalledTimes(1);
    expect(first.part.object.parent).toBeNull();
    expect(c.clearPart('top')).toBe('top.b');
    expect(second.dispose).toHaveBeenCalledTimes(1);
  });

  it('stops at the part budget but still lets a slot be replaced', () => {
    const scene = cloneAssetScene(gltf.scene);
    const c = createCharacterInstance({
      model: { scene, animations: gltf.animations },
      animationMap: MAP,
      reducedMotion: () => false,
      sockets: SOCKETS,
      maxParts: 2,
    });
    expect(c.setPart('top', armsPart('a').part).ok).toBe(true);
    const hat = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial());
    expect(c.wear('head', { id: 'h', object: hat })).toBe(true);
    // Full: a new slot and a new socket are refused; nothing is attached or recorded.
    const refused = armsPart('b');
    expect(c.setPart('pants', refused.part)).toEqual({ ok: false, reason: 'budget' });
    expect(refused.part.object.parent).toBeNull();
    const cap = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial());
    expect(c.wear('hand_right', { id: 'x', object: cap })).toBe(false);
    expect(c.worn()).toEqual({ head: 'h' });
    // Replacing what is already there is still allowed.
    expect(c.setPart('top', armsPart('c').part).ok).toBe(true);
    expect(c.wear('head', { id: 'h2', object: new Object3D() })).toBe(true);
  });

  it('the default budget is the contract value', () => {
    expect(MAX_PARTS_PER_CHARACTER).toBe(12);
  });

  it('dispose drops parts and their skeletons exactly once', () => {
    const { c } = spawn();
    const { part, dispose } = armsPart();
    c.setPart('top', part);
    const skeleton = (part.object as SkinnedMesh).skeleton;
    const spy = vi.spyOn(skeleton, 'dispose');
    c.dispose();
    c.dispose();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(c.setPart('hair', armsPart('late').part)).toEqual({ ok: false, reason: 'disposed' });
  });
});
