import {
  ClampToEdgeWrapping,
  MirroredRepeatWrapping,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  type Wrapping,
} from 'three';
import type { AssetResolver, ResolvedMedia } from './assetResolver';
import type { EnvImageEntry, ImageRender, TextureWrap } from './envAssets';

const WRAPPING: Readonly<Record<TextureWrap, Wrapping>> = {
  REPEAT: RepeatWrapping,
  MIRROR: MirroredRepeatWrapping,
  CLAMP: ClampToEdgeWrapping,
};

/**
 * ADR-074 E-8: colour images are sRGB; a data map (`render.colourSpace` "linear": normal,
 * roughness, metalness, occlusion, ORM, opacity) is never colour-managed. No render block
 * means no profile: sRGB, as before. Wrap comes from the profile's sampling; repeat and
 * rotation are per use (`envMaterials.ts`), never on this shared texture.
 */
export function applyImageRender(texture: Texture, render: ImageRender | undefined): void {
  texture.colorSpace = render?.colourSpace === 'linear' ? NoColorSpace : SRGBColorSpace;
  const wrap = render?.sampling?.wrap;
  if (wrap) {
    texture.wrapS = WRAPPING[wrap];
    texture.wrapT = WRAPPING[wrap];
  }
}

/**
 * Textures and sounds by stable asset id (AM-13). The same seam as models:
 * an id goes to an `AssetResolver`, never to a bucket URL. A missing,
 * retired or wrong-family asset answers `null` so a scene keeps its own
 * fallback (a flat colour, silence) instead of failing.
 *
 * Cache entries are keyed on the resolver's `cacheKey` (`asset@versionId`),
 * so publishing a new default version loads the new file on the next request
 * and disposes the texture it replaces. A URL that merely expired does not
 * reload anything: the resolver re-issues it when it is next asked.
 */

export type TextureFetcher = (url: string) => Promise<Texture>;

export interface ResolvedSound {
  id: string;
  url: string;
  format: string;
  cacheKey: string;
  media: ResolvedMedia | undefined;
}

export interface MediaAssetLoader {
  /** The published image as a texture, or `null` when it is not available. Shared per version. */
  loadTexture(id: string): Promise<Texture | null>;
  /** The image's render profile (env-assets/1), when it has one. Cached with the texture. */
  renderOf(id: string): ImageRender | undefined;
  /**
   * A material map's texture, from the image entry the material inlined (ADR-074). Cached by
   * the entry's own `cacheKey`, never the material's (A4); `null` when the file fails.
   */
  loadImageEntry(entry: EnvImageEntry): Promise<Texture | null>;
  /** A playable URL and metadata for a published sound, or `null` when it is not available. */
  resolveSound(id: string): Promise<ResolvedSound | null>;
  /** Frees every texture this loader created. Call when the scene is torn down. */
  dispose(): void;
}

function defaultFetchTexture(url: string): Promise<Texture> {
  const absolute =
    typeof window !== 'undefined' && window.location
      ? new URL(url, window.location.href).href
      : url;
  return new Promise((resolve, reject) => {
    new TextureLoader().load(absolute, resolve, undefined, (error) =>
      reject(error instanceof Error ? error : new Error('texture failed to load')),
    );
  });
}

export function createMediaAssetLoader(
  resolver: AssetResolver,
  fetchTexture: TextureFetcher = defaultFetchTexture,
): MediaAssetLoader {
  const textures = new Map<string, { key: string; promise: Promise<Texture | null> }>();
  const renders = new Map<string, ImageRender>();
  /** Material maps, by image `cacheKey`. */
  const entries = new Map<string, Promise<Texture | null>>();
  let disposed = false;

  function release(entry: { promise: Promise<Texture | null> }): void {
    void entry.promise.then((texture) => texture?.dispose());
  }

  async function loadTexture(id: string): Promise<Texture | null> {
    if (disposed) return null;
    let resolved;
    try {
      resolved = await resolver.resolve(id, 'image');
    } catch {
      return null;
    }
    const key = resolved.cacheKey ?? `${id}@${resolved.url}`;
    if (resolved.render) renders.set(id, resolved.render);
    else renders.delete(id);
    const render = resolved.render;
    const current = textures.get(id);
    if (current?.key === key) return current.promise;
    if (current) release(current); // a new version replaced it
    const promise = fetchTexture(resolved.url).then(
      (texture) => {
        applyImageRender(texture, render);
        if (disposed || textures.get(id)?.promise !== promise) texture.dispose();
        return texture;
      },
      () => {
        if (textures.get(id)?.promise === promise) textures.delete(id); // retry next time
        return null;
      },
    );
    textures.set(id, { key, promise });
    return promise;
  }

  function loadImageEntry(entry: EnvImageEntry): Promise<Texture | null> {
    if (disposed) return Promise.resolve(null);
    const known = entries.get(entry.cacheKey);
    if (known) return known;
    const promise = fetchTexture(entry.url).then(
      (texture) => {
        applyImageRender(texture, entry.render);
        if (disposed) texture.dispose();
        return texture;
      },
      () => {
        if (entries.get(entry.cacheKey) === promise) entries.delete(entry.cacheKey);
        return null;
      },
    );
    entries.set(entry.cacheKey, promise);
    return promise;
  }

  async function resolveSound(id: string): Promise<ResolvedSound | null> {
    try {
      const resolved = await resolver.resolve(id, 'audio');
      if (resolved.family !== 'audio') return null;
      return {
        id,
        url: resolved.url,
        format: resolved.format ?? '',
        cacheKey: resolved.cacheKey ?? `${id}@${resolved.url}`,
        media: resolved.media,
      };
    } catch {
      return null;
    }
  }

  function dispose(): void {
    disposed = true;
    for (const entry of textures.values()) release(entry);
    for (const promise of entries.values()) release({ promise });
    textures.clear();
    entries.clear();
    renders.clear();
  }

  return { loadTexture, renderOf: (id) => renders.get(id), loadImageEntry, resolveSound, dispose };
}
