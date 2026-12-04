/**
 * The runtime's reading of LAI 07's environment asset contract `env-assets/1`
 * (`docs/ENVIRONMENT_ASSETS.md` section 5, ADR-074). Plain data only: no Three.js
 * type here, so the parser is the same for any renderer. The Django resolver
 * (`djangoAssetResolver.ts`) feeds it; the Three.js adapter is `envMaterials.ts`.
 *
 * Every reader is total: anything malformed is dropped to `undefined` (or the
 * slot to `unavailable`), so the scene keeps its authored fallback instead of
 * failing. A missing `render` block means "no profile": today's behaviour
 * (sRGB, default sampling).
 */

export const ENV_ASSETS_SCHEMA = 'env-assets/1';

export type ImageRole =
  'SURFACE' | 'MATERIAL_MAP' | 'SPRITE' | 'DECAL' | 'PARTICLE' | 'BACKDROP' | 'SKY' | 'PICTURE';
export type ColourSpace = 'srgb' | 'linear';
export type AlphaMode = 'OPAQUE' | 'MASK' | 'BLEND';
export type TextureWrap = 'REPEAT' | 'MIRROR' | 'CLAMP';
export type SpritePlacement = 'GROUND' | 'UPRIGHT' | 'BILLBOARD' | 'BILLBOARD_Y';
export type SkyLayout = 'EQUIRECTANGULAR' | 'CUBE_STRIP' | 'CUBE_GRID';
export type ParticleBlending = 'NORMAL' | 'ADDITIVE';

export interface ImageSampling {
  wrap: TextureWrap;
  seamless: boolean;
  /** Metres one repeat covers. Wins over `repeat` when present (E-1). */
  metresPerRepeat?: number;
  repeat: readonly [number, number];
  /** About the texture centre (E-1). */
  rotationDegrees: number;
}

export interface ImageRender {
  role: ImageRole;
  colourSpace: ColourSpace;
  dataChannel?: string;
  normalConvention?: string;
  alphaMode: AlphaMode;
  alphaCutoff: number;
  sampling?: ImageSampling;
  sprite?: {
    widthM?: number;
    heightM?: number;
    anchor: readonly [number, number];
    placement: SpritePlacement;
  };
  decal?: {
    widthM?: number;
    heightM?: number;
    depthM: number;
    opacity: number;
    rotationDegrees: number;
  };
  sheet?: {
    columns: number;
    rows: number;
    frameCount: number;
    framesPerSecond: number;
    loop: boolean;
  };
  sky?: { layout: SkyLayout };
  particle?: { blending: ParticleBlending; opacity: number };
}

/** One published image as a material map entry carries it (a full image entry, inlined). */
export interface EnvImageEntry {
  id: string;
  url: string;
  expiresAtMs: number;
  cacheKey: string;
  render?: ImageRender;
}

export const MATERIAL_SLOTS = [
  'baseColor',
  'emissive',
  'normal',
  'roughness',
  'metalness',
  'occlusion',
  'orm',
  'opacity',
  'height',
] as const;
export type MaterialSlot = (typeof MATERIAL_SLOTS)[number];

export interface EnvMaterialFactors {
  baseColor: number;
  roughness: number;
  metalness: number;
  emissive: number;
  emissiveIntensity: number;
  opacity: number;
  occlusionStrength: number;
}

export interface EnvMaterialUv {
  metresPerRepeat?: number;
  repeat: readonly [number, number];
  rotationDegrees: number;
  offset: readonly [number, number];
}

/** A resolved material (`family: "material"`). Slots whose texture is missing are absent. */
export interface EnvMaterial {
  id: string;
  /** `material@revision`: covers the body only, never the maps (A4). */
  cacheKey: string;
  factors: EnvMaterialFactors;
  alphaMode: AlphaMode;
  alphaCutoff: number;
  doubleSided: boolean;
  uv: EnvMaterialUv;
  /** A normal map's strength (`maps.normal.scale`). */
  normalScale: number;
  maps: Partial<Record<MaterialSlot, EnvImageEntry>>;
  /** The earliest expiry of any map URL; a material with no maps never expires on its own. */
  expiresAtMs: number;
}

/** What can resolve a material id (the Django resolver; nothing bundled has materials). */
export interface EnvMaterialResolver {
  /** The published material, or `null` when it is unpublished, retired, unknown or unreadable. */
  resolveEnvMaterial(id: string): Promise<EnvMaterial | null>;
}

export const DEFAULT_FACTORS: EnvMaterialFactors = {
  baseColor: 0xffffff,
  roughness: 1,
  metalness: 0,
  emissive: 0,
  emissiveIntensity: 1,
  opacity: 1,
  occlusionStrength: 1,
};

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T;
function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined;
function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback?: T) {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function finite(value: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
    ? value
    : fallback;
}

function positiveOrUndefined(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

function pair(value: unknown, fallback: readonly [number, number], min = -Infinity) {
  if (!Array.isArray(value) || value.length !== 2) return fallback;
  const [a, b] = value;
  return typeof a === 'number' && typeof b === 'number' && Number.isFinite(a) && Number.isFinite(b)
    ? a >= min && b >= min
      ? ([a, b] as const)
      : fallback
    : fallback;
}

const ROLES: readonly ImageRole[] = [
  'SURFACE',
  'MATERIAL_MAP',
  'SPRITE',
  'DECAL',
  'PARTICLE',
  'BACKDROP',
  'SKY',
  'PICTURE',
];
const ALPHA_MODES: readonly AlphaMode[] = ['OPAQUE', 'MASK', 'BLEND'];
const WRAPS: readonly TextureWrap[] = ['REPEAT', 'MIRROR', 'CLAMP'];
const PLACEMENTS: readonly SpritePlacement[] = ['GROUND', 'UPRIGHT', 'BILLBOARD', 'BILLBOARD_Y'];
const SKY_LAYOUTS: readonly SkyLayout[] = ['EQUIRECTANGULAR', 'CUBE_STRIP', 'CUBE_GRID'];
const BLENDINGS: readonly ParticleBlending[] = ['NORMAL', 'ADDITIVE'];

/** The `render` block of an image entry, or `undefined` (no profile, another schema, malformed). */
export function parseImageRender(value: unknown): ImageRender | undefined {
  if (!isObject(value) || value.schema !== ENV_ASSETS_SCHEMA) return undefined;
  const role = oneOf(value.role, ROLES);
  if (!role) return undefined;
  // A data map is never colour-managed (E-8): the role decides, whatever the field says.
  const colourSpace: ColourSpace =
    role === 'MATERIAL_MAP' || value.colourSpace === 'linear' ? 'linear' : 'srgb';
  const render: ImageRender = {
    role,
    colourSpace,
    alphaMode: oneOf(value.alphaMode, ALPHA_MODES, 'OPAQUE'),
    alphaCutoff: finite(value.alphaCutoff, 0.5, 0, 1),
  };
  if (typeof value.dataChannel === 'string') render.dataChannel = value.dataChannel;
  if (typeof value.normalConvention === 'string') render.normalConvention = value.normalConvention;
  if (isObject(value.sampling)) {
    const sampling = value.sampling;
    render.sampling = {
      wrap: oneOf(sampling.wrap, WRAPS, 'REPEAT'),
      seamless: sampling.seamless === true,
      ...(positiveOrUndefined(sampling.metresPerRepeat) !== undefined
        ? { metresPerRepeat: positiveOrUndefined(sampling.metresPerRepeat) }
        : {}),
      repeat: pair(sampling.repeat, [1, 1], 0.01),
      rotationDegrees: finite(sampling.rotationDegrees, 0, -360, 360),
    };
  }
  if (isObject(value.sprite)) {
    const sprite = value.sprite;
    render.sprite = {
      widthM: positiveOrUndefined(sprite.widthM),
      heightM: positiveOrUndefined(sprite.heightM),
      anchor: pair(sprite.anchor, [0.5, 1]),
      placement: oneOf(sprite.placement, PLACEMENTS, 'BILLBOARD_Y'),
    };
  }
  if (isObject(value.decal)) {
    const decal = value.decal;
    render.decal = {
      widthM: positiveOrUndefined(decal.widthM),
      heightM: positiveOrUndefined(decal.heightM),
      depthM: positiveOrUndefined(decal.depthM) ?? 0.25,
      opacity: finite(decal.opacity, 1, 0, 1),
      rotationDegrees: finite(decal.rotationDegrees, 0, -360, 360),
    };
  }
  if (isObject(value.sheet)) {
    const sheet = value.sheet;
    const columns = Math.max(1, Math.floor(finite(sheet.columns, 1, 1)));
    const rows = Math.max(1, Math.floor(finite(sheet.rows, 1, 1)));
    render.sheet = {
      columns,
      rows,
      frameCount: Math.min(columns * rows, Math.max(1, Math.floor(finite(sheet.frameCount, 1, 1)))),
      framesPerSecond: finite(sheet.framesPerSecond, 0, 0, 120),
      loop: sheet.loop !== false,
    };
  }
  if (isObject(value.sky)) {
    const layout = oneOf(value.sky.layout, SKY_LAYOUTS);
    if (layout) render.sky = { layout };
  }
  if (isObject(value.particle)) {
    render.particle = {
      blending: oneOf(value.particle.blending, BLENDINGS, 'NORMAL'),
      opacity: finite(value.particle.opacity, 1, 0, 1),
    };
  }
  return render;
}

/**
 * Reads one image entry as the resolver and material maps send it. `safeUrl` is the
 * resolver's own URL check (https or same-origin path only), so a map URL is held to the
 * same rule as any other asset URL.
 */
export function parseImageEntry(
  value: unknown,
  safeUrl: (url: string) => string | null,
): EnvImageEntry | undefined {
  if (!isObject(value) || value.status !== 'resolved') return undefined;
  if (typeof value.url !== 'string' || typeof value.urlExpiresAt !== 'string') return undefined;
  const expiresAtMs = Date.parse(value.urlExpiresAt);
  if (!Number.isFinite(expiresAtMs)) return undefined;
  if (value.family !== undefined && value.family !== 'image') return undefined;
  const url = safeUrl(value.url);
  if (!url) return undefined;
  const id =
    typeof value.id === 'string' ? value.id : typeof value.ref === 'string' ? value.ref : '';
  if (!id) return undefined;
  const key = isObject(value.cache) ? value.cache.key : undefined;
  const render = parseImageRender(value.render);
  return {
    id,
    url,
    expiresAtMs,
    cacheKey: typeof key === 'string' && key.length > 0 ? key : `${id}@${url}`,
    ...(render ? { render } : {}),
  };
}

/** True for an entry the library sent as a material (`kind` or `family` "material"). */
export function isMaterialEntry(value: unknown): boolean {
  return isObject(value) && (value.family === 'material' || value.kind === 'material');
}

/**
 * A `family: "material"` entry, or `undefined` when it is not resolved or malformed. A map
 * that is unavailable, retired or malformed is left out: the builder then draws that slot from
 * its factor (base colour) or skips it (normal, ORM), as section 5's fallback table says.
 * `nowMs + ttl` bounds a material with no maps.
 */
export function parseMaterialEntry(
  value: unknown,
  safeUrl: (url: string) => string | null,
  nowMs: number,
): EnvMaterial | undefined {
  if (!isMaterialEntry(value) || !isObject(value) || value.status !== 'resolved') return undefined;
  const body = value.material;
  if (!isObject(body) || body.schema !== ENV_ASSETS_SCHEMA) return undefined;
  const id =
    typeof value.id === 'string' ? value.id : typeof value.ref === 'string' ? value.ref : '';
  if (!id) return undefined;
  const cache = isObject(value.cache) ? value.cache : {};
  const cacheKey =
    typeof cache.key === 'string' && cache.key.length > 0 ? cache.key : `${id}@unversioned`;
  const ttlMs = finite(cache.ttl, 3600, 1, 86_400) * 1000;
  const rawFactors = isObject(body.factors) ? body.factors : {};
  const colour = (field: unknown, fallback: number) =>
    Math.floor(finite(field, fallback, 0, 0xffffff));
  const factors: EnvMaterialFactors = {
    baseColor: colour(rawFactors.baseColor, DEFAULT_FACTORS.baseColor),
    roughness: finite(rawFactors.roughness, DEFAULT_FACTORS.roughness, 0, 1),
    metalness: finite(rawFactors.metalness, DEFAULT_FACTORS.metalness, 0, 1),
    emissive: colour(rawFactors.emissive, DEFAULT_FACTORS.emissive),
    emissiveIntensity: finite(rawFactors.emissiveIntensity, 1, 0, 100),
    opacity: finite(rawFactors.opacity, 1, 0, 1),
    occlusionStrength: finite(rawFactors.occlusionStrength, 1, 0, 1),
  };
  const rawUv = isObject(body.uv) ? body.uv : {};
  const metresPerRepeat = positiveOrUndefined(rawUv.metresPerRepeat);
  const uv: EnvMaterialUv = {
    ...(metresPerRepeat !== undefined ? { metresPerRepeat } : {}),
    repeat: pair(rawUv.repeat, [1, 1], 0.01),
    rotationDegrees: finite(rawUv.rotationDegrees, 0, -360, 360),
    offset: pair(rawUv.offset, [0, 0]),
  };
  const maps: Partial<Record<MaterialSlot, EnvImageEntry>> = {};
  let normalScale = 1;
  let expiresAtMs = nowMs + ttlMs;
  const rawMaps = isObject(body.maps) ? body.maps : {};
  for (const slot of MATERIAL_SLOTS) {
    const raw = rawMaps[slot];
    const entry = parseImageEntry(raw, safeUrl);
    if (!entry) continue;
    // A data slot must be a linear material map; a colour slot must not be one (E-8).
    const isDataSlot = slot !== 'baseColor' && slot !== 'emissive';
    const isData = entry.render?.colourSpace === 'linear';
    if (isDataSlot !== isData) continue;
    if (slot === 'normal' && entry.render?.normalConvention === 'DIRECTX') continue; // A1
    maps[slot] = entry;
    expiresAtMs = Math.min(expiresAtMs, entry.expiresAtMs);
    if (slot === 'normal' && isObject(raw)) normalScale = finite(raw.scale, 1, 0, 10);
  }
  // `orm` excludes the separate channels (section 4); keep the packed map if both came.
  if (maps.orm) {
    delete maps.roughness;
    delete maps.metalness;
    delete maps.occlusion;
  }
  return {
    id,
    cacheKey,
    factors,
    alphaMode: oneOf(body.alphaMode, ALPHA_MODES, 'OPAQUE'),
    alphaCutoff: finite(body.alphaCutoff, 0.5, 0, 1),
    doubleSided: body.doubleSided === true,
    uv,
    normalScale,
    maps,
    expiresAtMs,
  };
}
