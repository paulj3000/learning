import { isAuthPath } from '../destinations/safePath';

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
  /** Read out while `save` runs, for example "Putting it on the shelf...". */
  savingLabel?: string;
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
  /**
   * The work to warn about, or null. With several activities registered, any dirty one warns,
   * and the most recently registered dirty one supplies the words and the `save` action.
   */
  dirty(): UnsavedWork | null;
  clear(): void;
}

let bypassed = false;

/**
 * Turns every unsaved-work guard off (LAI 08, ADR-053; LAI 12 B3): set by sign-out and session
 * expiry before their redirect, so no warning, held Back or browser prompt can block or delay
 * it. It wipes nothing: activities stay registered, and `rearmUnsavedWorkWarnings` (on sign-in)
 * turns the guards back on.
 */
export function bypassUnsavedWorkWarnings(): () => void {
  bypassed = true;
  // The caller can re-arm when its redirect is abandoned (scoped, never permanent).
  return rearmUnsavedWorkWarnings;
}

export function rearmUnsavedWorkWarnings(): void {
  bypassed = false;
}

export function unsavedWorkBypassed(): boolean {
  return bypassed;
}

export function createUnsavedWorkRegistry(): UnsavedWorkRegistry {
  let entries: { id: number; read: () => UnsavedWork }[] = [];
  let nextId = 0;
  return {
    register(read) {
      nextId += 1;
      const id = nextId;
      entries = [...entries, { id, read }];
      return () => {
        entries = entries.filter((entry) => entry.id !== id);
      };
    },
    dirty() {
      if (bypassed) return null;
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
}

/**
 * The in-app path an ordinary link click would open, or null when the guard should let the click
 * through: another site, a new tab or window, a download, a modified or non-primary click, a
 * click something else already handled, an account page (B4), or a move within the page (the
 * skip link and other `#` links, M2).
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
  if (isAuthPath(url.pathname)) return null;
  const here = new URL(currentPath, window.location.origin);
  if (url.pathname === here.pathname && url.search === here.search) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** What the history guard sees of a move (react-router's `useBlocker` arguments, trimmed). */
export interface HistoryMove {
  historyAction: 'POP' | 'PUSH' | 'REPLACE';
  currentLocation: { pathname: string; search: string };
  nextLocation: { pathname: string; search: string };
}

/**
 * LAI 12 B1: whether browser Back or Forward should wait for the unsaved-work warning. Pure, so it
 * is tested on its own. In order: bypassed, clean, not a POP (links and exits have their own
 * guard; redirects such as sign-out and expiry are PUSH or REPLACE and always pass), an account
 * page, a move within the page.
 */
export function shouldBlockHistoryPop(
  move: HistoryMove,
  state: { bypassed: boolean; dirty: boolean },
): boolean {
  if (state.bypassed || !state.dirty) return false;
  if (move.historyAction !== 'POP') return false;
  if (isAuthPath(move.nextLocation.pathname)) return false;
  const samePage =
    move.nextLocation.pathname === move.currentLocation.pathname &&
    move.nextLocation.search === move.currentLocation.search;
  return !samePage;
}
