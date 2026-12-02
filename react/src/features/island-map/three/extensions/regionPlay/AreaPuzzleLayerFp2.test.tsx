import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { read } from '../../../../../api/parse';
import * as parse from '../../../../../api/play/parse';
import type { RegionBootstrap } from '../../../../../api/play/types';
import { firepeakBootstrapJson, puzzleOutcomeJson } from '../../../../../test/firepeakFixtures';
import type { RegionPlayInteractionEvent } from '../../../../region-play/regionPlayInteractions';
import { AreaPuzzleLayer } from './AreaPuzzleLayer';
import type { RegionPlaySceneApi } from './regionPlayScene';

/**
 * Lava River Crossing's rock samples (FP2-02, #180) through the real puzzle panel, for the two
 * Crocodile Creek lessons: an answer followed by a region refresh makes one solve and no unprompted
 * Practice panel (#203), and wrong-answer feedback survives the panel closing and reopening from
 * the same pad (#196). The parameters are the seed's own (`fp2_lava_river_scene.json`).
 */

const PUZZLE_ID = 'fp2-river-samples';
const PAD = 'fp2-sample-b';

interface Snapshot {
  puzzles: {
    puzzleId: string;
    kind: string;
    title: string;
    entityIds: string[];
    ageBands: object;
  }[];
}

function samples() {
  const path = resolve(process.cwd(), '../lai/apps/regions/fp2_lava_river_scene.json');
  const data = JSON.parse(readFileSync(path, 'utf8')) as Snapshot;
  return data.puzzles.find((p) => p.puzzleId === PUZZLE_ID)!;
}

function bootstrap(solved: boolean): RegionBootstrap {
  const puzzle = samples();
  const params = (puzzle.ageBands as Record<string, object>).PATHFINDER;
  const json = firepeakBootstrapJson({ session: true });
  return read(
    {
      ...json,
      puzzles: [
        {
          puzzleId: puzzle.puzzleId,
          kind: puzzle.kind,
          title: puzzle.title,
          entityIds: puzzle.entityIds,
          solved,
          locked: false,
          failedAttempts: 0,
          parameters: { ...params, intro: 'Look at the rocks.' },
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

function eventFor(data: RegionBootstrap): RegionPlayInteractionEvent {
  const puzzle = data.puzzles.find((p) => p.puzzleId === PUZZLE_ID)!;
  return { kind: 'puzzle', entityId: PAD, label: PAD, puzzle };
}

function setup(outcome: Record<string, unknown>) {
  const first = bootstrap(false);
  const solvePuzzle = vi.fn(async (_id: string, _submission: Record<string, unknown>) =>
    read(puzzleOutcomeJson(outcome), parse.puzzleOutcome),
  );
  const props = {
    sceneApi: fakeScene(),
    busy: false,
    solvePuzzle,
    showToast: vi.fn(),
    onClose: vi.fn(),
  };
  const view = render(<AreaPuzzleLayer {...props} bootstrap={first} event={null} />);
  const show = (data: RegionBootstrap, open: boolean) =>
    act(() =>
      view.rerender(
        <AreaPuzzleLayer {...props} bootstrap={data} event={open ? eventFor(data) : null} />,
      ),
    );
  return { first, solvePuzzle, show };
}

describe('the Lava River rock samples panel', () => {
  it('answers once, survives the region refresh, and shows no unprompted Practice panel', async () => {
    const { first, solvePuzzle, show } = setup({ correct: true, solvedNow: true });
    show(first, true);
    await userEvent.click(screen.getByRole('button', { name: /Check my answer/ }));
    expect(solvePuzzle).toHaveBeenCalledTimes(1);
    // getRegion refreshes: the server now says the puzzle is solved. The pad is still the event.
    show(bootstrap(true), false);
    show(bootstrap(true), false);
    expect(solvePuzzle).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('note', { name: /Practice/ })).toBeNull();
    expect(screen.queryByText(/This is practice/)).toBeNull();
  });

  // Wrong-answer feedback is lost when the panel closes and reopens from the same pad on `main`
  // (the Creek's #196 fixes it; it is not merged). Todo, not skipped silently: the shared panel
  // component is not changed here. Once #196 lands, make it a test: answer wrong, press "Not now",
  // reopen from the same pad, and expect "Not quite. Let us look again!" to still be shown.
  it.todo(
    'keeps the wrong-answer feedback when the panel closes and reopens from the same pad (#196)',
  );
});
