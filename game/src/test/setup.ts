/**
 * Engine test setup (`game/vitest.config.ts`).
 *
 * Node 25+ has its own global Web Storage. Without `--localstorage-file`, its `localStorage`
 * getter returns `undefined`. Vitest's jsdom environment does not overwrite globals Node already
 * defines, so on a Node 25+ workstation `window.localStorage` is `undefined` in a test that opts
 * into jsdom (`camera/cameraPreference.test.ts` failed with "Cannot read properties of undefined
 * (reading 'clear')"). This puts jsdom's storage back, as `react/src/test/setup.ts` does. CI runs
 * Node 22 (no Node storage), and Node-environment tests have no jsdom: there it does nothing.
 */
function restoreJsdomStorage(): void {
  const dom = (globalThis as { jsdom?: { window: Window } }).jsdom;
  if (!dom) return;
  for (const key of ['localStorage', 'sessionStorage'] as const) {
    if (globalThis[key] !== undefined) continue;
    Object.defineProperty(globalThis, key, {
      configurable: true,
      enumerable: true,
      get: () => dom.window[key],
    });
  }
}

restoreJsdomStorage();
