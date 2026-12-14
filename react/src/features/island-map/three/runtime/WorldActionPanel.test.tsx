import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { WorldInteraction } from '../../worldObjects';

const { resumeOrStartSession } = vi.hoisted(() => ({
  resumeOrStartSession: vi.fn(async () => ({ id: 'session-1' })),
}));
vi.mock('../../../adventures/api', () => ({ resumeOrStartSession }));

import { WorldActionPanel } from './WorldActionPanel';
import { pendingSceneHandoff, settleSceneHandoff, type ScenePreload } from './sceneHandoff';

/**
 * ADR-041 return flow for the source-authored launch objects: an Adventure begun from a thing
 * in a 3D Area (`START_ADVENTURE`) ends back in that 3D Area.
 */

const START: WorldInteraction = {
  id: 'bay-bridge',
  type: 'OBJECT',
  trigger: 'TAP',
  title: 'The broken bridge',
  targetId: 'bridge',
  action: {
    kind: 'START_ADVENTURE',
    locationSlug: 'pirate-builder-bay',
    templateSlug: 'repair-the-moonlight-bridge',
  },
};

function Where() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

function renderPanel(regionId?: string) {
  return render(
    <MemoryRouter initialEntries={['/island/child-1/explore/pirate-builder-bay']}>
      <Routes>
        <Route
          path="/island/:childId/explore/:regionId"
          element={
            <WorldActionPanel
              childId="child-1"
              ageBand="PATHFINDER"
              interaction={START}
              onDismiss={vi.fn()}
              onDiscovered={vi.fn()}
              regionId={regionId}
            />
          }
        />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('starting an adventure from a 3D Area', () => {
  it('opens the adventure with a way back to this 3D Area', async () => {
    renderPanel('pirate-builder-bay');
    await userEvent.click(screen.getByRole('button', { name: 'Start the adventure' }));
    const where = await screen.findByTestId('where');
    const url = new URL(where.textContent ?? '', 'http://app');
    expect(url.pathname).toBe(
      '/island/child-1/locations/pirate-builder-bay/adventures/repair-the-moonlight-bridge',
    );
    expect(url.searchParams.get('returnTo')).toBe('/island/child-1/explore/pirate-builder-bay');
    // LAI-ADV-LIFECYCLE-01b: it only navigates; the Adventure page's entry gate decides.
    expect(resumeOrStartSession).not.toHaveBeenCalled();
  });

  it('opens it as before when no 3D Area is named', async () => {
    renderPanel();
    await userEvent.click(screen.getByRole('button', { name: 'Start the adventure' }));
    const where = await screen.findByTestId('where');
    expect(where.textContent).toBe(
      '/island/child-1/locations/pirate-builder-bay/adventures/repair-the-moonlight-bridge',
    );
  });
});

describe('a path to a Place inside a 3D scene (LAI-NAV-04, M-WH-3)', () => {
  function navigate(
    to: string,
    ageBand: 'SPROUT' | 'PATHFINDER',
    regionId?: string,
    preloadScene?: ScenePreload,
  ) {
    const interaction: WorldInteraction = {
      id: 'path',
      type: 'LOCATION',
      trigger: 'TAP',
      title: 'A path',
      targetId: 'path',
      action: { kind: 'NAVIGATE', to },
    };
    return render(
      <MemoryRouter>
        <WorldActionPanel
          childId="child-1"
          ageBand={ageBand}
          interaction={interaction}
          onDismiss={vi.fn()}
          onDiscovered={vi.fn()}
          regionId={regionId}
          preloadScene={preloadScene}
        />
      </MemoryRouter>,
    );
  }

  it('warms the 3D scene the portal opens when the child follows it (NAV-ENGINE-PRELOAD-01)', async () => {
    const preload = vi.fn<ScenePreload>(async () => undefined);
    navigate('locations/pirate-builder-bay', 'PATHFINDER', 'welcome-harbor', preload);
    expect(preload).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('link', { name: 'Go there' }));
    expect(preload).toHaveBeenCalledTimes(1);
    expect(preload.mock.calls[0]![0]).toBe('pirate-builder-bay');
    expect(pendingSceneHandoff()).toBe('pirate-builder-bay');
    settleSceneHandoff();
  });

  it('warms nothing for a portal that opens a page', async () => {
    const preload = vi.fn<ScenePreload>(async () => undefined);
    navigate('locations/lantern-tide-pools', 'PATHFINDER', 'welcome-harbor', preload);
    await userEvent.click(screen.getByRole('link', { name: 'Go there' }));
    expect(preload).not.toHaveBeenCalled();
  });

  it('opens Pirate Builder Bay in 3D for a Pathfinder, coming back to the harbor walk', () => {
    navigate('locations/pirate-builder-bay', 'PATHFINDER', 'welcome-harbor');
    const back = encodeURIComponent('/island/child-1/explore/welcome-harbor');
    // BR20: scene to scene, so the bay seats the child beside the way back (NAV-ENGINE-04b).
    expect(screen.getByRole('link', { name: 'Go there' })).toHaveAttribute(
      'href',
      `/island/child-1/explore/pirate-builder-bay?returnTo=${back}&from=welcome-harbor`,
    );
  });

  it('starts the bridge adventure directly for a Sprout (D-NAV-01-A), never the Place page', () => {
    navigate('locations/pirate-builder-bay', 'SPROUT', 'welcome-harbor');
    const href = screen.getByRole('link', { name: 'Go there' }).getAttribute('href') ?? '';
    expect(
      href.startsWith(
        '/island/child-1/locations/pirate-builder-bay/adventures/three-planks-for-the-bridge?returnTo=',
      ),
    ).toBe(true);
  });

  it('keeps a Place that is not a registered destination as it was (GE-077)', () => {
    navigate('locations/lantern-tide-pools', 'PATHFINDER', 'welcome-harbor');
    expect(screen.getByRole('link', { name: 'Go there' })).toHaveAttribute(
      'href',
      '/island/child-1/locations/lantern-tide-pools',
    );
  });
});
