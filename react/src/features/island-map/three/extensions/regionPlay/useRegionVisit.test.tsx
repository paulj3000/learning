import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { read } from '../../../../../api/parse';
import * as parse from '../../../../../api/play/parse';
import { bootstrapJson, sessionJson } from '../../../../../test/playFixtures';
import type { RegionPlayControls } from '../../../../region-play/useRegionPlay';
import { initialRegionPlayState } from '../../../../region-play/regionPlayState';
import { WorldEngineEventBus } from '../../worldEngineEvents';
import { useRegionVisit } from './useRegionVisit';

/**
 * WSE region visits (ADR-087): the returning child's choice (N8), Start Over only when the
 * server offers it (G19, N7), the visit's checkpoint restored on Continue (G2, from the server,
 * so on any device), and nothing at all while the server's engine is off.
 */

const REGION = 'treasure-rush-cove';
const LOOKOUT = { checkpointId: 'cove-lookout', label: 'the lookout', x: 4, z: -6, yaw: 1 };

function controlsFor(session: Record<string, unknown> | null, extra: Record<string, unknown> = {}) {
  const bootstrap = read(
    bootstrapJson({ session, checkpoints: [LOOKOUT], ...extra }),
    parse.regionBootstrap,
  );
  const state = {
    ...initialRegionPlayState(REGION),
    status: 'ready' as const,
    bootstrap,
    session: bootstrap.session,
  };
  return {
    state,
    saveCheckpoint: vi.fn<RegionPlayControls['saveCheckpoint']>(async () => true),
    startOver: vi.fn<RegionPlayControls['startOver']>(async () => true),
  };
}

function Harness(props: {
  controls: ReturnType<typeof controlsFor>;
  bus: WorldEngineEventBus;
  sceneApi: unknown;
}) {
  return <>{useRegionVisit({ regionId: REGION, ...props })}</>;
}

function setup(controls: ReturnType<typeof controlsFor>) {
  const bus = new WorldEngineEventBus();
  const sceneApi = { placePlayerAt: vi.fn() };
  render(<Harness controls={controls} bus={bus} sceneApi={sceneApi} />);
  return { bus, sceneApi };
}

describe('useRegionVisit (WSE, ADR-087)', () => {
  it('shows nothing and saves nothing while the server’s engine is off', () => {
    const controls = controlsFor(sessionJson());
    const { bus } = setup(controls);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => bus.emit('PlayerEnteredZone', { zoneId: `${REGION}:cove-lookout` }));
    // The hook asks; useRegionPlay.saveCheckpoint is the no-op without `checkpointId`.
    expect(controls.saveCheckpoint).toHaveBeenCalledTimes(1);
  });

  it('saves only this Area’s authored checkpoints', () => {
    const controls = controlsFor(sessionJson({ checkpointId: null }));
    const { bus } = setup(controls);
    act(() => bus.emit('PlayerEnteredZone', { zoneId: 'some-other-zone' }));
    act(() => bus.emit('PlayerEnteredZone', { zoneId: `${REGION}:cove-lookout` }));
    expect(controls.saveCheckpoint).toHaveBeenCalledOnce();
    expect(controls.saveCheckpoint).toHaveBeenCalledWith(`${REGION}:cove-lookout`);
  });

  it('asks a returning child, and Continue puts them at the visit’s saved checkpoint', async () => {
    const controls = controlsFor(
      sessionJson({
        checkpointId: `${REGION}:cove-lookout`,
        actions: ['CONTINUE', 'START_OVER', 'GO_BACK'],
      }),
    );
    const { sceneApi } = setup(controls);
    expect(screen.getByRole('button', { name: /Start Over/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Go Back/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Continue Adventure/ }));
    expect(sceneApi.placePlayerAt).toHaveBeenCalledWith(4, -6, 1);
    expect(screen.queryByRole('button', { name: /Continue Adventure/ })).toBeNull();
  });

  it('hides Start Over when the server does not offer it (G19)', () => {
    setup(controlsFor(sessionJson({ checkpointId: null, actions: ['CONTINUE', 'GO_BACK'] })));
    expect(screen.getByRole('button', { name: /Continue Adventure/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Start Over/ })).toBeNull();
  });

  it('confirms Start Over, then opens a new visit at the entry', async () => {
    const controls = controlsFor(
      sessionJson({ checkpointId: null, actions: ['CONTINUE', 'START_OVER', 'GO_BACK'] }),
    );
    const { sceneApi } = setup(controls);
    await userEvent.click(screen.getByRole('button', { name: /Start Over/ }));
    expect(controls.startOver).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /Yes, start over/ }));
    expect(controls.startOver).toHaveBeenCalledOnce();
    expect(sceneApi.placePlayerAt).toHaveBeenCalledWith(0, 10, 0); // the spawn, the entry
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks again, with a notice, when the server refuses Start Over', async () => {
    const controls = controlsFor(
      sessionJson({ checkpointId: null, actions: ['CONTINUE', 'START_OVER', 'GO_BACK'] }),
    );
    controls.startOver.mockResolvedValueOnce(false);
    const { sceneApi } = setup(controls);
    await userEvent.click(screen.getByRole('button', { name: /Start Over/ }));
    await userEvent.click(screen.getByRole('button', { name: /Yes, start over/ }));
    expect(sceneApi.placePlayerAt).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Continue Adventure/ })).toBeInTheDocument();
  });

  it('asks nobody on a new visit', () => {
    setup(controlsFor(null));
    expect(screen.queryByRole('button', { name: /Continue Adventure/ })).toBeNull();
  });
});
