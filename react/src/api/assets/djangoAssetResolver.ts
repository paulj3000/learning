import {
  parseCollisionProfile,
  type CollisionProfile,
  type CollisionProfiles,
} from '../../features/island-map/three/runtime/collisionProfile';
import {
  BUNDLED_ASSET_RESOLVER,
  FAMILY_FORMATS,
  FAMILY_KINDS,
  type AssetFamily,
  type AssetResolver,
  type ResolvedAsset,
  type ResolvedMedia,
} from '../../features/island-map/three/assets/assetResolver';
import {
  isMaterialEntry,
  parseImageRender,
  parseMaterialEntry,
  type EnvMaterial,
  type EnvMaterialResolver,
  type ImageRender,
} from '../../features/island-map/three/assets/envAssets';
import { getAccessToken } from '../auth';
import { ApiError } from '../errors';
import { createApiClient, type ApiClient } from '../client';
import { DJANGO_API_CONFIG, type DjangoApiConfig } from '../config';

/**
 * An `AssetResolver` backed by the Django asset library (LAI-2200 AM-7,
 * docs/ASSET_LIBRARY.md section 10). It plugs into the existing LAI-2106
 * loader unchanged: `createAssetLoader(djangoAssetResolverFor(childId))`.
 *
 * - Ids a scene asks for in the same tick go out as one request
 *   (`GET children/<child>/assets/?ids=...`), in chunks of 100.
 * - A published answer is cached until its URL is within 60 s of expiry,
 *   then resolved again. The loader caches parsed models by id, so a
 *   running scene never refetches what it already loaded.
 * - `unavailable`, `retired`, an unusable answer, or any API failure falls
 *   back to the bundled resolver, so content keeps its ids and offline or
 *   unpublished assets still load from `public/models/`. When the bundled
 *   resolver does not know the id either it rejects, which is the loader's
 *   existing failure path and draws TR-7a's placeholder.
 * - The two are reported differently (`onIssue`, TR-10): "not published" is
 *   an expected migration state, while a failed request (signed out, wrong
 *   family, Django down) is a fault that must not pass for "not published".
 * - Only `https:` URLs, or same-origin paths, are ever handed to the loader.
 *
 * Lives outside the engine folder: the engine still imports no backend client.
 */

export const MAX_IDS_PER_REQUEST = 100;

/**
 * Why an id was answered by the fallback instead of Django.
 *
 * - `not-published`: Django answered, but has no usable published version
 *   (`unavailable`, `retired`, or an answer this client refuses to load).
 * - `request-failed`: the request itself failed. `error` says how; an
 *   `ApiError` carries the kind (`unauthenticated`, `forbidden`, `not_found`,
 *   `network`, ...) and status. Never cached, so the next load asks again.
 */
export type AssetResolutionIssue =
  | { kind: 'not-published'; id: string; status: string }
  | { kind: 'request-failed'; ids: readonly string[]; error: unknown };
export const REFRESH_BEFORE_EXPIRY_MS = 60_000;

interface PublishedAsset {
  url: string;
  expiresAtMs: number;
  family: AssetFamily;
  format: string;
  cacheKey?: string;
  media?: ResolvedMedia;
  render?: ImageRender;
}

export interface DjangoAssetResolverOptions {
  client: ApiClient;
  childId: string;
  /** Origin to prefix to same-origin delivery paths (the API base); '' for same origin. */
  baseUrl?: string;
  fallback?: AssetResolver;
  now?: () => number;
  /** Told whenever an id falls back. Defaults to `reportAssetResolutionIssue` (the console). */
  onIssue?: (issue: AssetResolutionIssue) => void;
}

/**
 * The default `onIssue`. Both are console warnings (the app's only log
 * channel in the browser), worded apart: a failed request names the error's
 * kind and status only (never a token or URL), while a missing publication
 * says it is expected, since unpublished ids are normal while assets migrate.
 */
export function reportAssetResolutionIssue(issue: AssetResolutionIssue): void {
  if (issue.kind === 'request-failed') {
    const detail =
      issue.error instanceof ApiError
        ? `${issue.error.kind}${issue.error.status ? ` ${issue.error.status}` : ''}`
        : 'unexpected error';
    console.warn(
      `[assets] the asset library request failed (${detail}); using bundled models for: ${issue.ids.join(', ')}`,
    );
    return;
  }
  console.warn(
    `[assets] "${issue.id}" is ${issue.status} in the asset library (expected until it is published); using the bundled model`,
  );
}

/** The Django resolver also answers collision profiles, from the same batched, cached request. */
export interface DjangoAssetResolver extends AssetResolver, EnvMaterialResolver {
  /**
   * Staff-configured collision profiles for these ids (Asset Manager). Ids without one, and
   * every id when the request fails, are absent: the runtime keeps its built-in defaults.
   */
  collisionProfiles(ids: readonly string[]): Promise<CollisionProfiles>;
}

export function createDjangoAssetResolver(
  options: DjangoAssetResolverOptions,
): DjangoAssetResolver {
  const fallback = options.fallback ?? BUNDLED_ASSET_RESOLVER;
  const now = options.now ?? Date.now;
  const onIssue = options.onIssue ?? reportAssetResolutionIssue;
  const report = (issue: AssetResolutionIssue) => {
    try {
      onIssue(issue);
    } catch {
      // Reporting never breaks a scene.
    }
  };
  const baseUrl = options.baseUrl ?? '';
  const childPath = `children/${encodeURIComponent(options.childId)}/assets/`;
  const cache = new Map<string, PublishedAsset | null>();
  /** Every answered id's profile (published or not): a bundled model still follows it. */
  const collisions = new Map<string, CollisionProfile>();
  /** env-assets/1 materials (ADR-074): `null` once answered as not usable. */
  const materials = new Map<string, EnvMaterial | null>();
  let queue: { id: string; settle: (asset: PublishedAsset | null) => void }[] = [];

  function fresh(asset: PublishedAsset | null | undefined): asset is PublishedAsset {
    return !!asset && asset.expiresAtMs - now() > REFRESH_BEFORE_EXPIRY_MS;
  }

  async function fetchChunk(ids: string[]): Promise<Map<string, PublishedAsset | null>> {
    const found = new Map<string, PublishedAsset | null>();
    try {
      const response = await options.client.request(
        'GET',
        `${childPath}?ids=${ids.map(encodeURIComponent).join(',')}`,
      );
      for (const entry of readEntries(response.data)) {
        if (!ids.includes(entry.ref)) continue;
        const profile = parseCollisionProfile(entry.collision);
        if (profile) collisions.set(entry.ref, profile);
        if (isMaterialEntry(entry)) {
          // A material has no file: it is never a model, image or sound (`resolve` answers null).
          const material = parseMaterialEntry(entry, (url) => safeUrl(url, baseUrl), now());
          materials.set(entry.ref, material ?? null);
          found.set(entry.ref, null);
          if (!material) report({ kind: 'not-published', id: entry.ref, status: entry.status });
          continue;
        }
        const published = toPublished(entry, baseUrl);
        found.set(entry.ref, published);
        if (!published) {
          const status = entry.status === 'resolved' ? 'unusable' : entry.status;
          report({ kind: 'not-published', id: entry.ref, status });
        }
      }
    } catch (error) {
      // Any failure: every id in the chunk uses the bundled fallback this time, and says why.
      report({ kind: 'request-failed', ids, error });
    }
    return found;
  }

  async function flush(): Promise<void> {
    const batch = queue;
    queue = [];
    const ids = [...new Set(batch.map((item) => item.id))];
    const results = new Map<string, PublishedAsset | null>();
    for (let start = 0; start < ids.length; start += MAX_IDS_PER_REQUEST) {
      const chunk = await fetchChunk(ids.slice(start, start + MAX_IDS_PER_REQUEST));
      for (const [id, asset] of chunk) results.set(id, asset);
    }
    for (const { id, settle } of batch) {
      const asset = results.get(id) ?? null;
      if (results.has(id)) cache.set(id, asset); // failures are not cached: retry next time
      settle(asset);
    }
  }

  function lookUp(id: string): Promise<PublishedAsset | null> {
    const cached = cache.get(id);
    if (fresh(cached)) return Promise.resolve(cached);
    if (cache.has(id) && cached === null) return Promise.resolve(null);
    return new Promise((settle) => {
      if (queue.length === 0) queueMicrotask(() => void flush());
      queue.push({ id, settle });
    });
  }

  return {
    async collisionProfiles(ids: readonly string[]): Promise<CollisionProfiles> {
      const unique = [...new Set(ids)];
      await Promise.all(unique.map((id) => lookUp(id)));
      const found = new Map<string, CollisionProfile>();
      for (const id of unique) {
        const profile = collisions.get(id);
        if (profile) found.set(id, profile);
      }
      return found;
    },
    async resolve(id: string, family: AssetFamily = 'model'): Promise<ResolvedAsset> {
      const published = await lookUp(id);
      if (published && published.family === family) {
        return {
          id,
          url: published.url,
          source: 'PUBLISHED',
          family: published.family,
          format: published.format,
          cacheKey: published.cacheKey,
          media: published.media,
          ...(published.render ? { render: published.render } : {}),
        };
      }
      if (published) {
        // A texture where a model is needed (or the reverse): not usable here, never mixed up.
        report({ kind: 'not-published', id, status: `a ${published.family}, not a ${family}` });
      }
      return fallback.resolve(id, family);
    },
    async resolveEnvMaterial(id: string): Promise<EnvMaterial | null> {
      const known = materials.get(id);
      if (known && known.expiresAtMs - now() > REFRESH_BEFORE_EXPIRY_MS) return known;
      if (materials.has(id) && known === null) return null;
      // Already answered as a file (a surface texture): not a material, and no second request.
      if (fresh(cache.get(id))) return null;
      // Unknown or about to expire: ask again (its map URLs are re-issued with it).
      materials.delete(id);
      cache.delete(id);
      await lookUp(id);
      return materials.get(id) ?? null;
    },
  };
}

interface Entry {
  ref: string;
  status: string;
  url?: unknown;
  urlExpiresAt?: unknown;
  family?: unknown;
  kind?: unknown;
  format?: unknown;
  cache?: unknown;
  media?: unknown;
  collision?: unknown;
  render?: unknown;
  material?: unknown;
}

function readEntries(data: unknown): Entry[] {
  if (typeof data !== 'object' || data === null) return [];
  const assets = (data as { assets?: unknown }).assets;
  if (!Array.isArray(assets)) return [];
  return assets.filter(
    (entry): entry is Entry =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as Entry).ref === 'string' &&
      typeof (entry as Entry).status === 'string',
  );
}

function toPublished(entry: Entry, baseUrl: string): PublishedAsset | null {
  if (entry.status !== 'resolved') return null;
  if (typeof entry.url !== 'string' || typeof entry.urlExpiresAt !== 'string') return null;
  const expiresAtMs = Date.parse(entry.urlExpiresAt);
  if (!Number.isFinite(expiresAtMs)) return null;
  const url = safeUrl(entry.url, baseUrl);
  if (!url) return null;
  // An answer without a family is a model (a Django that predates AM-13).
  const family = entry.family === undefined ? 'model' : entry.family;
  if (typeof family !== 'string' || !isFamily(family)) return null;
  if (typeof entry.kind === 'string' && !FAMILY_KINDS[family].includes(entry.kind)) return null;
  const format = typeof entry.format === 'string' ? entry.format : family === 'model' ? 'glb' : '';
  if (!FAMILY_FORMATS[family].includes(format)) return null;
  const render = family === 'image' ? parseImageRender(entry.render) : undefined;
  return {
    url,
    expiresAtMs,
    family,
    format,
    cacheKey: readCacheKey(entry.cache),
    media: readMedia(family, entry.media),
    ...(render ? { render } : {}),
  };
}

function isFamily(value: string): value is AssetFamily {
  return Object.prototype.hasOwnProperty.call(FAMILY_FORMATS, value);
}

function readCacheKey(cache: unknown): string | undefined {
  const key = (cache as { key?: unknown } | null)?.key;
  return typeof key === 'string' && key.length > 0 && key.length <= 200 ? key : undefined;
}

const positive = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;

function readMedia(family: AssetFamily, media: unknown): ResolvedMedia | undefined {
  if (family === 'model' || typeof media !== 'object' || media === null) return undefined;
  const raw = media as Record<string, unknown>;
  return family === 'image'
    ? { width: positive(raw.width), height: positive(raw.height) }
    : {
        durationSeconds: positive(raw.durationSeconds),
        sampleRate: positive(raw.sampleRate),
        channels: positive(raw.channels),
      };
}

/** Only an https URL or a same-origin absolute path (never `//host`, `javascript:` or `http:`). */
function safeUrl(url: string, baseUrl: string): string | null {
  if (url.startsWith('/') && !url.startsWith('//')) return `${baseUrl}${url}`;
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

/** The resolver a child's scene would use; the bundled one when this build has no Django API. */
export function djangoAssetResolverFor(
  childId: string,
  config: DjangoApiConfig = DJANGO_API_CONFIG,
): AssetResolver {
  return createDjangoResolverFor(childId, config);
}

/** The Django resolver itself, with collision profiles (Asset Manager). */
export function createDjangoResolverFor(
  childId: string,
  config: DjangoApiConfig = DJANGO_API_CONFIG,
): DjangoAssetResolver {
  return createDjangoAssetResolver({
    client: createApiClient({ baseUrl: config.baseUrl, getAccessToken }),
    childId,
    baseUrl: config.baseUrl,
  });
}
