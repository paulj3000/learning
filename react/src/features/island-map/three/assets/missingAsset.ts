import { BoxGeometry, Mesh, MeshStandardMaterial } from 'three';

/**
 * The one stand-in for a model that could not be resolved or loaded (TR-7a),
 * shared by the location engine and the asset loader (ASSET-FALLBACK-01, item
 * 7 of the LAI 13 asset engine audit). There is no second placeholder.
 *
 * Loud on purpose: a missing or unpublished asset should be noticed and fixed,
 * never mistaken for content. Children still see something they can walk to
 * and interact with, because focus and interaction belong to the entity's root.
 */

/** A box's size in metres. Structurally the same as the manifest's `PlaceholderSize`. */
export interface MissingModelSize {
  width: number;
  height: number;
  depth: number;
}

/** Stand-in size for a prop, collectible or scenery model that fails to load and names none (TR-7a). */
export const MISSING_MODEL_SIZE: MissingModelSize = { width: 0.6, height: 0.6, depth: 0.6 };
/** Colour of the stand-in for a model that failed to load (TR-7a). */
export const MISSING_MODEL_COLOR = 0xff2bd6;

export interface MissingModelOptions {
  size?: MissingModelSize;
  /** `BOTTOM` (default) stands the box on the origin; `CENTRE` centres it there. */
  anchor?: 'BOTTOM' | 'CENTRE';
  color?: number;
}

/** What a stand-in carries in `userData`, so tests and reports can find it. */
export interface MissingAssetMarker {
  assetId: string;
}

/**
 * A primitive box named `missing-model:<assetId>`, with
 * `userData.missingAsset = { assetId }`. The caller owns its geometry and
 * material and disposes them (`disposeMissingModelPlaceholder`).
 */
export function createMissingModelPlaceholder(
  assetId: string,
  options: MissingModelOptions = {},
): Mesh<BoxGeometry, MeshStandardMaterial> {
  const size = options.size ?? MISSING_MODEL_SIZE;
  const box = new Mesh(
    new BoxGeometry(size.width, size.height, size.depth),
    new MeshStandardMaterial({ color: options.color ?? MISSING_MODEL_COLOR }),
  );
  box.name = `missing-model:${assetId}`;
  box.position.y = options.anchor === 'CENTRE' ? 0 : size.height / 2;
  const marker: MissingAssetMarker = { assetId };
  box.userData.missingAsset = marker;
  return box;
}

/** The asset id when `object` is a stand-in from `createMissingModelPlaceholder`, else undefined. */
export function missingAssetIdOf(object: {
  userData: Record<string, unknown>;
}): string | undefined {
  const marker = object.userData.missingAsset as MissingAssetMarker | undefined;
  return typeof marker?.assetId === 'string' ? marker.assetId : undefined;
}

/** Removes a stand-in from its parent and frees its own geometry and material. */
export function disposeMissingModelPlaceholder(box: Mesh<BoxGeometry, MeshStandardMaterial>): void {
  box.removeFromParent();
  box.geometry.dispose();
  box.material.dispose();
}
