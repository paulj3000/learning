import { TideTrialPanel } from '../../TideTrialPanel';
import type { LocationViewExtensionOverlayProps } from '../../runtime/viewExtensionRegistry';
import { tryParseTideTrialConfig } from './tideTrialConfig';
import { isTideTrialScene } from './tideTrialScene';

/**
 * The React half of "Beat the Tide" (engine Phase 7, ADR-032): an Explorer's
 * in-scene bridge challenge (moved here from `PirateBuilderBayWorldView.tsx`).
 *
 * Owner decision D13 (option B, 2026-12-08): winning no longer records any
 * world change. `BRIDGE_REPAIRED` comes only from the bridge-repair adventures,
 * which the server enforces (LAI-NAV-09, #320); a bridge already mended stays
 * mended. The win keeps its in-scene result: the deck holds, the child can walk
 * across, and Bolt celebrates. The world is re-read quietly: a failure there
 * never shows the child an error.
 */
export function TideTrialOverlay({
  config,
  sceneApi,
  onClose,
  refreshWorld,
}: LocationViewExtensionOverlayProps) {
  const parsed = tryParseTideTrialConfig(config);
  if (!parsed) return null;
  return (
    <TideTrialPanel
      scene={isTideTrialScene(sceneApi) ? sceneApi : null}
      onWon={async () => {
        try {
          await refreshWorld();
        } catch {
          // Quietly keep the scene as it is; nothing was written, so nothing is lost.
        }
      }}
      onClose={onClose}
    />
  );
}
