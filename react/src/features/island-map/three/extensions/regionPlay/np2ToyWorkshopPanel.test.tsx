import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { read } from '../../../../../api/parse';
import * as parse from '../../../../../api/play/parse';
import type { RegionBootstrap } from '../../../../../api/play/types';
import { AREA_COPY } from '../../../../region-play/areaPuzzleUi';
import { firstVariantIndex } from '../../../../region-play/areaPuzzles';
import type { RegionPlayInteractionEvent } from '../../../../region-play/regionPlayInteractions';
import {
  FIREPEAK_SESSION,
  firepeakBootstrapJson,
  puzzleOutcomeJson,
} from '../../../../../test/firepeakFixtures';
import { AreaPuzzleLayer } from './AreaPuzzleLayer';
import type { RegionPlaySceneApi } from './regionPlayScene';

/**
 * The workshop's counter puzzle through the shared puzzle layer (NP2-02, LAI 01's Creek lessons).
 * The layer is not edited here. The parameters are the ones the Django seed writes
 * (`lai/apps/regions/np2_toy_workshop_scene.json`), for a Pathfinder.
 *
 * LAI 01's Creek lessons, on `main` as of 2026-12-01:
 *
 * - the unprompted "Practice" panel after a refresh (fixed by #203, keying on
 *   `claimedInteraction`) does not reproduce on `main` for this puzzle, so that test is live and
 *   guards the behaviour;
 * - a wrong answer's feedback surviving the panel closing and reopening from the same pad needs
 *   #196, which is unmerged, so that one is a `todo` that names it.
 */

const PUZZLE = 'np2-ws-counter';

interface Snapshot {
  puzzles: {
    puzzleId: string;
    kind: string;
    title: string;
    entityIds: string[];
    ageBands: Record<string, Record<string, unknown>>;
  }[];
}

function counter() {
  const path = resolve(process.cwd(), '../lai/apps/regions/np2_toy_workshop_scene.json');
  const data = JSON.parse(readFileSync(path, 'utf8')) as Snapshot;
  return data.puzzles.find((p) => p.puzzleId === PUZZLE)!;
}

function bootstrap(solved: boolean): RegionBootstrap {
  const puzzle = counter();
  const parameters = { intro: puzzle.title, ...puzzle.ageBands.PATHFINDER };
  const json = firepeakBootstrapJson({ session: true });
  return read(
    {
      ...json,
      puzzles: [
        {
          puzzleId: PUZZLE,
          kind: puzzle.kind,
          title: puzzle.title,
          entityIds: puzzle.entityIds,
          solved,
          locked: false,
          failedAttempts: 0,
          parameters,
        },
      ],
    },
    parse.regionBootstrap,
  );
}

function fakeScene() {
  return {
    effects: {
      setChangeKeys: vi.fn(),
      useReturn: vi.fn(() => false),
      previewSteamCleared: vi.fn(),
      safeCheckpoint: () => null,
      subscribe: () => () => undefined,
    },
    puzzles: {
      showArrangement: vi.fn(),
      showValveTurns: vi.fn(),
      discover: vi.fn(async () => undefined),
      setVisible: vi.fn(),
      showChoices: vi.fn(),
      clearChoices: vi.fn(),
    },
  } as unknown as RegionPlaySceneApi;
}

function eventFor(data: RegionBootstrap, entityId: string): RegionPlayInteractionEvent {
  const puzzle = data.puzzles.find((p) => p.puzzleId === PUZZLE)!;
  return { kind: 'puzzle', entityId, label: entityId, puzzle };
}

/** The pad the first visit's question is answered on, and one that is wrong. */
function pads() {
  const puzzle = counter();
  const variants = (puzzle.ageBands.PATHFINDER.variants as { id: string; answer: string }[]) ?? [];
  const variant = variants[firstVariantIndex(FIREPEAK_SESSION, PUZZLE, variants.length)];
  const entities = puzzle.ageBands.PATHFINDER.optionEntities as Record<string, string>;
  const wrongId = Object.keys(entities).find((id) => id !== variant.answer)!;
  return { right: entities[variant.answer], wrong: entities[wrongId], variant };
}

function setup(outcome: Record<string, unknown>) {
  const first = bootstrap(false);
  const scene = fakeScene();
  const solvePuzzle = vi.fn(async (_id: string, _submission: Record<string, unknown>) =>
    read(puzzleOutcomeJson(outcome), parse.puzzleOutcome),
  );
  const props = {
    sceneApi: scene,
    busy: false,
    solvePuzzle,
    showToast: vi.fn(),
    onClose: vi.fn(),
  };
  const view = render(<AreaPuzzleLayer {...props} bootstrap={first} event={null} />);
  const show = (data: RegionBootstrap, entityId: string | null) =>
    act(() =>
      view.rerender(
        <AreaPuzzleLayer
          {...props}
          bootstrap={data}
          event={entityId ? eventFor(data, entityId) : null}
        />,
      ),
    );
  return { first, solvePuzzle, show };
}

describe('the counter puzzle through the shared puzzle layer', () => {
  it('shows the question for a pad and sends one graded answer of the right shape', async () => {
    const { first, solvePuzzle, show } = setup({});
    const { right, variant } = pads();
    show(first, right);
    await userEvent.click(await screen.findByRole('button', { name: 'Check my answer' }));
    expect(solvePuzzle).toHaveBeenCalledTimes(1);
    expect(solvePuzzle).toHaveBeenCalledWith(
      PUZZLE,
      { variantId: variant.id, choice: variant.answer },
      { hintsUsed: 0 },
    );
  });

  it('a right answer, then a refresh of the region, makes exactly one solve and opens no Practice panel', async () => {
    const { first, solvePuzzle, show } = setup({});
    const { right } = pads();
    show(first, right);
    await userEvent.click(await screen.findByRole('button', { name: 'Check my answer' }));
    // The host reloads the region: the puzzle now reads as solved, and no pad is touched.
    show(bootstrap(true), null);
    expect(solvePuzzle).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(AREA_COPY.practiceBadge)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Check my answer' })).toBeNull();
  });

  it('a wrong answer says so kindly and sends nothing else', async () => {
    const { first, solvePuzzle, show } = setup({
      correct: false,
      feedback: 'TRY_AGAIN',
      solvedNow: false,
      failedAttempts: 1,
    });
    const { wrong } = pads();
    show(first, wrong);
    await userEvent.click(await screen.findByRole('button', { name: 'Check my answer' }));
    expect(solvePuzzle).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(AREA_COPY.notQuiteAgain)).toBeInTheDocument();
  });

  // Run on `main` (2026-12-01) this fails: reopening the panel from the same pad selects its
  // option again, which clears the feedback (`selectOption` resets the result). The fix is #196, on
  // an unmerged branch; the shared component is not changed here. Body, for when it lands: answer
  // wrong from a pad, close the panel, reopen it from the same pad, and expect
  // `AREA_COPY.notQuiteAgain` to still be shown.
  it.todo(
    'keeps a wrong answer\u2019s feedback when the panel closes and reopens from the same pad (needs #196)',
  );
});
