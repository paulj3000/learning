/**
 * LAI 12 M3: ends full screen so a dialog outside the full-screen element can be seen and used.
 * Quiet when nothing is full screen or the browser refuses (the dialog still opens). Returns the
 * element that was full screen, so Keep can return to it (owner decision P3-2), or null.
 */
export function leaveFullscreenForDialog(doc: Document = document): Element | null {
  const element = doc.fullscreenElement;
  if (!element || typeof doc.exitFullscreen !== 'function') return null;
  void doc.exitFullscreen().catch(() => undefined);
  return element;
}

/**
 * Owner decision P3-2, option A (2026-12-08): Keep goes back into full screen when the dialog had
 * taken the child out of it. Call it inside the Keep handler, so it runs during the tap the
 * browser requires. Quiet if the element has gone, something is already full screen, or the
 * browser refuses (Escape, for one, may not count): the child then stays in the normal view.
 */
export function returnToFullscreen(element: Element, doc: Document = document): void {
  if (doc.fullscreenElement || !element.isConnected) return;
  if (typeof element.requestFullscreen !== 'function') return;
  try {
    void element.requestFullscreen().catch(() => undefined);
  } catch {
    // A browser that throws instead of rejecting: stay in the normal view.
  }
}
