import { DoubleSide, FrontSide, MeshStandardMaterial, type Texture } from 'three';
import type { MediaAssetLoader } from '../../assets/mediaAssets';
import type {
  EnvImageEntry,
  EnvMaterial,
  EnvMaterialResolver,
  ImageRender,
  MaterialSlot,
} from '../../assets/envAssets';
import { DEFAULT_FACTORS } from '../../assets/envAssets';
import type { RenderQuality } from './renderQuality';

/**
 * LAI-ENV-04 (Trello #276, ADR-074): Asset Library materials and surface textures on the
 * runtime's own geometry (ground planes, boxes, built surfaces). Every id goes through the
 * one resolver (`EnvMaterialResolver`, `MediaAssetLoader`); there is no second registry.
 *
 * - An id that names a **material** builds a `MeshStandardMaterial` from its factors and
 *   maps (glTF channel packing: occlusion R, roughness G, metalness B; opacity G).
 * - An id that names a **SURFACE texture** (or an image with no profile) builds a base-colour
 *   material from it alone, with the texture's own sampling.
 * - Anything else (unpublished, retired, unknown, another role, a failed download) answers
 *   `null`, and the caller keeps its authored colour or painted preset. Never an error.
 *
 * Geometry UVs: callers give how many metres one UV unit spans (`uvMetres`). The texture
 * repeats `uvMetres / metresPerRepeat` times per UV unit, so a texel is one size everywhere
 * (E-1). Repeat, offset and rotation are per use: each use clones the shared texture (the
 * image is uploaded once; clones share its source) and the clone is this library's to free.
 * Shared textures belong to the `MediaAssetLoader`, freed by its own `dispose()`.
 *
 * Quality: LOW draws base colour, emissive and opacity only (no normal or ORM sampling on
 * the weakest devices); MEDIUM and HIGH draw every supported map. `height` is ignored (v1).
 */
export interface EnvMaterialLibrary {
  /** The material for `assetId` on geometry whose UV unit spans `uvMetres`, or `null`. */
  get(assetId: string, uvMetres: number): Promise<MeshStandardMaterial | null>;
  /**
   * LAI-ENV-05/06: a published image and its profile, from the same loader (one cache, one
   * disposal). `null` when unavailable or when its role is not one of `roles` (a profile-less
   * image is accepted for any role).
   */
  image(
    assetId: string,
    roles: readonly ImageRender['role'][],
  ): Promise<{ texture: Texture; render: ImageRender | undefined } | null>;
  stats(): { materials: number; textureUses: number; fallbacks: number };
  dispose(): void;
}

export interface EnvMaterialLibraryOptions {
  media: MediaAssetLoader;
  /** Absent where no resolver serves materials: only plain surface textures are used then. */
  materials?: EnvMaterialResolver;
  quality: RenderQuality;
  /** True when this library made `media` for itself and frees its shared textures too. */
  ownsMedia?: boolean;
}

const LOW_SLOTS: ReadonlySet<MaterialSlot> = new Set(['baseColor', 'emissive', 'opacity']);
const DEGREES = Math.PI / 180;

/** Per-use texture transform: repeat from metres, then offset and rotation about the centre. */
interface UvPlan {
  metresPerRepeat?: number;
  repeat: readonly [number, number];
  rotationDegrees: number;
  offset: readonly [number, number];
}

export function repeatFor(plan: UvPlan, uvMetres: number): [number, number] {
  if (plan.metresPerRepeat && plan.metresPerRepeat > 0 && uvMetres > 0) {
    const repeat = uvMetres / plan.metresPerRepeat;
    return [repeat, repeat];
  }
  return [plan.repeat[0], plan.repeat[1]];
}

function planFromRender(render: ImageRender | undefined): UvPlan {
  const sampling = render?.sampling;
  return {
    ...(sampling?.metresPerRepeat ? { metresPerRepeat: sampling.metresPerRepeat } : {}),
    repeat: sampling?.repeat ?? [1, 1],
    rotationDegrees: sampling?.rotationDegrees ?? 0,
    offset: [0, 0],
  };
}

export function createEnvMaterialLibrary(options: EnvMaterialLibraryOptions): EnvMaterialLibrary {
  const built = new Map<string, Promise<MeshStandardMaterial | null>>();
  const materials: MeshStandardMaterial[] = [];
  const clones: Texture[] = [];
  let fallbacks = 0;
  let disposed = false;

  function mapUse(texture: Texture, plan: UvPlan, uvMetres: number): Texture {
    const clone = texture.clone();
    const [u, v] = repeatFor(plan, uvMetres);
    clone.repeat.set(u, v);
    clone.offset.set(plan.offset[0], plan.offset[1]);
    clone.center.set(0.5, 0.5);
    clone.rotation = plan.rotationDegrees * DEGREES;
    clone.needsUpdate = true;
    clones.push(clone);
    return clone;
  }

  async function fromMaterial(
    def: EnvMaterial,
    uvMetres: number,
  ): Promise<MeshStandardMaterial | null> {
    const slots = Object.entries(def.maps) as [MaterialSlot, EnvImageEntry][];
    const wanted = slots.filter(
      ([slot]) => slot !== 'height' && (options.quality !== 'LOW' || LOW_SLOTS.has(slot)),
    );
    const loaded = await Promise.all(
      wanted.map(async ([slot, entry]) => [slot, entry, await options.media.loadImageEntry(entry)]),
    );
    if (disposed) return null;
    const factors = { ...DEFAULT_FACTORS, ...def.factors };
    const material = new MeshStandardMaterial({
      color: factors.baseColor,
      roughness: factors.roughness,
      metalness: factors.metalness,
      emissive: factors.emissive,
      emissiveIntensity: factors.emissiveIntensity,
      opacity: factors.opacity,
      side: def.doubleSided ? DoubleSide : FrontSide,
    });
    material.name = `env-material:${def.id}`;
    for (const [slot, entry, texture] of loaded as [
      MaterialSlot,
      EnvImageEntry,
      Texture | null,
    ][]) {
      if (!texture) continue; // the slot draws from its factor (section 5's fallback table)
      // The material's own uv wins (A4 body); else the map's profile sampling.
      const plan: UvPlan = def.uv.metresPerRepeat
        ? def.uv
        : { ...planFromRender(entry.render), offset: def.uv.offset };
      const t = mapUse(texture, plan, uvMetres);
      switch (slot) {
        case 'baseColor':
          material.map = t;
          break;
        case 'emissive':
          material.emissiveMap = t;
          break;
        case 'normal':
          material.normalMap = t;
          material.normalScale.set(def.normalScale, def.normalScale);
          break;
        case 'roughness':
          material.roughnessMap = t;
          break;
        case 'metalness':
          material.metalnessMap = t;
          break;
        case 'occlusion':
          material.aoMap = t;
          material.aoMapIntensity = factors.occlusionStrength;
          break;
        case 'orm':
          material.aoMap = t;
          material.aoMapIntensity = factors.occlusionStrength;
          material.roughnessMap = t;
          material.metalnessMap = t;
          break;
        case 'opacity':
          material.alphaMap = t;
          break;
        default:
          break;
      }
    }
    applyAlpha(material, def.alphaMode, def.alphaCutoff, factors.opacity);
    materials.push(material);
    return material;
  }

  async function fromSurfaceTexture(
    assetId: string,
    uvMetres: number,
  ): Promise<MeshStandardMaterial | null> {
    const texture = await options.media.loadTexture(assetId);
    if (!texture || disposed) return null;
    const render = options.media.renderOf(assetId);
    // Only a colour surface (or an unprofiled image) paints a surface; a data map never does.
    if (render && render.role !== 'SURFACE' && render.role !== 'PICTURE') return null;
    const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
    material.name = `env-surface:${assetId}`;
    material.map = mapUse(texture, planFromRender(render), uvMetres);
    applyAlpha(material, render?.alphaMode ?? 'OPAQUE', render?.alphaCutoff ?? 0.5, 1);
    materials.push(material);
    return material;
  }

  async function build(assetId: string, uvMetres: number): Promise<MeshStandardMaterial | null> {
    try {
      const def = (await options.materials?.resolveEnvMaterial(assetId)) ?? null;
      if (disposed) return null;
      const material = def
        ? await fromMaterial(def, uvMetres)
        : await fromSurfaceTexture(assetId, uvMetres);
      if (!material) fallbacks += 1;
      return material;
    } catch {
      fallbacks += 1;
      return null;
    }
  }

  return {
    get(assetId, uvMetres) {
      if (disposed) return Promise.resolve(null);
      const key = `${assetId}|${uvMetres}`;
      let promise = built.get(key);
      if (!promise) {
        promise = build(assetId, uvMetres);
        built.set(key, promise);
      }
      return promise;
    },
    async image(assetId, roles) {
      if (disposed) return null;
      try {
        const texture = await options.media.loadTexture(assetId);
        if (!texture || disposed) return null;
        const render = options.media.renderOf(assetId);
        if (render && !roles.includes(render.role)) {
          fallbacks += 1;
          return null;
        }
        return { texture, render };
      } catch {
        fallbacks += 1;
        return null;
      }
    },
    stats: () => ({ materials: materials.length, textureUses: clones.length, fallbacks }),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const texture of clones) texture.dispose();
      for (const material of materials) material.dispose();
      clones.length = 0;
      materials.length = 0;
      built.clear();
      if (options.ownsMedia) options.media.dispose();
    },
  };
}

function applyAlpha(
  material: MeshStandardMaterial,
  mode: 'OPAQUE' | 'MASK' | 'BLEND',
  cutoff: number,
  opacity: number,
): void {
  if (mode === 'MASK') {
    material.alphaTest = cutoff;
  } else if (mode === 'BLEND' || opacity < 1) {
    material.transparent = true;
  }
}
