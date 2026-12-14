/**
 * LAI-ADV-LIFECYCLE-01c: saving the child's place checkpoint (`worldState.lastCheckpointId`)
 * without losing it to a network drop.
 *
 * Before this, each checkpoint was one fire-and-forget PATCH whose failure was swallowed, so a
 * dropped request lost the child's place. Now:
 * - **Latest wins.** Only the newest checkpoint is sent. One saver serves each child across
 *   every 3D scene they visit (`checkpointSaverFor`), so a retry from a scene the child has left
 *   can never land after a newer save from the next one.
 * - **Sent at once, then coalesced (the debounce).** An idle saver sends a checkpoint the moment it
 *   is reached. Checkpoints reached while that save is in flight (or within an optional quiet
 *   time after it) collapse into one save of the newest.
 * - **Retried, when it may succeed.** A transient failure (a network drop, an unavailable or
 *   failing server: `ApiError.retryable`, or any non-API error) is tried again with capped backoff,
 *   and at once when the browser comes back online. It keeps trying while the app is open, even
 *   after the scene unmounts. A refusal (400, 401, 403, 404, 409) is never retried: that
 *   checkpoint is dropped, and anyone waiting for it is told it was not stored.
 * - **Awaited on exit.** `pending()` is what the AP-04 exit save waits for (`pendingWrites`). It
 *   resolves once the newest checkpoint is stored.
 *
 * It sends only authored ids (`saveCheckpoint` enforces that) and never a position. It never
 * deletes anything.
 */

/**
 * A failure that trying again cannot fix: one that says so (`ApiError.retryable === false`, for a
 * 400, 401, 403, 404 or 409). Read by shape, because the engine runtime never imports the API
 * client (`engineBoundary.test.ts`). Anything else, a plain network error included, is retried.
 */
function refusedForGood(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'retryable' in error &&
    (error as { retryable: unknown }).retryable === false
  );
}

export interface CheckpointSaverDeps {
  save(checkpointId: string): Promise<void>;
  /** Quiet time after a save before the next one is sent. Default 0 (see `DEFAULT_DEBOUNCE_MS`). */
  debounceMs?: number;
  /** Waits between retries; the last one repeats. Default 1, 2, 4, 8, then every 15 seconds. */
  retryDelaysMs?: readonly number[];
  setTimer?(callback: () => void, ms: number): unknown;
  clearTimer?(handle: unknown): void;
  /** The clock for the quiet time. Default `Date.now`. */
  now?(): number;
  /** Calls back when connectivity returns; returns an unsubscribe. Default: `window` `online`. */
  onOnline?(callback: () => void): () => void;
}

export interface CheckpointSaver {
  /** Asks for `checkpointId` to be stored: now if idle, else after the current save (newest wins). */
  request(checkpointId: string): void;
  /** Sends the newest unsent checkpoint now, skipping the quiet time and any retry wait. */
  flush(): void;
  /**
   * Resolves `true` once nothing is waiting (the newest checkpoint is stored), or `false` if the
   * saver is disposed first. Never rejects.
   */
  pending(): Promise<boolean>;
  /** Uses `save` from now on (the newest scene's, when a child moves between scenes). */
  setSave(save: (checkpointId: string) => Promise<void>): void;
  /** The id waiting to be stored, if any (for tests and diagnostics). */
  readonly unsaved: string | null;
  dispose(): void;
}

/**
 * No quiet time by default: a checkpoint is sent as soon as the previous save finishes, and only
 * the newest of those reached meanwhile is sent. A burst costs one request per round trip.
 */
const DEFAULT_DEBOUNCE_MS = 0;
const DEFAULT_RETRY_DELAYS_MS: readonly number[] = [1000, 2000, 4000, 8000, 15000];

function defaultOnOnline(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener('online', callback);
  return () => window.removeEventListener('online', callback);
}

export function createCheckpointSaver(deps: CheckpointSaverDeps): CheckpointSaver {
  const debounceMs = deps.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const retryDelays = deps.retryDelaysMs?.length ? deps.retryDelaysMs : DEFAULT_RETRY_DELAYS_MS;
  const setTimer = deps.setTimer ?? ((callback, ms) => setTimeout(callback, ms));
  const clearTimer =
    deps.clearTimer ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));

  /** The newest checkpoint not yet stored. */
  let unsaved: string | null = null;
  let inFlight = false;
  let timer: unknown = null;
  let failures = 0;
  /** Until this time (ms, `now()`), a new request waits for the quiet time instead of sending. */
  let quietUntil = 0;
  const now = deps.now ?? (() => Date.now());
  let disposed = false;
  /** Each resolves `true` once the newest checkpoint is stored, `false` if released unsaved. */
  let waiters: ((stored: boolean) => void)[] = [];
  let save = deps.save;

  const settleWaiters = (stored = true) => {
    if (unsaved !== null || inFlight) return;
    const done = waiters;
    waiters = [];
    for (const resolve of done) resolve(stored);
  };

  const schedule = (ms: number) => {
    if (timer !== null) clearTimer(timer);
    timer = setTimer(() => {
      timer = null;
      send();
    }, ms);
  };

  function send(): void {
    if (disposed || inFlight || unsaved === null) return;
    const sending = unsaved;
    inFlight = true;
    // A save that throws counts as failed and is retried; one that returns no promise is done.
    new Promise<void>((resolve) => resolve(save(sending))).then(
      () => {
        inFlight = false;
        failures = 0;
        quietUntil = now() + debounceMs;
        // Stored, unless a newer one arrived while this was in flight.
        if (unsaved === sending) unsaved = null;
        if (unsaved !== null) schedule(debounceMs);
        settleWaiters();
      },
      (error: unknown) => {
        inFlight = false;
        if (refusedForGood(error)) {
          // Refused for good: drop it. A newer checkpoint, if one is waiting, is still sent.
          failures = 0;
          if (unsaved === sending) unsaved = null;
          if (unsaved !== null) schedule(0);
          else settleWaiters(false);
          return;
        }
        const wait = retryDelays[Math.min(failures, retryDelays.length - 1)]!;
        failures += 1;
        schedule(wait);
      },
    );
  }

  const stopOnline = (deps.onOnline ?? defaultOnOnline)(() => {
    if (unsaved !== null && !inFlight) schedule(0);
  });

  return {
    request(checkpointId) {
      if (disposed || checkpointId === '') return;
      unsaved = checkpointId;
      if (inFlight || timer !== null) return; // sent after the current save or wait
      const wait = quietUntil - now();
      if (wait > 0) schedule(wait);
      else send();
    },
    flush() {
      if (unsaved !== null && !inFlight) schedule(0);
    },
    pending() {
      if (unsaved === null && !inFlight) return Promise.resolve(true);
      return new Promise<boolean>((resolve) => waiters.push(resolve));
    },
    setSave(next) {
      save = next;
    },
    get unsaved() {
      return unsaved;
    },
    dispose() {
      disposed = true;
      if (timer !== null) clearTimer(timer);
      timer = null;
      stopOnline();
      const done = waiters;
      waiters = [];
      for (const resolve of done) resolve(false);
    },
  };
}

const saversByChild = new Map<string, CheckpointSaver>();

/**
 * The one saver for `childId`, made on first use with `save`. Shared by every scene the child
 * visits, so the newest checkpoint always wins.
 */
export function checkpointSaverFor(
  childId: string,
  save: (checkpointId: string) => Promise<void>,
): CheckpointSaver {
  let saver = saversByChild.get(childId);
  if (!saver) {
    saver = createCheckpointSaver({ save });
    saversByChild.set(childId, saver);
  } else {
    saver.setSave(save);
  }
  return saver;
}

/** Test-only: forget every child's saver (and stop them). */
export function resetCheckpointSaversForTests(): void {
  for (const saver of saversByChild.values()) saver.dispose();
  saversByChild.clear();
}
