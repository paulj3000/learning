import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { read } from '../../../../../api/parse';
import * as parse from '../../../../../api/play/parse';
import type { RegionBootstrap } from '../../../../../api/play/types';
import { firepeakBootstrapJson, puzzleOutcomeJson } from '../../../../../test/firepeakFixtures';
import { AREA_COPY } from '../../../../region-play/areaPuzzleUi';
import { AreaPuzzleLayer } from './AreaPuzzleLayer';
import type { RegionPlaySceneApi } from './regionPlayScene';

/**
 * Treasure Cove's own choose-answer stages, from the seed's snapshot (`treasure_cove_stages.json`):
 * the map-reading waymarkers (PATHS) and the supply dock (CARDS). A wrong answer's "Not quite"
 * survives closing the panel and touching the same option again; another option is a new answer.
 */

interface StageRow {
  puzzleId: string;
  kind: string;
  entityIds: string[];
  body: { ageBands: Record<string, Record<string, unknown>>; title: string };
}

const stages = JSON.parse(
  readFileSync(resolve(process.cwd(), '../lai/apps/regions/treasure_cove_stages.json'), 'utf8'),
) as { puzzles: StageRow[] };

const COVE_CHOICE = ['cove-treasure-map', 'cove-supply-dock'];

function coveBootstrap(puzzleId: string, band: string): RegionBootstrap {
  const row = stages.puzzles.find((p) => p.puzzleId === puzzleId)!;
  const json = firepeakBootstrapJson({ session: true });
  const puzzle = {
    puzzleId,
    kind: row.kind,
    title: row.body.title,
    entityIds: row.entityIds,
    solved: false,
    locked: false,
    failedAttempts: 0,
    parameters: { intro: row.body.title, ...row.body.ageBands[band] },
  };
  return read({ ...json, puzzles: [puzzle] }, parse.regionBootstrap);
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

describe('Treasure Cove choose-answer stages keep their "Not quite"', () => {
  it.each(COVE_CHOICE.flatMap((id) => ['SPROUT', 'PATHFINDER', 'EXPLORER'].map((b) => [id, b])))(
    '%s (%s): same option after closing keeps it; another option is a new answer',
    async (puzzleId, band) => {
      expect(stages.puzzles.find((p) => p.puzzleId === puzzleId)?.kind).toBe('CHOOSE_ANSWER');
      const data = coveBootstrap(puzzleId, band);
      const puzzle = data.puzzles[0];
      const options = puzzle.entityIds;
      expect(options.length).toBeGreaterThan(1);
      const solvePuzzle = vi.fn(async () =>
        read(
          puzzleOutcomeJson({ correct: false, feedback: 'TRY_AGAIN', solvedNow: false }),
          parse.puzzleOutcome,
        ),
      );
      const props = {
        bootstrap: data,
        sceneApi: fakeScene(),
        busy: false,
        solvePuzzle,
        showToast: vi.fn(),
        onClose: vi.fn(),
      };
      const view = render(<AreaPuzzleLayer {...props} event={null} />);
      const touch = (entityId: string) =>
        act(() =>
          view.rerender(
            <AreaPuzzleLayer
              {...props}
              event={{ kind: 'puzzle', entityId, label: entityId, puzzle }}
            />,
          ),
        );

      touch(options[0]); // opens the quiz neutral (CC21, #568)
      touch(options[0]); // a second touch while it is open is the deliberate pick
      await userEvent.click(screen.getByRole('button', { name: AREA_COPY.checkAnswer }));
      expect(await screen.findByText(AREA_COPY.notQuiteAgain)).toBeInTheDocument();
      await userEvent.keyboard('{Escape}');
      expect(screen.queryByText(AREA_COPY.notQuiteAgain)).not.toBeInTheDocument();

      touch(options[0]);
      expect(screen.getByText(AREA_COPY.notQuiteAgain)).toBeInTheDocument();
      expect(solvePuzzle).toHaveBeenCalledTimes(1);

      touch(options[1]);
      expect(screen.queryByText(AREA_COPY.notQuiteAgain)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: AREA_COPY.checkAnswer })).toBeEnabled();
    },
  );
});
