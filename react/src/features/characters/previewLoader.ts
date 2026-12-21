import type { LoadAsset } from '../npc-manager/engine/servedAppearance';
import type { NpcModelLoader } from '../npc-manager/engine/createNpcRuntime';

/**
 * Turns the app's NPC model loader into the preview's `LoadAsset`: a served reference is
 * `asset-id` or `asset-id@version`. The loader resolves through the child-scoped asset route with
 * the signed-in parent's own token, so nothing here uses the game-runtime cookie. Signed URLs
 * expire, so a remounted preview resolves again rather than keeping a URL.
 */
export function previewLoadAsset(loader: NpcModelLoader): LoadAsset {
  return (ref, signal) => {
    const at = ref.lastIndexOf('@');
    const version = at > 0 ? Number(ref.slice(at + 1)) : NaN;
    const assetRef = Number.isInteger(version)
      ? { assetId: ref.slice(0, at), version }
      : { assetId: ref, version: null };
    return loader(assetRef, signal ?? new AbortController().signal);
  };
}
