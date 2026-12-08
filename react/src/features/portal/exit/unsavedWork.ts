/**
 * LAI-NAV-16g (owner decision 16g, 2026-12-08): the leave warning for unsaved work.
 *
 * An activity says only whether it has unsaved work (`dirty`) and which choices the warning
 * offers; the Navigation Engine owns when the warning appears and where the child goes after it.
 *
 * Privacy (LAI 08): this path reads in-memory state only. It sends nothing to the server, writes
 * no browser storage (no local or session storage, IndexedDB, Cache API or cookies), and never
 * logs or reports the work itself. It holds no draft at all: the activity keeps its own draft in
 * component state, which goes when the activity unmounts (a child switch, sign-out or expiry).
 */

/** The choices the warning offers, in the activity's own words (readable aloud, no em dashes). */
export interface UnsavedWorkPrompt {
  /** The question, for example "Leave your story?". */
  title: string;
  /** One plain line, for example "Your story is not on the shelf yet.". */
  body: string;
  /** Stays with the work, for example "Keep writing". Focused first. */
  keepLabel: string;
  /** Goes to the place the child chose, for example "Leave without saving". */
  leaveLabel: string;
  /**
   * Optional: finish the work, then go (for example "Put it on the shelf"). It must call only the
   * activity's existing explicit finish or submit, the same action the child could take on the
   * page. Never wire it to send or store a draft: unfinished work is never sent to the server
   * (owner decision 16g, LAI 08). If it fails, the child stays with the work and the activity shows
   * its own message.
   */
  save?: { label: string; run(): void | Promise<void> };
}

export interface UnsavedWork extends UnsavedWorkPrompt {
  /** True while there is work that leaving would lose. The warning shows only then. */
  dirty: boolean;
}

/** The words used when an activity gives none of its own. */
export const UNSAVED_WORK_DEFAULTS: UnsavedWorkPrompt = {
  title: 'Leave without saving?',
  body: 'What you made here is not saved yet.',
  keepLabel: 'Keep going',
  leaveLabel: 'Leave without saving',
};

export interface UnsavedWorkRegistry {
  register(read: () => UnsavedWork): () => void;
  /** The most recently registered work that is dirty now, or null. */
  dirty(): UnsavedWork | null;
  clear(): void;
}

const liveRegistries = new Set<UnsavedWorkRegistry>();

/**
 * For a forced sign-out or session-expiry redirect (LAI 08, ADR-053): drop every registration at
 * once, so no warning (in the page or the browser's own reload prompt) can block or delay it.
 * The in-app sign-out and expiry already pass: they unmount the island, which clears its registry,
 * and a router redirect is never intercepted. This is for any hard redirect.
 */
export function bypassUnsavedWorkWarnings(): void {
  for (const registry of liveRegistries) registry.clear();
}

export function createUnsavedWorkRegistry(): UnsavedWorkRegistry {
  let entries: { id: number; read: () => UnsavedWork }[] = [];
  let nextId = 0;
  const registry: UnsavedWorkRegistry = {
    register(read) {
      nextId += 1;
      const id = nextId;
      entries = [...entries, { id, read }];
      return () => {
        entries = entries.filter((entry) => entry.id !== id);
      };
    },
    dirty() {
      for (let i = entries.length - 1; i >= 0; i -= 1) {
        const work = entries[i].read();
        if (work.dirty) return work;
      }
      return null;
    },
    clear() {
      entries = [];
    },
  };
  return registry;
}

/** Tracks a registry while its island is mounted, for `bypassUnsavedWorkWarnings`. */
export function trackRegistry(registry: UnsavedWorkRegistry): () => void {
  liveRegistries.add(registry);
  return () => {
    registry.clear();
    liveRegistries.delete(registry);
  };
}

/**
 * The in-app path an ordinary link click would open, or null when the guard should let the click
 * through: another site, a new tab or window, a download, a modified or non-primary click, a
 * click something else already handled, or a link to the page the child is on.
 */
export function guardedLinkPath(event: MouseEvent, currentPath: string): string | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const target = event.target;
  if (!(target instanceof Element)) return null;
  const anchor = target.closest('a[href]');
  if (!(anchor instanceof HTMLAnchorElement)) return null;
  if (anchor.hasAttribute('download')) return null;
  const opens = anchor.getAttribute('target');
  if (opens && opens !== '_self') return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  const path = `${url.pathname}${url.search}${url.hash}`;
  return path === currentPath ? null : path;
}
