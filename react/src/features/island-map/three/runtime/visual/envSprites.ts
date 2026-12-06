import {
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Camera,
  type Texture,
} from 'three';
import type { ImageRender, SpritePlacement } from '../../assets/envAssets';

/**
 * LAI-ENV-05 (Trello #277, ADR-074): Asset Library sprites and ground decals. Decorative only:
 * no collider, never raycast (so never focusable or blocking), never a gameplay object (a thing
 * that should block is authored as a placement with its own collision, ENVIRONMENT_ASSETS 3.3).
 *
 * Batching: one `InstancedMesh` (one draw call) per sprite or decal item, however many
 * placements. Billboards turn their instances toward the camera each frame; ground and upright
 * cards are placed once.
 *
 * Depth: ground sprites and decals sit a few millimetres up with polygon offset, so they never
 * z-fight the ground. Blended images do not write depth, so overlapping cut-outs draw cleanly.
 *
 * Sheets: frames run left to right, top to bottom, at the profile's rate. Under reduced motion
 * the first frame holds.
 */

export interface EnvPlacement {
  x: number;
  z: number;
  /** Ground height. Defaults to 0. */
  y?: number;
  /** Radians about the vertical, for GROUND and UPRIGHT cards and decals. */
  rotationY?: number;
  /** Uniform. Defaults to 1. */
  scale?: number;
}

export interface EnvSpriteBatch {
  readonly mesh: InstancedMesh;
  /** Per frame: billboards face the camera; sheets advance. Cheap when there is nothing to do. */
  update(camera: Camera, deltaSeconds: number): void;
  dispose(): void;
}

/** Ground lift: above the ground plane and its own texture, below anything standing on it. */
export const GROUND_LIFT_METRES = 0.012;
const DECAL_LIFT_METRES = 0.008;

/** World size from the spec, else the profile, else the image's aspect from a known side. */
export function spriteSize(
  widthM: number | undefined,
  heightM: number | undefined,
  aspect: number,
): { width: number; height: number } {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  if (widthM && heightM) return { width: widthM, height: heightM };
  if (widthM) return { width: widthM, height: widthM / safeAspect };
  if (heightM) return { width: heightM * safeAspect, height: heightM };
  return { width: 1, height: 1 / safeAspect };
}

function imageAspect(texture: Texture, columns: number, rows: number): number {
  const image = texture.image as { width?: number; height?: number } | undefined;
  const width = image?.width;
  const height = image?.height;
  if (!width || !height) return 1;
  return width / columns / (height / rows);
}

/** Sheet frame offset (Three.js flips Y: row 0 is the top of the image). */
export function frameOffset(frame: number, columns: number, rows: number): [number, number] {
  const column = frame % columns;
  const row = Math.floor(frame / columns);
  return [column / columns, 1 - (row + 1) / rows];
}

function alphaFor(material: MeshStandardMaterial, render: ImageRender | undefined): void {
  // No profile: a cut-out, the safe default for a sprite (a hard edge, depth still written).
  const mode = render?.alphaMode ?? 'MASK';
  if (mode === 'MASK') material.alphaTest = render?.alphaCutoff ?? 0.5;
  else if (mode === 'BLEND') {
    material.transparent = true;
    material.depthWrite = false;
  }
}

/** Neither raycast nor focused: scenery images never take a tap or block a ray. */
function decorative(mesh: InstancedMesh): void {
  mesh.raycast = () => undefined;
  mesh.userData.decorative = true;
}

interface SheetState {
  texture: Texture;
  columns: number;
  rows: number;
  frameCount: number;
  framesPerSecond: number;
  loop: boolean;
  elapsed: number;
  frame: number;
}

function sheetFor(
  texture: Texture,
  render: ImageRender | undefined,
  reducedMotion: boolean,
): SheetState | null {
  const sheet = render?.sheet;
  if (!sheet || sheet.columns * sheet.rows <= 1) return null;
  texture.repeat.set(1 / sheet.columns, 1 / sheet.rows);
  const [u, v] = frameOffset(0, sheet.columns, sheet.rows);
  texture.offset.set(u, v);
  texture.needsUpdate = true;
  return {
    texture,
    columns: sheet.columns,
    rows: sheet.rows,
    frameCount: sheet.frameCount,
    // Reduced motion: the first frame holds.
    framesPerSecond: reducedMotion ? 0 : sheet.framesPerSecond,
    loop: sheet.loop,
    elapsed: 0,
    frame: 0,
  };
}

function advance(sheet: SheetState | null, deltaSeconds: number): void {
  if (!sheet || sheet.framesPerSecond <= 0 || sheet.frameCount <= 1) return;
  sheet.elapsed += deltaSeconds;
  const raw = Math.floor(sheet.elapsed * sheet.framesPerSecond);
  const frame = sheet.loop ? raw % sheet.frameCount : Math.min(raw, sheet.frameCount - 1);
  if (frame === sheet.frame) return;
  sheet.frame = frame;
  const [u, v] = frameOffset(frame, sheet.columns, sheet.rows);
  sheet.texture.offset.set(u, v);
}

export interface SpriteBatchOptions {
  name: string;
  /** The shared texture; the batch clones it (sheets animate their own copy) and frees the clone. */
  texture: Texture;
  render: ImageRender | undefined;
  placements: readonly EnvPlacement[];
  /** Overrides the profile's size and placement. */
  widthM?: number;
  heightM?: number;
  placement?: SpritePlacement;
  reducedMotion: boolean;
}

const UP = new Vector3(0, 1, 0);

export function createSpriteBatch(options: SpriteBatchOptions): EnvSpriteBatch | null {
  if (options.placements.length === 0) return null;
  const render = options.render;
  const profile = render?.sprite;
  const placement: SpritePlacement = options.placement ?? profile?.placement ?? 'BILLBOARD_Y';
  const sheet = render?.sheet;
  const texture = options.texture.clone();
  texture.needsUpdate = true;
  const { width, height } = spriteSize(
    options.widthM ?? profile?.widthM,
    options.heightM ?? profile?.heightM,
    imageAspect(options.texture, sheet?.columns ?? 1, sheet?.rows ?? 1),
  );
  const [anchorX, anchorY] = profile?.anchor ?? [0.5, 1];
  const geometry = new PlaneGeometry(width, height);
  // Anchor at the origin: image space has its origin top left, so y grows downward.
  geometry.translate((0.5 - anchorX) * width, (anchorY - 0.5) * height, 0);
  if (placement === 'GROUND') geometry.rotateX(-Math.PI / 2);
  const material = new MeshStandardMaterial({
    map: texture,
    roughness: 1,
    metalness: 0,
    side: DoubleSide,
  });
  material.name = `env-sprite:${options.name}`;
  alphaFor(material, render);
  if (placement === 'GROUND') {
    material.polygonOffset = true;
    material.polygonOffsetFactor = -1;
    material.polygonOffsetUnits = -2;
  }
  const mesh = new InstancedMesh(geometry, material, options.placements.length);
  mesh.name = `env-sprites:${options.name}`;
  decorative(mesh);
  // Billboards move every frame and may leave the instances' original bounds.
  mesh.frustumCulled = false;

  const lift = placement === 'GROUND' ? GROUND_LIFT_METRES : 0;
  const positions = options.placements.map((p) => new Vector3(p.x, (p.y ?? 0) + lift, p.z));
  const scales = options.placements.map((p) => {
    const s = p.scale ?? 1;
    return new Vector3(s, s, s);
  });
  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const euler = new Euler();
  options.placements.forEach((p, index) => {
    rotation.setFromEuler(euler.set(0, p.rotationY ?? 0, 0));
    mesh.setMatrixAt(index, matrix.compose(positions[index]!, rotation, scales[index]!));
  });
  mesh.instanceMatrix.needsUpdate = true;
  const billboard = placement === 'BILLBOARD' || placement === 'BILLBOARD_Y';
  if (billboard) mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const sheetState = sheetFor(texture, render, options.reducedMotion);

  const cameraPosition = new Vector3();
  const lastCamera = new Vector3(Number.NaN, 0, 0);
  const lastQuaternion = new Quaternion();
  const facing = new Quaternion();
  return {
    mesh,
    update(camera, deltaSeconds) {
      advance(sheetState, deltaSeconds);
      if (!billboard) return;
      camera.getWorldPosition(cameraPosition);
      if (
        cameraPosition.equals(lastCamera) &&
        (placement === 'BILLBOARD_Y' || camera.quaternion.equals(lastQuaternion))
      ) {
        return; // nothing moved
      }
      lastCamera.copy(cameraPosition);
      lastQuaternion.copy(camera.quaternion);
      positions.forEach((position, index) => {
        if (placement === 'BILLBOARD') {
          facing.copy(camera.quaternion);
        } else {
          const yaw = Math.atan2(cameraPosition.x - position.x, cameraPosition.z - position.z);
          facing.setFromAxisAngle(UP, yaw);
        }
        mesh.setMatrixAt(index, matrix.compose(position, facing, scales[index]!));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
      mesh.dispose();
    },
  };
}

export interface DecalBatchOptions {
  name: string;
  texture: Texture;
  render: ImageRender | undefined;
  placements: readonly EnvPlacement[];
  widthM?: number;
  heightM?: number;
  reducedMotion: boolean;
}

/**
 * v1 decals (E-5): flat ground quads with polygon offset, sized from the profile's `decal`
 * block (or the spec), turned by the profile's rotation plus each placement's. `depthM` is for
 * projected decals, which come later. Opacity from the profile.
 */
export function createDecalBatch(options: DecalBatchOptions): EnvSpriteBatch | null {
  if (options.placements.length === 0) return null;
  const render = options.render;
  const profile = render?.decal;
  const sheet = render?.sheet;
  const texture = options.texture.clone();
  texture.needsUpdate = true;
  const { width, height } = spriteSize(
    options.widthM ?? profile?.widthM,
    options.heightM ?? profile?.heightM,
    imageAspect(options.texture, sheet?.columns ?? 1, sheet?.rows ?? 1),
  );
  const geometry = new PlaneGeometry(width, height);
  geometry.rotateX(-Math.PI / 2);
  const material = new MeshStandardMaterial({
    map: texture,
    roughness: 1,
    metalness: 0,
    opacity: profile?.opacity ?? 1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  material.name = `env-decal:${options.name}`;
  // Decals never write depth: they lie on the ground and must not hide what stands on them.
  material.depthWrite = false;
  if ((render?.alphaMode ?? 'BLEND') === 'MASK') material.alphaTest = render?.alphaCutoff ?? 0.5;
  else material.transparent = true;
  if ((profile?.opacity ?? 1) < 1) material.transparent = true;
  const mesh = new InstancedMesh(geometry, material, options.placements.length);
  mesh.name = `env-decals:${options.name}`;
  mesh.renderOrder = 1;
  decorative(mesh);
  const baseTurn = ((profile?.rotationDegrees ?? 0) * Math.PI) / 180;
  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const euler = new Euler();
  options.placements.forEach((p, index) => {
    const s = p.scale ?? 1;
    rotation.setFromEuler(euler.set(0, baseTurn + (p.rotationY ?? 0), 0));
    mesh.setMatrixAt(
      index,
      matrix.compose(
        new Vector3(p.x, (p.y ?? 0) + DECAL_LIFT_METRES, p.z),
        rotation,
        new Vector3(s, s, s),
      ),
    );
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  const sheetState = sheetFor(texture, render, options.reducedMotion);
  return {
    mesh,
    update(_camera, deltaSeconds) {
      advance(sheetState, deltaSeconds);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
      mesh.dispose();
    },
  };
}

/** LOW-tier thinning for purely decorative placements (ENV-2 `decorDensity`). */
export function thinPlacements<T>(placements: readonly T[], density: number): T[] {
  if (density >= 1) return [...placements];
  if (density <= 0) return [];
  const step = 1 / density;
  const kept: T[] = [];
  for (let next = 0; next < placements.length; next += step) {
    kept.push(placements[Math.floor(next)]!);
  }
  return kept;
}
