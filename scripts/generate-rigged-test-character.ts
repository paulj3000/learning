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
 * Shape: a 1.95 m figure of boxes, ground-pivoted (feet at y = 0), facing +Z, untextured, no uvs,
 * no extension.
 * - It conforms to the D21 character skeleton standard (OD-8,
 *   `docs/adventures/character-animation-standard.md` section 2): one skin with exactly the 17
 *   required semantic joints, each once, in a T-pose (arms horizontal), armature scale 1.
 *   Its joint names are its own (`UpperArm_L`, not `leftUpperArm`), so a joint map is needed to
 *   resolve them, as for any real rig; `RIGGED_TEST_CHARACTER_JOINT_MAP` in
 *   `react/src/test/riggedTestCharacter.ts` is that map. Left is the character's own (+X).
 *   No `.` in joint names: three.js's `GLTFLoader` strips `.`, `:`, `/` and brackets from node
 *   names (`PropertyBinding.sanitizeNodeName`), so Blender's `UpperArm.L` loads as `UpperArmL`.
 *   A joint map used at runtime must name the loaded (sanitised) names.
 * - Two skinned meshes sharing the skin (`Body`: torso, head, legs, feet; `Arms`: arms and
 *   hands), each vertex bound fully to one joint.
 * - Three clips from the closed vocabulary: `Idle` (a breath), `Walk` (legs and arms swing),
 *   `Wave` (the right arm raised, the forearm waving).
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

/** Joint: name, parent index (-1 for the root), world position in the bind pose (a T-pose). */
const JOINTS: readonly [string, number, Vec3][] = [
  ['Hips', -1, [0, 0.95, 0]], // 0
  ['Spine', 0, [0, 1.05, 0]], // 1
  ['Chest', 1, [0, 1.3, 0]], // 2
  ['Neck', 2, [0, 1.55, 0]], // 3
  ['Head', 3, [0, 1.62, 0]], // 4
  ['UpperArm_L', 2, [0.2, 1.5, 0]], // 5
  ['LowerArm_L', 5, [0.47, 1.5, 0]], // 6
  ['Hand_L', 6, [0.7, 1.5, 0]], // 7
  ['UpperArm_R', 2, [-0.2, 1.5, 0]], // 8
  ['LowerArm_R', 8, [-0.47, 1.5, 0]], // 9
  ['Hand_R', 9, [-0.7, 1.5, 0]], // 10
  ['UpperLeg_L', 0, [0.1, 0.92, 0]], // 11
  ['LowerLeg_L', 11, [0.1, 0.5, 0]], // 12
  ['Foot_L', 12, [0.1, 0.08, 0]], // 13
  ['UpperLeg_R', 0, [-0.1, 0.92, 0]], // 14
  ['LowerLeg_R', 14, [-0.1, 0.5, 0]], // 15
  ['Foot_R', 15, [-0.1, 0.08, 0]], // 16
];
const joint = (name: string) => {
  const index = JOINTS.findIndex(([n]) => n === name);
  if (index < 0) throw new Error(`no joint ${name}`);
  return index;
};

/** A box from `min` to `max`, every vertex bound to `jointIndex`. */
interface Box {
  min: Vec3;
  max: Vec3;
  joint: number;
}

/** The box and its mirror across x = 0, on the `_L` and `_R` joints. */
function mirrored(min: Vec3, max: Vec3, side: string): Box[] {
  return [
    { min, max, joint: joint(`${side}_L`) },
    { min: [-max[0], min[1], min[2]], max: [-min[0], max[1], max[2]], joint: joint(`${side}_R`) },
  ];
}

const BODY: readonly Box[] = [
  { min: [-0.17, 0.9, -0.1], max: [0.17, 1.05, 0.1], joint: joint('Hips') },
  { min: [-0.18, 1.05, -0.11], max: [0.18, 1.3, 0.11], joint: joint('Spine') },
  { min: [-0.2, 1.3, -0.12], max: [0.2, 1.55, 0.12], joint: joint('Chest') },
  { min: [-0.05, 1.55, -0.05], max: [0.05, 1.62, 0.05], joint: joint('Neck') },
  { min: [-0.15, 1.62, -0.15], max: [0.15, 1.95, 0.15], joint: joint('Head') },
  ...mirrored([0.03, 0.5, -0.07], [0.17, 0.92, 0.07], 'UpperLeg'),
  ...mirrored([0.04, 0.08, -0.06], [0.16, 0.5, 0.06], 'LowerLeg'),
  ...mirrored([0.03, 0, -0.07], [0.17, 0.08, 0.16], 'Foot'),
];
const ARMS: readonly Box[] = [
  ...mirrored([0.2, 1.45, -0.05], [0.47, 1.55, 0.05], 'UpperArm'),
  ...mirrored([0.47, 1.46, -0.045], [0.7, 1.54, 0.045], 'LowerArm'),
  ...mirrored([0.7, 1.45, -0.04], [0.8, 1.55, 0.04], 'Hand'),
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
const Y: Vec3 = [0, 1, 0];
const Z: Vec3 = [0, 0, 1];
const animations = [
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
  // Facing +Z, the right arm points along -X; a negative turn about +Z raises it.
  clip(
    'Wave',
    [0, 0.5, 1, 1.5],
    [
      ['UpperArm_R', Z, [-1.0, -1.0, -1.0, -1.0]],
      ['LowerArm_R', Z, [-0.7, -0.2, -0.7, -0.2]],
    ],
  ),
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
