import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { getDestination } from '../portal/destinations/destinations';
import { standardExits } from '../portal/destinations/standardExits';
import { IslandExitProvider, useExitParticipant } from '../portal/exit/IslandExitContext';
import { StandardExitControls } from '../portal/exit/StandardExitControls';
import { sceneExit } from '../island-map/three/runtime/ThreeLocationWorldView';
import type { ThreeLocationManifest } from '../island-map/three/runtime/locationManifest';
import { DRAGONS_SANCTUARY_MANIFEST } from '../island-map/three/runtime/manifests/dragonsSanctuary';
import { FOSSIL_RIDGE_CAMP_MANIFEST } from '../island-map/three/runtime/manifests/fossilRidgeCamp';

/**
 * LAI-NAV-03 under D-NAV-16 (owner, 2026-12-08): LAI 03's five destinations and their story
 * chapters get the standard exit set from LAI 04's contract, with no exit target of their own.
 * D-NAV-16a: no home-Realm exit, and none for North Pole (its Realm page only previews the
 * village). D-NAV-16b option A: from a scene, "Back to Welcome Harbor" opens the 3D harbor.
 */
const CHILD = 'child-1';
const island = `/island/${CHILD}`;
const HARBOR_3D = { label: 'Back to Welcome Harbor', href: `${island}/explore/welcome-harbor` };
const HARBOR_PAGE = { label: 'Back to Welcome Harbor', href: island };
const LEAVE = { label: 'Leave island', href: `${island}/realms` };

const exitsAt = (pathname: string) =>
  standardExits({ childId: CHILD, pathname }).map(({ label, href }) => ({ label, href }));

describe('standard exits for the LAI 03 scenes (D-NAV-16)', () => {
  it.each(['firepeak-volcano', 'north-pole-village', 'dragons-sanctuary', 'fossil-ridge-camp'])(
    '%s: the 3D harbor and Leave island, nothing else',
    (regionId) => {
      expect(exitsAt(`${island}/explore/${regionId}`)).toEqual([HARBOR_3D, LEAVE]);
    },
  );

  it('Heart of Firepeak steps back to the volcano first', () => {
    expect(exitsAt(`${island}/explore/firepeak-heart`)).toEqual([
      { label: 'Back to Firepeak Volcano', href: `${island}/explore/firepeak-volcano` },
      HARBOR_3D,
      LEAVE,
    ]);
  });

  it('North Pole Village is its Realm hub, so it has no "Back to North Pole"', () => {
    expect(getDestination('north-pole-village')?.realmHub).toBe(true);
    expect(exitsAt(`${island}/explore/north-pole-village`).map((exit) => exit.label)).not.toContain(
      'Back to North Pole',
    );
  });

  it.each([
    ['dragons-sanctuary', 'dragon-chapter-1-broken-path', "Back to the Dragon's Sanctuary"],
    ['fossil-ridge-camp', 'dino-chapter-1-fossil-dig', 'Back to Fossil Ridge Camp'],
  ])('a %s story chapter steps back to its Place page', (place, chapter, label) => {
    expect(exitsAt(`${island}/locations/${place}/adventures/${chapter}`)).toEqual([
      { label, href: `${island}/locations/${place}` },
      HARBOR_PAGE,
      LEAVE,
    ]);
  });
});

describe("the LAI 03 scenes' own extra exit (sceneExit, real manifests)", () => {
  // Django-served scenes author only the legacy harbor label (firepeak_seed, firepeak_heart_layout,
  // north_pole_layout); the harbor is a standard exit, so the scene adds nothing.
  const djangoScene = (regionId: string) =>
    ({
      regionId,
      copy: { altNav: { label: 'Go back to the harbor', to: '' } },
    }) as unknown as ThreeLocationManifest;

  it.each(['firepeak-volcano', 'firepeak-heart', 'north-pole-village'])(
    '%s adds no exit of its own',
    (regionId) => {
      expect(sceneExit(CHILD, djangoScene(regionId))).toBeNull();
    },
  );

  it("The Dragon's Sanctuary adds no exit of its own", () => {
    expect(sceneExit(CHILD, DRAGONS_SANCTUARY_MANIFEST)).toBeNull();
  });

  it('Fossil Ridge Camp keeps its "prefer not to walk" Place page link (R6)', () => {
    expect(sceneExit(CHILD, FOSSIL_RIDGE_CAMP_MANIFEST)).toEqual({
      href: `${island}/locations/fossil-ridge-camp`,
      label: 'Prefer not to walk? Use the location page instead',
    });
  });
});

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function Participant({ save }: { save(): Promise<void> }) {
  useExitParticipant({ save });
  return null;
}

function renderScene(path: string, participant: React.ReactNode, saveTimeoutMs?: number) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <IslandExitProvider childId={CHILD} saveTimeoutMs={saveTimeoutMs}>
        <StandardExitControls />
        {participant}
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </IslandExitProvider>
    </MemoryRouter>,
  );
}

const where = () => screen.getByTestId('where').textContent;
const exitButton = (name: string) =>
  within(screen.getByRole('list', { name: 'Ways back' })).getByRole('button', { name });

describe('leaving an LAI 03 scene mid-activity keeps progress (D-NAV-16, LAI 06)', () => {
  it.each([
    ['firepeak-volcano', 'Back to Welcome Harbor', `${island}/explore/welcome-harbor`],
    ['firepeak-heart', 'Back to Firepeak Volcano', `${island}/explore/firepeak-volcano`],
    ['north-pole-village', 'Back to Welcome Harbor', `${island}/explore/welcome-harbor`],
    ['dragons-sanctuary', 'Leave island', `${island}/realms`],
    ['fossil-ridge-camp', 'Back to Welcome Harbor', `${island}/explore/welcome-harbor`],
  ])('%s: "%s" saves first, then goes', async (regionId, name, to) => {
    let finish: () => void = () => undefined;
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    renderScene(`${island}/explore/${regionId}`, <Participant save={save} />);
    await userEvent.click(exitButton(name));
    expect(save).toHaveBeenCalledOnce();
    expect(where()).toBe(`${island}/explore/${regionId}`);
    finish();
    await waitFor(() => expect(where()).toBe(to));
  });

  it('a failed save never traps the child in North Pole Village', async () => {
    renderScene(
      `${island}/explore/north-pole-village`,
      <Participant save={() => Promise.reject(new Error('offline'))} />,
      20,
    );
    await userEvent.click(exitButton('Back to Welcome Harbor'));
    await waitFor(() => expect(where()).toBe(`${island}/explore/welcome-harbor`));
  });
});
