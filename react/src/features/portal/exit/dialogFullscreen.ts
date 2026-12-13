/**
 * LAI 12 M3: ends full screen so a dialog outside the full-screen element can be seen and used.
 * Quiet when nothing is full screen or the browser refuses (the dialog still opens).
 */
export function leaveFullscreenForDialog(doc: Document = document): void {
  if (!doc.fullscreenElement || typeof doc.exitFullscreen !== 'function') return;
  void doc.exitFullscreen().catch(() => undefined);
}
