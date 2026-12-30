import type { AnimationClip, Bone, Object3D, SkinnedMesh } from 'three';

/**
 * LAI-Humanoid-v1 rig compatibility (cae.v0 rev 2, docs/cae/CAE-CONTRACTS.md section 4).
 *
 * Pure Three.js, no network. Answers one question for a loaded model: may it join the shared
 * animation library as `LAI-Humanoid-v1`? Joint names in the file are never renamed; a joint map
 * (semantic name to file name) says which node plays each role. The two profiles below mirror
 * `lai/apps/assets/rig_validation.PROFILES` (`d21-test-rig` and `mixamo`); a `finn` profile is
 * added only after real assets are inspected.
 *
 * Findings carry a stable `code` and never a child, asset path or free text.
 */

export const HUMANOID_RIG_ID = 'LAI-Humanoid-v1';

export const SEMANTIC_JOINTS = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'leftUpperArm',
  'leftLowerArm',
  'leftHand',
  'rightUpperArm',
  'rightLowerArm',
  'rightHand',
  'leftUpperLeg',
  'leftLowerLeg',
  'leftFoot',
  'rightUpperLeg',
  'rightLowerLeg',
  'rightFoot',
] as const;
export type SemanticJoint = (typeof SEMANTIC_JOINTS)[number];
export type JointMap = Readonly<Record<SemanticJoint, string>>;

/** Limits from the contract (section 4, "Limits"). */
export const MAX_JOINTS = 60;
export const MAX_WEIGHTS_PER_VERTEX = 4;

function sides(
  pairs: Record<string, readonly [string, string]>,
  map: Record<string, string>,
): void {
  for (const [role, [left, right]] of Object.entries(pairs)) {
    map[`left${role}`] = left;
    map[`right${role}`] = right;
  }
}

function profile(
  core: Record<string, string>,
  pairs: Record<string, readonly [string, string]>,
): JointMap {
  const map = { ...core };
  sides(pairs, map);
  return Object.freeze(map) as JointMap;
}

export const JOINT_PROFILES: Readonly<Record<string, JointMap>> = {
  'd21-test-rig': profile(
    { hips: 'Hips', spine: 'Spine', chest: 'Chest', neck: 'Neck', head: 'Head' },
    {
      UpperArm: ['UpperArm_L', 'UpperArm_R'],
      LowerArm: ['LowerArm_L', 'LowerArm_R'],
      Hand: ['Hand_L', 'Hand_R'],
      UpperLeg: ['UpperLeg_L', 'UpperLeg_R'],
      LowerLeg: ['LowerLeg_L', 'LowerLeg_R'],
      Foot: ['Foot_L', 'Foot_R'],
    },
  ),
  mixamo: profile(
    { hips: 'Hips', spine: 'Spine', chest: 'Spine2', neck: 'Neck', head: 'Head' },
    {
      UpperArm: ['LeftArm', 'RightArm'],
      LowerArm: ['LeftForeArm', 'RightForeArm'],
      Hand: ['LeftHand', 'RightHand'],
      UpperLeg: ['LeftUpLeg', 'RightUpLeg'],
      LowerLeg: ['LeftLeg', 'RightLeg'],
      Foot: ['LeftFoot', 'RightFoot'],
    },
  ),
};

/** Case and punctuation folded, and a `mixamorig` prefix dropped: `UpperArm.L` is `UpperArm_L`. */
export function jointKey(name: string): string {
  return name
    .replace(/^mixamorig[:_]?/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export type RigFindingCode =
  | 'no_scene'
  | 'joint_unmapped'
  | 'joint_ambiguous'
  | 'hierarchy'
  | 'too_many_joints'
  | 'too_many_weights'
  | 'no_skin'
  | 'joint_scale_track'
  | 'root_motion'
  | 'clip_unknown_joint'
  | 'clip_empty';

export interface RigFinding {
  code: RigFindingCode;
  /** A semantic joint or a clip name; never a path, id or child data. */
  subject?: string;
}

export interface RigReport {
  rigId: typeof HUMANOID_RIG_ID;
  /** The profile that matched best, or null when none did. */
  profile: string | null;
  /** Semantic joint to the file's joint name. */
  jointMap: Readonly<Partial<Record<SemanticJoint, string>>>;
  errors: readonly RigFinding[];
  warnings: readonly RigFinding[];
  ok: boolean;
}

function nodesByKey(root: Object3D): Map<string, Object3D[]> {
  const byKey = new Map<string, Object3D[]>();
  root.traverse((node) => {
    if (!node.name) return;
    const key = jointKey(node.name);
    const list = byKey.get(key);
    if (list) list.push(node);
    else byKey.set(key, [node]);
  });
  return byKey;
}

function isBone(node: Object3D): node is Bone {
  return (node as Bone).isBone === true;
}

function boneCount(root: Object3D): number {
  const bones = new Set<Object3D>();
  root.traverse((node) => {
    if (isBone(node)) bones.add(node);
    const skinned = node as SkinnedMesh;
    if (skinned.isSkinnedMesh) for (const bone of skinned.skeleton.bones) bones.add(bone);
  });
  return bones.size;
}

function isAncestor(ancestor: Object3D, node: Object3D): boolean {
  for (let p = node.parent; p; p = p.parent) if (p === ancestor) return true;
  return false;
}

/** Resolves a profile's joints against the scene; a name must match exactly one node. */
export function resolveJoints(
  root: Object3D,
  map: JointMap,
  findings?: RigFinding[],
): Partial<Record<SemanticJoint, Object3D>> {
  const byKey = nodesByKey(root);
  const found: Partial<Record<SemanticJoint, Object3D>> = {};
  for (const semantic of SEMANTIC_JOINTS) {
    const nodes = byKey.get(jointKey(map[semantic])) ?? [];
    if (nodes.length === 1) found[semantic] = nodes[0];
    else if (nodes.length > 1) findings?.push({ code: 'joint_ambiguous', subject: semantic });
  }
  return found;
}

function bestProfile(
  root: Object3D,
  profiles: Readonly<Record<string, JointMap>>,
): { name: string | null; found: Partial<Record<SemanticJoint, Object3D>> } {
  let best: { name: string | null; found: Partial<Record<SemanticJoint, Object3D>>; n: number } = {
    name: null,
    found: {},
    n: -1,
  };
  for (const [name, map] of Object.entries(profiles)) {
    const found = resolveJoints(root, map);
    const n = Object.keys(found).length;
    if (n > best.n) best = { name, found, n };
  }
  return best.n > 0 ? best : { name: null, found: {} };
}

/**
 * Checks a model against LAI-Humanoid-v1 (section 4): the 17 required joints, the `hips >
 * spine > chest > neck > head` order, arm and leg chains by ancestry (so shoulders and clavicles
 * are allowed), 60 joints or fewer and 4 weights per vertex or fewer. `joints` overrides the
 * profile search when the rig version stored a joint map.
 */
export function checkHumanoidRig(
  root: Object3D | null | undefined,
  options: { joints?: JointMap; profiles?: Readonly<Record<string, JointMap>> } = {},
): RigReport {
  const errors: RigFinding[] = [];
  const warnings: RigFinding[] = [];
  if (!root || typeof root.traverse !== 'function') {
    return {
      rigId: HUMANOID_RIG_ID,
      profile: null,
      jointMap: {},
      errors: [{ code: 'no_scene' }],
      warnings,
      ok: false,
    };
  }
  let profileName: string | null = 'stored';
  let found: Partial<Record<SemanticJoint, Object3D>>;
  if (options.joints) {
    found = resolveJoints(root, options.joints, errors);
  } else {
    const best = bestProfile(root, options.profiles ?? JOINT_PROFILES);
    profileName = best.name;
    // Run the winning profile again to report names that matched more than one node.
    const winner = best.name ? (options.profiles ?? JOINT_PROFILES)[best.name] : null;
    found = winner ? resolveJoints(root, winner, errors) : best.found;
  }
  for (const semantic of SEMANTIC_JOINTS) {
    if (!found[semantic] && !errors.some((e) => e.subject === semantic)) {
      errors.push({ code: 'joint_unmapped', subject: semantic });
    }
  }

  const g = (s: SemanticJoint) => found[s];
  const chain = (names: readonly SemanticJoint[]) => {
    for (let i = 1; i < names.length; i += 1) {
      const upper = g(names[i - 1]);
      const lower = g(names[i]);
      if (upper && lower && !isAncestor(upper, lower)) {
        errors.push({ code: 'hierarchy', subject: names[i] });
      }
    }
  };
  chain(['hips', 'spine', 'chest', 'neck', 'head']);
  for (const side of ['left', 'right'] as const) {
    chain(['chest', `${side}UpperArm`, `${side}LowerArm`, `${side}Hand`] as SemanticJoint[]);
    chain(['hips', `${side}UpperLeg`, `${side}LowerLeg`, `${side}Foot`] as SemanticJoint[]);
  }

  if (boneCount(root) > MAX_JOINTS) errors.push({ code: 'too_many_joints' });

  let skinned = 0;
  root.traverse((node) => {
    const mesh = node as SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    skinned += 1;
    const weights = mesh.geometry.getAttribute('skinWeight');
    if (weights && weights.itemSize > MAX_WEIGHTS_PER_VERTEX) {
      errors.push({ code: 'too_many_weights' });
    }
  });
  if (skinned === 0) errors.push({ code: 'no_skin' });

  const jointMap: Partial<Record<SemanticJoint, string>> = {};
  for (const semantic of SEMANTIC_JOINTS) {
    const node = found[semantic];
    if (node) jointMap[semantic] = node.name;
  }
  return {
    rigId: HUMANOID_RIG_ID,
    profile: profileName,
    jointMap,
    errors,
    warnings,
    ok: errors.length === 0,
  };
}

export interface ClipReport {
  ok: boolean;
  errors: readonly RigFinding[];
}

/** The node a track animates: the name before the first `.` (`Hips.quaternion`). */
export function trackTarget(trackName: string): string {
  const dot = trackName.indexOf('.');
  return dot < 0 ? trackName : trackName.slice(0, dot);
}

/**
 * A clip is compatible when it has tracks, every track targets a node in the rig, no joint has a
 * scale track, and the root joint (`hips`) has no position track (no root motion): a walk moves
 * the character through the world, not the clip.
 */
export function checkClipForRig(
  clip: AnimationClip,
  root: Object3D,
  hipsName: string | null,
): ClipReport {
  const errors: RigFinding[] = [];
  if (!clip.tracks || clip.tracks.length === 0) {
    return { ok: false, errors: [{ code: 'clip_empty', subject: clip.name }] };
  }
  const names = new Set<string>();
  root.traverse((node) => {
    if (node.name) names.add(node.name);
  });
  const hips = hipsName ? jointKey(hipsName) : null;
  for (const track of clip.tracks) {
    const target = trackTarget(track.name);
    const path = track.name.slice(target.length + 1);
    if (!names.has(target)) {
      errors.push({ code: 'clip_unknown_joint', subject: clip.name });
    } else if (path.startsWith('scale')) {
      errors.push({ code: 'joint_scale_track', subject: clip.name });
    } else if (hips && jointKey(target) === hips && path.startsWith('position')) {
      errors.push({ code: 'root_motion', subject: clip.name });
    }
  }
  const unique = errors.filter(
    (e, i) => errors.findIndex((o) => o.code === e.code && o.subject === e.subject) === i,
  );
  return { ok: unique.length === 0, errors: unique };
}
