/**
 * Writes the two CAE reference humanoids (CAE-02, cae.v0 rev 2, LAI-Humanoid-v1):
 *
 *   react/src/test/fixtures/models/cae/explorer-ada.gltf   (carries the shared clip set)
 *   react/src/test/fixtures/models/cae/explorer-bo.gltf    (no clips: animates only through the shared library)
 *
 * They are **temporary, original reference humanoids** until Finn's commissioned model is
 * inspected. Both are authored here from boxes: the licence is the project's own ("original", no
 * third-party material, no download), so there is nothing to attribute or to audit, in line with
 * ASSET-LIC-09 (OD-22), which removed the unlicensed Quaternius characters. They are placeholders for
 * a shape and a rig, not art, and are **not** a Finn acceptance. They are test and demonstration
 * fixtures: not in `ASSET_MANIFEST`, never copied to `react/public` or the site build.
 *
 * Same skeleton, different people: identical joint names, positions and inverse bind matrices (the
 * 17 LAI-Humanoid-v1 joints, T-pose, 1.4 m, metres, +Y up, facing +Z, feet at y = 0, no scale
 * keys), so one clip set drives both. Different meshes, proportions and material colours, using
 * the rig's material roles (`body accent skin hair eyes cloth`). One skinned mesh each, one
 * primitive per material (6 draw calls), no textures, vertices bound to a single joint.
 *
 * Run via `npx tsx scripts/generate-cae-reference-humanoids.ts && npx prettier --write react/src/test/fixtures/models/cae`.
 * Output is checked in.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'react/src/test/fixtures/models/cae',
);

type Vec3 = [number, number, number];
/** The skeleton of the 1.95 m test character, scaled to 1.4 m. */
const SCALE = 1.4 / 1.95;
const s = (v: Vec3): Vec3 => [v[0] * SCALE, v[1] * SCALE, v[2] * SCALE];

const JOINTS: readonly [string, number, Vec3][] = (
  [
    ['Hips', -1, [0, 0.95, 0]],
    ['Spine', 0, [0, 1.05, 0]],
    ['Chest', 1, [0, 1.3, 0]],
    ['Neck', 2, [0, 1.55, 0]],
    ['Head', 3, [0, 1.62, 0]],
    ['UpperArm_L', 2, [0.2, 1.5, 0]],
    ['LowerArm_L', 5, [0.47, 1.5, 0]],
    ['Hand_L', 6, [0.7, 1.5, 0]],
    ['UpperArm_R', 2, [-0.2, 1.5, 0]],
    ['LowerArm_R', 8, [-0.47, 1.5, 0]],
    ['Hand_R', 9, [-0.7, 1.5, 0]],
    ['UpperLeg_L', 0, [0.1, 0.92, 0]],
    ['LowerLeg_L', 11, [0.1, 0.5, 0]],
    ['Foot_L', 12, [0.1, 0.08, 0]],
    ['UpperLeg_R', 0, [-0.1, 0.92, 0]],
    ['LowerLeg_R', 14, [-0.1, 0.5, 0]],
    ['Foot_R', 15, [-0.1, 0.08, 0]],
  ] as [string, number, Vec3][]
).map(([name, parent, pos]) => [name, parent, s(pos)] as [string, number, Vec3]);

const joint = (name: string) => {
  const index = JOINTS.findIndex(([n]) => n === name);
  if (index < 0) throw new Error(`no joint ${name}`);
  return index;
};

type Role = 'body' | 'accent' | 'skin' | 'hair' | 'eyes' | 'cloth';
const ROLES: readonly Role[] = ['skin', 'cloth', 'accent', 'hair', 'eyes', 'body'];

interface Box {
  min: Vec3;
  max: Vec3;
  joint: number;
  role: Role;
}

/** Boxes in the 1.95 m authoring space; scaled to the rig below. */
function box(role: Role, jointName: string, min: Vec3, max: Vec3): Box {
  return { min: s(min), max: s(max), joint: joint(jointName), role };
}
/** The box and its mirror across x = 0 on the `_L` and `_R` joints. */
function pair(role: Role, jointBase: string, min: Vec3, max: Vec3): Box[] {
  return [
    box(role, `${jointBase}_L`, min, max),
    box(role, `${jointBase}_R`, [-max[0], min[1], min[2]], [-min[0], max[1], max[2]]),
  ];
}

interface Character {
  file: string;
  generator: string;
  colours: Record<Role, [number, number, number]>;
  boxes: Box[];
  withClips: boolean;
  /** The shared animation file: the skeleton and the clips, no mesh and no skin. */
  clipsOnly?: boolean;
}

/** Ada: slim, short dark hair, blue top, orange trousers and shoes. */
const ADA: Character = {
  file: 'explorer-ada.gltf',
  generator: 'learning-adventure-island CAE reference humanoid A',
  withClips: true,
  colours: {
    skin: [0.87, 0.67, 0.5],
    cloth: [0.2, 0.42, 0.78],
    accent: [0.93, 0.5, 0.15],
    hair: [0.2, 0.12, 0.08],
    eyes: [0.05, 0.05, 0.08],
    body: [0.6, 0.6, 0.65],
  },
  boxes: [
    box('accent', 'Hips', [-0.17, 0.9, -0.1], [0.17, 1.05, 0.1]),
    box('cloth', 'Spine', [-0.18, 1.05, -0.11], [0.18, 1.3, 0.11]),
    box('cloth', 'Chest', [-0.2, 1.3, -0.12], [0.2, 1.55, 0.12]),
    box('skin', 'Neck', [-0.05, 1.55, -0.05], [0.05, 1.62, 0.05]),
    box('skin', 'Head', [-0.15, 1.62, -0.15], [0.15, 1.92, 0.15]),
    box('hair', 'Head', [-0.16, 1.88, -0.16], [0.16, 1.96, 0.16]),
    box('eyes', 'Head', [-0.09, 1.74, 0.15], [-0.04, 1.79, 0.16]),
    box('eyes', 'Head', [0.04, 1.74, 0.15], [0.09, 1.79, 0.16]),
    ...pair('accent', 'UpperLeg', [0.03, 0.5, -0.07], [0.17, 0.92, 0.07]),
    ...pair('accent', 'LowerLeg', [0.04, 0.08, -0.06], [0.16, 0.5, 0.06]),
    ...pair('body', 'Foot', [0.03, 0, -0.07], [0.17, 0.08, 0.16]),
    ...pair('cloth', 'UpperArm', [0.2, 1.45, -0.05], [0.47, 1.55, 0.05]),
    ...pair('skin', 'LowerArm', [0.47, 1.46, -0.045], [0.7, 1.54, 0.045]),
    ...pair('skin', 'Hand', [0.7, 1.45, -0.04], [0.8, 1.55, 0.04]),
  ],
};

/** Bo: broader, long hair and a ponytail, red top, green trousers, bigger boots. */
const BO: Character = {
  file: 'explorer-bo.gltf',
  generator: 'learning-adventure-island CAE reference humanoid B',
  withClips: false,
  colours: {
    skin: [0.96, 0.82, 0.7],
    cloth: [0.8, 0.18, 0.2],
    accent: [0.2, 0.6, 0.3],
    hair: [0.9, 0.75, 0.3],
    eyes: [0.1, 0.3, 0.6],
    body: [0.3, 0.2, 0.15],
  },
  boxes: [
    box('accent', 'Hips', [-0.2, 0.9, -0.12], [0.2, 1.05, 0.12]),
    box('cloth', 'Spine', [-0.22, 1.05, -0.13], [0.22, 1.3, 0.13]),
    box('cloth', 'Chest', [-0.25, 1.3, -0.14], [0.25, 1.55, 0.14]),
    box('skin', 'Neck', [-0.055, 1.55, -0.055], [0.055, 1.62, 0.055]),
    box('skin', 'Head', [-0.17, 1.62, -0.16], [0.17, 1.9, 0.16]),
    box('hair', 'Head', [-0.19, 1.82, -0.18], [0.19, 2.02, 0.18]),
    box('hair', 'Head', [-0.19, 1.55, -0.2], [0.19, 1.9, -0.14]),
    box('hair', 'Head', [-0.04, 1.6, -0.3], [0.04, 1.9, -0.2]),
    box('eyes', 'Head', [-0.1, 1.72, 0.16], [-0.045, 1.78, 0.17]),
    box('eyes', 'Head', [0.045, 1.72, 0.16], [0.1, 1.78, 0.17]),
    ...pair('accent', 'UpperLeg', [0.03, 0.5, -0.09], [0.19, 0.92, 0.09]),
    ...pair('accent', 'LowerLeg', [0.04, 0.12, -0.07], [0.18, 0.5, 0.07]),
    ...pair('body', 'Foot', [0.02, 0, -0.09], [0.19, 0.12, 0.2]),
    ...pair('cloth', 'UpperArm', [0.25, 1.43, -0.06], [0.47, 1.57, 0.06]),
    ...pair('skin', 'LowerArm', [0.47, 1.45, -0.05], [0.7, 1.55, 0.05]),
    ...pair('skin', 'Hand', [0.7, 1.43, -0.05], [0.82, 1.57, 0.05]),
  ],
};

const FACES: readonly { normal: Vec3; corners: Vec3[] }[] = [
  {
    normal: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
  },
  {
    normal: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
  },
  {
    normal: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
  },
  {
    normal: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
  },
  {
    normal: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    normal: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  },
];

interface MeshData {
  positions: number[];
  normals: number[];
  joints: number[];
  weights: number[];
  indices: number[];
}

function meshOf(boxes: readonly Box[]): MeshData {
  const data: MeshData = { positions: [], normals: [], joints: [], weights: [], indices: [] };
  for (const b of boxes) {
    for (const face of FACES) {
      const base = data.positions.length / 3;
      for (const corner of face.corners) {
        for (let axis = 0; axis < 3; axis++) {
          data.positions.push(corner[axis] ? b.max[axis]! : b.min[axis]!);
        }
        data.normals.push(...face.normal);
        data.joints.push(b.joint, 0, 0, 0);
        data.weights.push(1, 0, 0, 0);
      }
      data.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  return data;
}

function build(character: Character): void {
  const chunks: Buffer[] = [];
  const bufferViews: { buffer: 0; byteOffset: number; byteLength: number; target?: number }[] = [];
  const accessors: Record<string, unknown>[] = [];
  let offset = 0;

  function view(bytes: Buffer, target?: number): number {
    const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]);
    bufferViews.push({
      buffer: 0,
      byteOffset: offset,
      byteLength: bytes.length,
      ...(target ? { target } : {}),
    });
    chunks.push(padded);
    offset += padded.length;
    return bufferViews.length - 1;
  }

  function floats(values: number[], type: string, extra: Record<string, unknown> = {}): number {
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type]!;
    const bytes = Buffer.from(new Float32Array(values).buffer);
    accessors.push({
      bufferView: view(bytes, extra.target as number | undefined),
      componentType: 5126,
      count: values.length / size,
      type,
      ...Object.fromEntries(Object.entries(extra).filter(([key]) => key !== 'target')),
    });
    return accessors.length - 1;
  }

  function bounds(values: number[]) {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < values.length; i += 3) {
      for (let axis = 0; axis < 3; axis++) {
        min[axis] = Math.min(min[axis]!, values[i + axis]!);
        max[axis] = Math.max(max[axis]!, values[i + axis]!);
      }
    }
    return { min, max };
  }

  function primitive(data: MeshData, material: number) {
    const POSITION = floats(data.positions, 'VEC3', { target: 34962, ...bounds(data.positions) });
    const NORMAL = floats(data.normals, 'VEC3', { target: 34962 });
    accessors.push({
      bufferView: view(Buffer.from(new Uint8Array(data.joints).buffer), 34962),
      componentType: 5121,
      count: data.joints.length / 4,
      type: 'VEC4',
    });
    const JOINTS_0 = accessors.length - 1;
    const WEIGHTS_0 = floats(data.weights, 'VEC4', { target: 34962 });
    accessors.push({
      bufferView: view(Buffer.from(new Uint16Array(data.indices).buffer), 34963),
      componentType: 5123,
      count: data.indices.length,
      type: 'SCALAR',
    });
    return {
      attributes: { POSITION, NORMAL, JOINTS_0, WEIGHTS_0 },
      indices: accessors.length - 1,
      material,
    };
  }

  const used = ROLES.filter((role) => character.boxes.some((b) => b.role === role));
  const primitives = used.map((role, index) =>
    primitive(meshOf(character.boxes.filter((b) => b.role === role)), index),
  );

  const inverseBind = JOINTS.flatMap(([, , [x, y, z]]) => [
    1,
    0,
    0,
    0,
    0,
    1,
    0,
    0,
    0,
    0,
    1,
    0,
    -x,
    -y,
    -z,
    1,
  ]);
  const inverseBindMatrices = character.clipsOnly ? -1 : floats(inverseBind, 'MAT4');
  // The Asset Library validator wants known geometry bounds in every default scene, so the
  // animation file carries one 1 cm static triangle (never skinned, never drawn on a character).
  const anchorPositions = [0, 0, 0, 0.01, 0, 0, 0, 0.01, 0];
  const anchor = character.clipsOnly
    ? floats(anchorPositions, 'VEC3', { target: 34962, ...bounds(anchorPositions) })
    : -1;

  function quat(axis: Vec3, angle: number): number[] {
    const s = Math.sin(angle / 2);
    return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)].map((v) =>
      Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(6)),
    );
  }

  function clip(
    name: string,
    times: number[],
    tracks: [jointName: string, axis: Vec3, angles: number[]][],
  ) {
    const input = floats(times, 'SCALAR', { min: [times[0]], max: [times[times.length - 1]] });
    const samplers = tracks.map(([, axis, angles]) => ({
      input,
      output: floats(
        angles.flatMap((angle) => quat(axis, angle)),
        'VEC4',
      ),
      interpolation: 'LINEAR',
    }));
    const channels = tracks.map(([jointName], sampler) => ({
      sampler,
      target: { node: joint(jointName), path: 'rotation' },
    }));
    return { name, samplers, channels };
  }

  const X: Vec3 = [1, 0, 0];
  const Y: Vec3 = [0, 1, 0];
  const Z: Vec3 = [0, 0, 1];
  // The shared clip set (rotations only, no root motion, no scale keys). Authored once, on the
  // Ada file, and played by every character on LAI-Humanoid-v1 through the animation library.
  const animations = character.withClips
    ? [
        clip('Idle', [0, 1, 2], [['Chest', X, [0, 0.04, 0]]]),
        clip(
          'Walk',
          [0, 0.5, 1],
          [
            ['UpperLeg_L', X, [0.5, -0.5, 0.5]],
            ['UpperLeg_R', X, [-0.5, 0.5, -0.5]],
            ['LowerLeg_L', X, [0, 0.4, 0]],
            ['LowerLeg_R', X, [0.4, 0, 0.4]],
            ['UpperArm_L', Y, [0.4, -0.4, 0.4]],
            ['UpperArm_R', Y, [0.4, -0.4, 0.4]],
          ],
        ),
        clip(
          'Wave',
          [0, 0.5, 1, 1.5],
          [
            ['UpperArm_R', Z, [-1.0, -1.0, -1.0, -1.0]],
            ['LowerArm_R', Z, [-0.7, -0.2, -0.7, -0.2]],
          ],
        ),
        clip('Talk', [0, 0.4, 0.8], [['Head', X, [0, 0.08, 0]]]),
        clip(
          'Jump',
          [0, 0.3, 0.6],
          [
            ['UpperLeg_L', X, [0, 0.6, 0]],
            ['UpperLeg_R', X, [0, 0.6, 0]],
            ['LowerLeg_L', X, [0, -0.8, 0]],
            ['LowerLeg_R', X, [0, -0.8, 0]],
            ['UpperArm_L', Z, [0, 0.8, 0]],
            ['UpperArm_R', Z, [0, -0.8, 0]],
          ],
        ),
      ]
    : [];

  const jointNodes = JOINTS.map(([name, parent, world], index) => {
    const parentWorld: Vec3 = parent < 0 ? [0, 0, 0] : JOINTS[parent]![2];
    const children = JOINTS.flatMap(([, p], child) => (p === index ? [child] : []));
    return {
      name,
      translation: world.map((v, axis) => Number((v - parentWorld[axis]!).toFixed(6))),
      ...(children.length ? { children } : {}),
    };
  });
  const MESH_NODE = JOINTS.length;
  const ROOT_NODE = MESH_NODE + 1;
  const buffer = Buffer.concat(chunks);
  const document = {
    asset: {
      version: '2.0',
      generator: character.generator,
      extras: {
        licence: 'original',
        rig: 'LAI-Humanoid-v1',
        use: 'temporary reference humanoid until Finn; test and demonstration only; never shipped',
      },
    },
    scene: 0,
    scenes: [{ nodes: [ROOT_NODE] }],
    nodes: [
      ...jointNodes,
      ...(character.clipsOnly
        ? [{ name: 'Anchor', mesh: 0 }]
        : [{ name: 'Body', mesh: 0, skin: 0 }]),
      {
        name: character.file.replace('.gltf', ''),
        children: [0, MESH_NODE],
      },
    ],
    ...(character.clipsOnly
      ? { meshes: [{ name: 'Anchor', primitives: [{ attributes: { POSITION: anchor } }] }] }
      : {
          skins: [{ joints: JOINTS.map((_, index) => index), skeleton: 0, inverseBindMatrices }],
          meshes: [{ name: 'Body', primitives }],
          materials: used.map((role) => ({
            name: role,
            pbrMetallicRoughness: {
              baseColorFactor: [...character.colours[role], 1],
              metallicFactor: 0,
              roughnessFactor: 0.9,
            },
          })),
        }),
    ...(animations.length ? { animations } : {}),
    accessors,
    bufferViews,
    buffers: [
      {
        byteLength: buffer.length,
        uri: `data:application/octet-stream;base64,${buffer.toString('base64')}`,
      },
    ],
  };
  mkdirSync(OUT_DIR, { recursive: true });
  const path = resolve(OUT_DIR, character.file);
  writeFileSync(path, `${JSON.stringify(document, null, 2)}\n`);
  console.log(`wrote ${path}`);
}

/** The rig's shared animation file: Ada's clips on the same skeleton, nothing to draw. */
const CLIPS: Character = {
  file: 'explorer-clips.gltf',
  generator: 'learning-adventure-island CAE reference animation library',
  withClips: true,
  clipsOnly: true,
  colours: ADA.colours,
  boxes: [],
};

/** A captain's hat for the `head` socket: a static mesh, origin at the base of the crown. */
function buildHat(): void {
  const boxes: Box[] = [
    { min: [-0.16, 0, -0.16], max: [0.16, 0.03, 0.16], joint: 0, role: 'accent' },
    { min: [-0.1, 0.03, -0.1], max: [0.1, 0.16, 0.1], joint: 0, role: 'accent' },
  ];
  const data = meshOf(boxes);
  const positions = Buffer.from(new Float32Array(data.positions).buffer);
  const normals = Buffer.from(new Float32Array(data.normals).buffer);
  const indices = Buffer.from(new Uint16Array(data.indices).buffer);
  const pad = (b: Buffer) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
  const parts = [pad(positions), pad(normals), pad(indices)];
  const buffer = Buffer.concat(parts);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.positions.length; i += 3) {
    for (let a = 0; a < 3; a++) {
      lo[a] = Math.min(lo[a]!, data.positions[i + a]!);
      hi[a] = Math.max(hi[a]!, data.positions[i + a]!);
    }
  }
  const document = {
    asset: {
      version: '2.0',
      generator: 'learning-adventure-island CAE reference hat',
      extras: {
        licence: 'original',
        use: 'temporary reference accessory; test and demonstration only',
      },
    },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'hat-captain', mesh: 0 }],
    meshes: [
      {
        name: 'Hat',
        primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }],
      },
    ],
    materials: [
      {
        name: 'accent',
        pbrMetallicRoughness: {
          baseColorFactor: [0.1, 0.15, 0.4, 1],
          metallicFactor: 0,
          roughnessFactor: 0.9,
        },
      },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: data.positions.length / 3,
        type: 'VEC3',
        min: lo,
        max: hi,
      },
      { bufferView: 1, componentType: 5126, count: data.normals.length / 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5123, count: data.indices.length, type: 'SCALAR' },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.length, target: 34962 },
      { buffer: 0, byteOffset: parts[0]!.length, byteLength: normals.length, target: 34962 },
      {
        buffer: 0,
        byteOffset: parts[0]!.length + parts[1]!.length,
        byteLength: indices.length,
        target: 34963,
      },
    ],
    buffers: [
      {
        byteLength: buffer.length,
        uri: `data:application/octet-stream;base64,${buffer.toString('base64')}`,
      },
    ],
  };
  const path = resolve(OUT_DIR, 'hat-captain.gltf');
  writeFileSync(path, `${JSON.stringify(document, null, 2)}\n`);
  console.log(`wrote ${path}`);
}

build(ADA);
build(BO);
build(CLIPS);
buildHat();
