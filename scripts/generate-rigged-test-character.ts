/**
 * Writes `react/src/test/fixtures/models/rigged-test-character.gltf`: a small, original,
 * skinned character for the tests that need a real rig (ASSET-LIC-09, owner decision OD-22).
 *
 * The rig tests used the Quaternius `npc-harbor-master` and `npc-professor-ticktock`, which have
 * no verifiable licence (licence audit C1) and are removed. Every bundled model left is
 * node-animated (generated) or quarantined, so this fixture is the project's only skinned
 * model. It is a **test fixture, not a game asset**: it lives under `react/src/test/`, is not in
 * `ASSET_MANIFEST`, and is never copied to `react/public` or the site build.
 *
 * Shape: a 1.95 m figure of boxes, ground-pivoted, untextured, no uvs, no extension.
 * - One skin, seven joints: Hips > Spine > Head, Spine > ArmL and ArmR, Hips > LegL and LegR.
 * - Two skinned meshes sharing the skin (`Body`: torso, head, legs; `Arms`), each vertex bound
 *   fully to one joint.
 * - Three clips from the closed vocabulary: `Idle` (a breath), `Walk` (legs and arms swing),
 *   `Wave` (the right arm raised and waving).
 * - One embedded buffer, every bufferView reachable and 4-byte aligned.
 *
 * Run via `npx tsx scripts/generate-rigged-test-character.ts`. Output is checked in.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUTPUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'react/src/test/fixtures/models/rigged-test-character.gltf',
);

type Vec3 = [number, number, number];

/** Joint: name, parent index (-1 for the root), world position in the bind pose. */
const JOINTS: readonly [string, number, Vec3][] = [
  ['Hips', -1, [0, 0.95, 0]],
  ['Spine', 0, [0, 1.1, 0]],
  ['Head', 1, [0, 1.65, 0]],
  ['ArmL', 1, [0.3, 1.55, 0]],
  ['ArmR', 1, [-0.3, 1.55, 0]],
  ['LegL', 0, [0.1, 0.95, 0]],
  ['LegR', 0, [-0.1, 0.95, 0]],
];
const joint = (name: string) => JOINTS.findIndex(([n]) => n === name);

/** A box from `min` to `max`, every vertex bound to `jointIndex`. */
interface Box {
  min: Vec3;
  max: Vec3;
  joint: number;
}

const BODY: readonly Box[] = [
  { min: [-0.2, 1.0, -0.125], max: [0.2, 1.6, 0.125], joint: joint('Spine') },
  { min: [-0.15, 1.65, -0.15], max: [0.15, 1.95, 0.15], joint: joint('Head') },
  { min: [0.03, 0, -0.07], max: [0.17, 0.95, 0.07], joint: joint('LegL') },
  { min: [-0.17, 0, -0.07], max: [-0.03, 0.95, 0.07], joint: joint('LegR') },
];
const ARMS: readonly Box[] = [
  { min: [0.25, 0.95, -0.05], max: [0.35, 1.55, 0.05], joint: joint('ArmL') },
  { min: [-0.35, 0.95, -0.05], max: [-0.25, 1.55, 0.05], joint: joint('ArmR') },
];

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
  for (const box of boxes) {
    for (const face of FACES) {
      const base = data.positions.length / 3;
      for (const corner of face.corners) {
        for (let axis = 0; axis < 3; axis++) {
          data.positions.push(corner[axis] ? box.max[axis]! : box.min[axis]!);
        }
        data.normals.push(...face.normal);
        data.joints.push(box.joint, 0, 0, 0);
        data.weights.push(1, 0, 0, 0);
      }
      data.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  return data;
}

// --- buffer assembly ------------------------------------------------------------------------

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

const meshes = [
  { name: 'Body', primitives: [primitive(meshOf(BODY), 0)] },
  { name: 'Arms', primitives: [primitive(meshOf(ARMS), 1)] },
];

// Inverse bind matrices: each joint's bind pose is a pure translation to its world position.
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
const inverseBindMatrices = floats(inverseBind, 'MAT4');

// --- animation ------------------------------------------------------------------------------

function quat(axis: Vec3, angle: number): number[] {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)].map((v) =>
    Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(6)),
  );
}

/** One clip: per joint, keyframe angles about an axis at the given times. */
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
const Z: Vec3 = [0, 0, 1];
const animations = [
  clip('Idle', [0, 1, 2], [['Spine', X, [0, 0.04, 0]]]),
  clip(
    'Walk',
    [0, 0.5, 1],
    [
      ['LegL', X, [0.5, -0.5, 0.5]],
      ['LegR', X, [-0.5, 0.5, -0.5]],
      ['ArmL', X, [-0.4, 0.4, -0.4]],
      ['ArmR', X, [0.4, -0.4, 0.4]],
    ],
  ),
  clip('Wave', [0, 0.5, 1, 1.5], [['ArmR', Z, [-2.6, -2.2, -2.6, -2.2]]]),
];

// --- document -------------------------------------------------------------------------------

const jointNodes = JOINTS.map(([name, parent, world], index) => {
  const parentWorld: Vec3 = parent < 0 ? [0, 0, 0] : JOINTS[parent]![2];
  const children = JOINTS.flatMap(([, p], child) => (p === index ? [child] : []));
  return {
    name,
    translation: world.map((v, axis) => Number((v - parentWorld[axis]!).toFixed(6))),
    ...(children.length ? { children } : {}),
  };
});
const BODY_NODE = JOINTS.length;
const ARMS_NODE = BODY_NODE + 1;
const ROOT_NODE = BODY_NODE + 2;

const buffer = Buffer.concat(chunks);
const document = {
  asset: {
    version: '2.0',
    generator: 'learning-adventure-island rigged test fixture',
    extras: { licence: 'original', use: 'test fixture only; never shipped' },
  },
  scene: 0,
  scenes: [{ nodes: [ROOT_NODE] }],
  nodes: [
    ...jointNodes,
    { name: 'Body', mesh: 0, skin: 0 },
    { name: 'Arms', mesh: 1, skin: 0 },
    { name: 'RiggedTestCharacter', children: [0, BODY_NODE, ARMS_NODE] },
  ],
  skins: [{ joints: JOINTS.map((_, index) => index), skeleton: 0, inverseBindMatrices }],
  meshes,
  materials: [
    {
      name: 'Body',
      pbrMetallicRoughness: {
        baseColorFactor: [0.35, 0.55, 0.8, 1],
        metallicFactor: 0,
        roughnessFactor: 0.9,
      },
    },
    {
      name: 'Arms',
      pbrMetallicRoughness: {
        baseColorFactor: [0.95, 0.75, 0.55, 1],
        metallicFactor: 0,
        roughnessFactor: 0.9,
      },
    },
  ],
  animations,
  accessors,
  bufferViews,
  buffers: [
    {
      byteLength: buffer.length,
      uri: `data:application/octet-stream;base64,${buffer.toString('base64')}`,
    },
  ],
};

mkdirSync(dirname(OUTPUT), { recursive: true });
writeFileSync(OUTPUT, `${JSON.stringify(document, null, 2)}\n`);
console.log(`wrote ${OUTPUT}`);
