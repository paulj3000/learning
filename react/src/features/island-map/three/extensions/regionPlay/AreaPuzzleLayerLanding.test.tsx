import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { read } from '../../../../../api/parse';
import * as parse from '../../../../../api/play/parse';
import type { RegionBootstrap } from '../../../../../api/play/types';
import { AREA_COPY } from '../../../../region-play/areaPuzzleUi';
import { setSoundSink, type SoundCue } from '../../../../region-play/soundCues';
import { choiceBootstrap } from '../../../../../test/choicePuzzleFixtures';
import { puzzleOutcomeJson } from '../../../../../test/firepeakFixtures';
import { WorldEngineEventBus } from '../../worldEngineEvents';
import { AreaPuzzleLayer } from './AreaPuzzleLayer';
import type { RegionPlaySceneApi } from './regionPlayScene';

/**
 * Answering by landing (TR2 ER-01, GitHub #128): the engine's `PlayerLandedOn` names the answer
 * entity (the alias in `gameplay.targets`), and the layer makes the action button's choice
 * without opening a panel. The order puzzle here is the Forge switches: blue, gold, red.
 */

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
  } as unknown as RegionPlaySceneApi & {
    puzzles: { showChoices: ReturnType<typeof vi.fn> };
  };
}

function withMarks(data: RegionBootstrap): RegionBootstrap {
  return {
    ...data,
    region: {
      ...data.region,
      scene: { ...data.region.scene, answerMarks: { 'fh-switch-blue': ['fh-mark-blue'] } },
    },
  };
}

function setup(
  options: { solved?: string[]; outcome?: Record<string, unknown>; marks?: boolean } = {},
) {
  const base = choiceBootstrap(options.solved);
  const data = options.marks ? withMarks(base) : base;
  const scene = fakeScene();
  const bus = new WorldEngineEventBus();
  const solvePuzzle = vi.fn(async (_id: string, _submission: Record<string, unknown>) =>
    read(puzzleOutcomeJson(options.outcome), parse.puzzleOutcome),
  );
  const showToast = vi.fn();
  render(
    <AreaPuzzleLayer
      bootstrap={data}
      sceneApi={scene}
      event={null}
      busy={false}
      solvePuzzle={solvePuzzle}
      onClose={vi.fn()}
      showToast={showToast}
      bus={bus}
    />,
  );
  const land = async (entityId: string) => {
    await act(async () => {
      bus.emit('PlayerLandedOn', {
        entityId,
        platformId: `${entityId}-stone`,
        commitMethod: 'LAND',
      });
    });
  };
  const bounce = async (entityId: string) => {
    await act(async () => {
      bus.emit('PlayerBouncedFrom', { entityId, platformId: `${entityId}-drum` });
    });
  };
  const bump = async (entityId: string) => {
    await act(async () => {
      bus.emit('PlayerBumpedHead', { entityId, platformId: `${entityId}-coconut` });
    });
  };
  const splash = async () => {
    await act(async () => {
      bus.emit('PlayerRecovered', { reason: 'HAZARD', checkpointId: 'cp' });
    });
  };
  return { scene, solvePuzzle, showToast, land, bounce, bump, splash };
}

describe('answering an order puzzle by landing', () => {
  it('lights each landing in the scene and opens no panel', async () => {
    const { scene, solvePuzzle, land } = setup();
    await land('fh-switch-blue');
    await land('fh-switch-gold');
    expect(screen.queryByRole('button', { name: 'Check my order' })).toBeNull();
    expect(solvePuzzle).not.toHaveBeenCalled();
    const last = scene.puzzles.showChoices.mock.calls.filter(([id]) => id === 'fh-order-1').at(-1);
    expect(last?.[1].highlighted).toEqual(['fh-switch-blue', 'fh-switch-gold']);
  });

  it('sends the order with commitMethod LAND once the last item is landed on', async () => {
    const { solvePuzzle, land } = setup();
    await land('fh-switch-blue');
    await land('fh-switch-gold');
    await land('fh-switch-red');
    expect(solvePuzzle).toHaveBeenCalledTimes(1);
    expect(solvePuzzle).toHaveBeenCalledWith(
      'fh-order-1',
      { variantId: 'v1', order: ['blue', 'gold', 'red'] },
      { hintsUsed: 0, commitMethod: 'LAND' },
    );
    // The server agreed: the reward reveal shows, as for the panel.
    expect(await screen.findByText('Forge switches')).toBeInTheDocument();
  });

  it('a splash and recovery keeps the part-built order: the child carries on', async () => {
    const { scene, solvePuzzle, land, splash } = setup();
    await land('fh-switch-blue');
    await land('fh-switch-gold');
    await splash();
    const lit = scene.puzzles.showChoices.mock.calls.filter(([id]) => id === 'fh-order-1').at(-1);
    expect(lit?.[1].highlighted).toEqual(['fh-switch-blue', 'fh-switch-gold']);
    await land('fh-switch-red');
    expect(solvePuzzle).toHaveBeenCalledWith(
      'fh-order-1',
      { variantId: 'v1', order: ['blue', 'gold', 'red'] },
      { hintsUsed: 0, commitMethod: 'LAND' },
    );
  });

  it('landing on the same item twice adds it once', async () => {
    const { solvePuzzle, land } = setup();
    await land('fh-switch-blue');
    await land('fh-switch-blue');
    await land('fh-switch-gold');
    expect(solvePuzzle).not.toHaveBeenCalled();
  });

  it('a wrong order says so kindly, clears the lit items and costs nothing', async () => {
    const { scene, solvePuzzle, showToast, land } = setup({
      outcome: { correct: false, feedback: 'TRY_AGAIN', solvedNow: false, failedAttempts: 1 },
    });
    await land('fh-switch-red');
    await land('fh-switch-gold');
    await land('fh-switch-blue');
    expect(solvePuzzle).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith(AREA_COPY.landedWrong);
    const last = scene.puzzles.showChoices.mock.calls.filter(([id]) => id === 'fh-order-1').at(-1);
    expect(last?.[1].highlighted).toEqual([]);
    // The child starts again where they stand: the next landing is the first of a new order.
    await land('fh-switch-blue');
    const now = scene.puzzles.showChoices.mock.calls.filter(([id]) => id === 'fh-order-1').at(-1);
    expect(now?.[1].highlighted).toEqual(['fh-switch-blue']);
  });

  it('on a solved puzzle, a right order is practice: a kind word, no reward reveal', async () => {
    const { showToast, land } = setup({
      solved: ['fh-order-1'],
      outcome: { solvedNow: false, alreadySolved: true, practice: true },
    });
    await land('fh-switch-blue');
    await land('fh-switch-gold');
    await land('fh-switch-red');
    expect(showToast).toHaveBeenCalledWith(AREA_COPY.practiceRight);
    expect(screen.queryByText('Forge switches')).toBeNull();
  });

  it('ignores a landing on an entity no puzzle uses (a decoy, or a stone this band skips)', async () => {
    const { solvePuzzle, scene, land } = setup();
    const before = scene.puzzles.showChoices.mock.calls.length;
    await land('fh-decoy');
    expect(solvePuzzle).not.toHaveBeenCalled();
    expect(scene.puzzles.showChoices.mock.calls.length).toBe(before);
  });
});

describe('answer marks', () => {
  it('labels and lights a mark exactly as its answer entity', async () => {
    const { scene, land } = setup({ marks: true });
    await land('fh-switch-blue');
    const last = scene.puzzles.showChoices.mock.calls.filter(([id]) => id === 'fh-order-1').at(-1);
    expect(last?.[1].labels['fh-mark-blue']).toBe(last?.[1].labels['fh-switch-blue']);
    expect(last?.[1].highlighted).toEqual(['fh-switch-blue', 'fh-mark-blue']);
  });
});

describe('answering by bouncing and by a head bump (Crocodile Creek v3, #136)', () => {
  it('a bounce on a pad sends that pick at once with commitMethod BOUNCE, no panel', async () => {
    const { solvePuzzle, bounce } = setup();
    await bounce('fh-stone-b');
    expect(screen.queryByRole('button', { name: 'Check my answer' })).toBeNull();
    expect(solvePuzzle).toHaveBeenCalledTimes(1);
    expect(solvePuzzle).toHaveBeenCalledWith(
      'fh-choose-1',
      expect.objectContaining({ choice: 'b' }),
      { hintsUsed: 0, commitMethod: 'BOUNCE' },
    );
  });

  it('bouncing again on the pad just answered wrong is play: nothing is sent again', async () => {
    const { solvePuzzle, showToast, bounce } = setup({
      outcome: { correct: false, feedback: 'TRY_AGAIN', solvedNow: false, failedAttempts: 1 },
    });
    await bounce('fh-stone-a');
    await bounce('fh-stone-a');
    await bounce('fh-stone-a');
    expect(solvePuzzle).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith(AREA_COPY.landedWrong);
    // Another pad is a new answer.
    await bounce('fh-stone-c');
    expect(solvePuzzle).toHaveBeenCalledTimes(2);
    expect(solvePuzzle.mock.calls[1]?.[1]).toMatchObject({ choice: 'c' });
  });

  it('a bounce while an answer is being checked is dropped; the next arrival sends it', async () => {
    // LAI 05's probe saw "no second solve" once. A pick made while the first answer was with the
    // server was refused by the app yet kept in the layer, so the first answer's wrong result
    // landed on it and a later bounce on the right pad looked like a repeat. Now the bounce is
    // dropped whole, and the drum's next bounce counts.
    const { solvePuzzle, bounce } = setup({
      outcome: { correct: false, feedback: 'TRY_AGAIN', solvedNow: false, failedAttempts: 1 },
    });
    let answer: (value: Awaited<ReturnType<typeof solvePuzzle>>) => void = () => undefined;
    const wrong = await solvePuzzle('fh-choose-1', {});
    solvePuzzle.mockClear();
    solvePuzzle.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await bounce('fh-stone-a'); // wrong, still being checked
    await bounce('fh-stone-b'); // dropped: one answer at a time
    expect(solvePuzzle).toHaveBeenCalledTimes(1);
    await act(async () => answer(wrong));
    await bounce('fh-stone-b'); // the drum bounces the child again
    expect(solvePuzzle).toHaveBeenCalledTimes(2);
    expect(solvePuzzle.mock.calls[1]?.[1]).toMatchObject({ choice: 'b' });
  });

  it('head bumps ring the bells in order and send it with commitMethod BUMP', async () => {
    const { solvePuzzle, bump } = setup();
    await bump('fh-switch-blue');
    await bump('fh-switch-gold');
    expect(solvePuzzle).not.toHaveBeenCalled();
    await bump('fh-switch-red');
    expect(solvePuzzle).toHaveBeenCalledWith(
      'fh-order-1',
      { variantId: 'v1', order: ['blue', 'gold', 'red'] },
      { hintsUsed: 0, commitMethod: 'BUMP' },
    );
  });

  it('a bounce or bump on an entity no puzzle uses does nothing', async () => {
    const { solvePuzzle, bounce, bump } = setup();
    await bounce('fh-decoy');
    await bump('fh-decoy');
    expect(solvePuzzle).not.toHaveBeenCalled();
  });

  it('sounds the choice tone for a stone or pad, and a bell for the switches (TR2-07)', async () => {
    const heard: SoundCue[] = [];
    const previous = setSoundSink((cue) => heard.push(cue));
    try {
      const { bounce, bump } = setup();
      await bounce('fh-stone-b');
      await bump('fh-switch-blue');
      expect(heard).toContain('targetCommit');
      expect(heard).toContain('switchFlip');
      expect(heard.indexOf('targetCommit')).toBeLessThan(heard.indexOf('switchFlip'));
    } finally {
      setSoundSink(previous);
    }
  });
});
