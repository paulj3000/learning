import { createResourceScope, type ResourceScope } from '@lai/game-engine/core';

/**
 * NAV-ENGINE-PRELOAD-01: a portal transition warms the next scene's assets before the child
 * leaves, following the Asset Engine's transition pattern (`assets/scenePreload.ts`):
 * `await preloadScene(nextId, nextScope)`, then `previousScope.dispose()`.
 *
 * A route change unmounts the old scene (its `location-assets` scope is disposed) before the
 * next scene has loaded its manifest and built its own scope, so assets both scenes use would
 * drop to zero handles in between. A handoff scope bridges the gap:
 *
 * 1. `beginSceneHandoff(nextSceneId, preload)` when the child follows a portal: a
 *    `location-assets` scope starts preloading the next scene and holds its handles.
 * 2. `settleSceneHandoff()` when the next scene's own entry preload has finished: the
 *    handoff scope is disposed. A handoff for another scene (the child went elsewhere) is
 *    disposed too.
 * 3. A handoff nobody settles is disposed after `HANDOFF_TTL_MS`, so a cancelled transition
 *    never pins assets.
 *
 * Navigation owns when; the Asset Engine owns what and how (`preloadScene`, the scope). No
 * child data: a scene id is a slug or region id.
 */

export const HANDOFF_TTL_MS = 30_000;

export type ScenePreload = (sceneId: string, scope: ResourceScope) => Promise<unknown>;

interface Timers {
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

const DEFAULT_TIMERS: Timers = {
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
};

interface Handoff {
  sceneId: string;
  scope: ResourceScope;
  timer: unknown;
}

let pending: Handoff | null = null;
let timers: Timers = DEFAULT_TIMERS;

function release(handoff: Handoff | null): void {
  if (!handoff) return;
  timers.clearTimeout(handoff.timer);
  if (!handoff.scope.disposed) handoff.scope.dispose();
}

/**
 * Starts warming `sceneId` for a transition. Idempotent for the same scene; a handoff for a
 * different scene replaces (and frees) the previous one. A rejected preload is only logged:
 * the next scene still loads its own assets on entry.
 */
export function beginSceneHandoff(sceneId: string, preload: ScenePreload | undefined): void {
  if (!preload || sceneId === '') return;
  if (pending?.sceneId === sceneId && !pending.scope.disposed) return;
  release(pending);
  const scope = createResourceScope('location-assets', {
    onDisposeErrors: (errors) => console.warn('[handoff] could not free some assets', errors),
  });
  const handoff: Handoff = {
    sceneId,
    scope,
    timer: timers.setTimeout(() => {
      if (pending === handoff) pending = null;
      release(handoff);
    }, HANDOFF_TTL_MS),
  };
  pending = handoff;
  void preload(sceneId, scope).catch((error: unknown) => {
    if (!scope.disposed) console.warn(`[handoff ${sceneId}] preload failed`, error);
  });
}

/**
 * The entered scene holds its own handles now: frees the handoff for that scene. With a
 * `sceneId`, a handoff warming another scene is left alone (a scene whose own preload finishes
 * late must not drop the warm-up for the portal the child has just chosen); it still ends at its
 * time-to-live. Without one, frees any handoff. Safe to call with no handoff pending.
 */
export function settleSceneHandoff(sceneId?: string): void {
  if (sceneId !== undefined && pending !== null && pending.sceneId !== sceneId) return;
  const handoff = pending;
  pending = null;
  release(handoff);
}

/** The scene a handoff is warming, if any (tests and diagnostics). */
export function pendingSceneHandoff(): string | null {
  return pending && !pending.scope.disposed ? pending.sceneId : null;
}

/** Tests only: replace the timers and drop any pending handoff. */
export function resetSceneHandoffForTests(testTimers: Timers = DEFAULT_TIMERS): void {
  release(pending);
  pending = null;
  timers = testTimers;
}
