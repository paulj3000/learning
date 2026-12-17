import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { PlaySession, SpawnPoint } from '../../../../../api/play/types';
import { AdventureEntryDialog } from '../../../../adventures/lifecycle/AdventureEntryDialog';
import { useIslandExit } from '../../../../portal/exit/IslandExitContext';
import { checkpointId as namespacedCheckpointId } from '../../../../region-play/regionManifest';
import type { RegionPlayControls } from '../../../../region-play/useRegionPlay';
import type { WorldEngineEventBus } from '../../worldEngineEvents';
import type { RegionPlaySceneApi } from './regionPlayScene';

/**
 * WSE region visits (ADR-087): saving checkpoints into the visit (G2), and the returning child's
 * choice (N8): Continue (where the visit was saved), Start Over (a new visit at the entry, the old
 * one kept), or Go Back. Everything here waits for the server: with `LAI_WSE_ENABLED` off the
 * visit carries neither `checkpointId` nor `actions`, so nothing is saved, no dialog shows, and
 * the Area plays exactly as before.
 *
 * Start Over is shown only when the server offers it (G19, N7), and refused by the server
 * otherwise. Quests, mastery, rewards, items and world changes are the child's, not the visit's:
 * Start Over never touches them.
 */
export interface RegionVisitOptions {
  regionId: string;
  controls: Pick<RegionPlayControls, 'state' | 'saveCheckpoint' | 'startOver'>;
  bus: WorldEngineEventBus | null | undefined;
  sceneApi: unknown;
}

type Phase = 'closed' | 'choose' | 'confirm';

export function useRegionVisit({
  regionId,
  controls,
  bus,
  sceneApi,
}: RegionVisitOptions): ReactNode {
  const { state, saveCheckpoint, startOver } = controls;
  const exit = useIslandExit();
  const [phase, setPhase] = useState<Phase>('closed');
  const [busy, setBusy] = useState(false);
  const [changedNotice, setChangedNotice] = useState(false);
  const asked = useRef(false);
  const requestId = useRef<string | null>(null);

  const bootstrap = state.bootstrap;
  const session = state.session;
  const checkpoints = bootstrap?.checkpoints;

  // A returning child (the visit was already open when the Area loaded) chooses first.
  useEffect(() => {
    if (asked.current || state.status !== 'ready' || !bootstrap) return;
    asked.current = true;
    if (bootstrap.session?.actions?.includes('CONTINUE')) setPhase('choose');
  }, [bootstrap, state.status]);

  // G2: an authored checkpoint the child walks into is saved into the visit (quietly).
  useEffect(() => {
    if (!bus) return undefined;
    const prefix = `${regionId}:`;
    return bus.on('PlayerEnteredZone', ({ zoneId }) => {
      if (zoneId.startsWith(prefix)) void saveCheckpoint(zoneId);
    });
  }, [bus, regionId, saveCheckpoint]);

  const placeAt = useCallback(
    (point: SpawnPoint | null | undefined) => {
      if (!point) return;
      (sceneApi as RegionPlaySceneApi | null)?.placePlayerAt?.(point.x, point.z, point.yaw);
    },
    [sceneApi],
  );

  const savedPoint = (visit: PlaySession | null): SpawnPoint | undefined =>
    visit?.checkpointId
      ? checkpoints?.find(
          (point) => namespacedCheckpointId(regionId, point.checkpointId) === visit.checkpointId,
        )
      : undefined;

  const onContinue = () => {
    placeAt(savedPoint(session));
    setPhase('closed');
  };

  const onConfirmStartOver = async () => {
    if (busy || !session) return;
    setBusy(true);
    requestId.current ??= crypto.randomUUID();
    const started = await startOver(requestId.current);
    setBusy(false);
    if (started) {
      requestId.current = null;
      placeAt(bootstrap?.spawn);
      setPhase('closed');
    } else {
      // Refused or changed elsewhere: the server's choices were re-read; ask again.
      requestId.current = null;
      setChangedNotice(true);
      setPhase('choose');
    }
  };

  if (phase === 'closed' || !bootstrap || !session) return null;
  return (
    <AdventureEntryDialog
      mode={phase === 'confirm' ? 'confirm-start-over' : 'in-progress'}
      adventureTitle={bootstrap.region.title}
      busy={busy}
      canStartOver={session.actions?.includes('START_OVER') ?? false}
      changedNotice={changedNotice}
      onContinue={onContinue}
      onStartOver={() => setPhase('confirm')}
      onPlayAgain={() => undefined}
      onGoBack={() => {
        setPhase('closed');
        exit?.requestLeave();
      }}
      onConfirmStartOver={() => void onConfirmStartOver()}
      onCancelStartOver={() => setPhase('choose')}
    />
  );
}
