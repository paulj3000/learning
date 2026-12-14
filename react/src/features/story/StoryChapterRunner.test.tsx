import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { StoryChapterRunner } from './StoryChapterRunner';
import { isAdventureSessionComplete, recordStoryReflectionEvidence } from './api';
import { requestCompanionTurn } from '../companion/api';
import type { StoryChapter } from './engine/types';

// LAI-ADV-LIFECYCLE-01b: adventures open through the entry gate; here every one is NEW.
vi.mock('../../features/adventures/lifecycle/entryApi', async (importOriginal) => {
  const { entryApiFake } = await import('../../test/adventureEntryFake');
  return {
    ...(await importOriginal<typeof import('../../features/adventures/lifecycle/entryApi')>()),
    createAdventureEntryApi: () => entryApiFake.api,
  };
});
vi.mock('./api', () => ({
  isAdventureSessionComplete: vi.fn(),
  recordStoryReflectionEvidence: vi.fn(),
}));

vi.mock('../companion/api', () => ({
  requestCompanionTurn: vi.fn(),
}));

vi.mock('../adventures/AdventureRunner', () => ({
  AdventureRunner: ({ onComplete }: { onComplete?: () => void }) => (
    <div>
      <p>Mock embedded adventure</p>
      <button type="button" onClick={onComplete}>
        Finish mock adventure
      </button>
    </div>
  ),
}));

const isAdventureSessionCompleteMock = vi.mocked(isAdventureSessionComplete);
const recordStoryReflectionEvidenceMock = vi.mocked(recordStoryReflectionEvidence);
const requestCompanionTurnMock = vi.mocked(requestCompanionTurn);

function baseProps(chapter: StoryChapter) {
  return {
    childProfileId: 'child-1',
    ageBand: 'PATHFINDER' as const,
    aiEnabled: false,
    storyId: 'dragon-of-ember-mountain',
    chapter,
    flags: {},
    backToStoryHref: '/island/child-1/stories/dragon-of-ember-mountain',
    onFlag: vi.fn().mockResolvedValue(undefined),
    onChapterComplete: vi.fn().mockResolvedValue(undefined),
  };
}

/** LAI-ADV-LIFECYCLE-01b: the adventure scene's entry gate can navigate (Go Back), so a router. */
function renderInRouter(ui: React.ReactElement) {
  return render(ui, { wrapper: MemoryRouter });
}

describe('StoryChapterRunner', () => {
  beforeEach(() => {
    isAdventureSessionCompleteMock.mockReset();
    recordStoryReflectionEvidenceMock.mockReset();
    requestCompanionTurnMock.mockReset();
  });

  it('renders a NARRATIVE scene and advances to the next scene on Continue', async () => {
    const user = userEvent.setup();
    const chapter: StoryChapter = {
      id: 'chapter-1',
      title: 'Chapter One',
      scenes: [
        { id: 'scene-1', kind: 'NARRATIVE', speaker: 'Chatty the Parrot', text: 'Hello there.' },
        { id: 'scene-2', kind: 'REFLECTION', prompt: 'How do you feel?', objectiveIds: [] },
      ],
    };
    const props = baseProps(chapter);
    renderInRouter(<StoryChapterRunner {...props} />);

    expect(await screen.findByText('Hello there.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /continue/i }));

    expect(await screen.findByText('How do you feel?')).toBeInTheDocument();
  });

  it('renders a CHOICE scene, calls onFlag with the chosen flagValue, and advances', async () => {
    const user = userEvent.setup();
    const chapter: StoryChapter = {
      id: 'chapter-1',
      title: 'Chapter One',
      scenes: [
        {
          id: 'scene-1',
          kind: 'CHOICE',
          prompt: 'Pick a direction.',
          flagKey: 'trackDirection',
          options: [
            { id: 'opt-a', label: 'Toward the cave', flagValue: 'cave' },
            { id: 'opt-b', label: 'Toward the river', flagValue: 'river' },
          ],
        },
      ],
    };
    const props = baseProps(chapter);
    renderInRouter(<StoryChapterRunner {...props} />);

    await user.click(await screen.findByRole('button', { name: 'Toward the cave' }));

    expect(props.onFlag).toHaveBeenCalledWith('trackDirection', 'cave');
    expect(props.onChapterComplete).toHaveBeenCalledTimes(1);
  });

  it('records skill evidence for a REFLECTION scene and advances on Continue', async () => {
    const user = userEvent.setup();
    const chapter: StoryChapter = {
      id: 'chapter-1',
      title: 'Chapter One',
      scenes: [
        {
          id: 'scene-1',
          kind: 'REFLECTION',
          prompt: 'How do you feel?',
          objectiveIds: ['empathy'],
        },
      ],
    };
    const props = baseProps(chapter);
    recordStoryReflectionEvidenceMock.mockResolvedValue(undefined);
    renderInRouter(<StoryChapterRunner {...props} />);

    await user.click(await screen.findByRole('button', { name: /continue/i }));

    expect(recordStoryReflectionEvidenceMock).toHaveBeenCalledWith(
      'child-1',
      'dragon-of-ember-mountain',
      'scene-1',
    );
    expect(props.onChapterComplete).toHaveBeenCalledTimes(1);
  });

  it('renders the embedded adventure and shows a "Continue the story" button once it completes', async () => {
    const user = userEvent.setup();
    const chapter: StoryChapter = {
      id: 'chapter-1',
      title: 'Chapter One',
      scenes: [{ id: 'scene-1', kind: 'ADVENTURE', templateSlug: 'dragon-chapter-1-broken-path' }],
    };
    const props = baseProps(chapter);
    isAdventureSessionCompleteMock.mockResolvedValue(false);
    renderInRouter(<StoryChapterRunner {...props} />);

    expect(await screen.findByText('Mock embedded adventure')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /continue the story/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /finish mock adventure/i }));
    expect(await screen.findByRole('button', { name: /continue the story/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /continue the story/i }));
    expect(props.onChapterComplete).toHaveBeenCalledTimes(1);
  });

  it('skips straight to a "already finished" prompt when the embedded adventure was already completed', async () => {
    const user = userEvent.setup();
    const chapter: StoryChapter = {
      id: 'chapter-1',
      title: 'Chapter One',
      scenes: [{ id: 'scene-1', kind: 'ADVENTURE', templateSlug: 'dragon-chapter-1-broken-path' }],
    };
    const props = baseProps(chapter);
    isAdventureSessionCompleteMock.mockResolvedValue(true);
    renderInRouter(<StoryChapterRunner {...props} />);

    expect(await screen.findByText(/already finished this part/i)).toBeInTheDocument();
    expect(screen.queryByText('Mock embedded adventure')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /continue the story/i }));
    expect(props.onChapterComplete).toHaveBeenCalledTimes(1);
  });

  it('calls onChapterComplete once every scene in the chapter has resolved', async () => {
    const chapter: StoryChapter = {
      id: 'chapter-1',
      title: 'Chapter One',
      scenes: [],
    };
    const props = baseProps(chapter);
    renderInRouter(<StoryChapterRunner {...props} />);

    expect(await screen.findByText(/saving your progress/i)).toBeInTheDocument();
    expect(props.onChapterComplete).toHaveBeenCalledTimes(1);
  });
});

/**
 * ADR-027 part C. The seam exists so a 3D region can hold the adventure
 * session itself; what these guard is that it stays a *rendering* seam -
 * the default is unchanged for every existing caller, and a custom renderer
 * can only report completion back through the Story Engine.
 */
describe('StoryChapterRunner adventure renderer seam', () => {
  const SLUG = 'dragon-chapter-1-broken-path';
  const adventureChapter = (): StoryChapter => ({
    id: 'chapter-1',
    title: 'Chapter One',
    scenes: [{ id: 'scene-1', kind: 'ADVENTURE', templateSlug: SLUG }],
  });

  beforeEach(() => {
    isAdventureSessionCompleteMock.mockResolvedValue(false);
  });

  it('renders the embedded AdventureRunner when no renderer is supplied', async () => {
    renderInRouter(<StoryChapterRunner {...baseProps(adventureChapter())} />);

    expect(await screen.findByText('Mock embedded adventure')).toBeInTheDocument();
  });

  it('lets a caller render the ADVENTURE scene itself', async () => {
    renderInRouter(
      <StoryChapterRunner
        {...baseProps(adventureChapter())}
        renderAdventure={() => <p>castle renderer</p>}
      />,
    );

    expect(await screen.findByText('castle renderer')).toBeInTheDocument();
    expect(screen.queryByText('Mock embedded adventure')).not.toBeInTheDocument();
  });

  it("hands the custom renderer the scene's own template and audience", async () => {
    const renderAdventure = vi.fn(() => <p>castle renderer</p>);

    renderInRouter(
      <StoryChapterRunner {...baseProps(adventureChapter())} renderAdventure={renderAdventure} />,
    );
    await screen.findByText('castle renderer');

    expect(renderAdventure).toHaveBeenCalledWith(
      expect.objectContaining({
        childProfileId: 'child-1',
        ageBand: 'PATHFINDER',
        definition: expect.objectContaining({ slug: SLUG }),
        onComplete: expect.any(Function),
      }),
    );
  });

  /**
   * The seam must never become a way for a region to decide a chapter is
   * over. The renderer reports that the adventure finished; the Story
   * Engine is what acts on it.
   */
  it("routes a custom renderer's completion through the Story Engine", async () => {
    const user = userEvent.setup();
    const props = baseProps(adventureChapter());

    renderInRouter(
      <StoryChapterRunner
        {...props}
        renderAdventure={({ onComplete }) => (
          <button type="button" onClick={onComplete}>
            finish
          </button>
        )}
      />,
    );

    await user.click(await screen.findByRole('button', { name: 'finish' }));
    await user.click(await screen.findByRole('button', { name: /continue the story/i }));

    expect(props.onChapterComplete).toHaveBeenCalledTimes(1);
  });

  /** A scene already finished elsewhere is still skipped, renderer or not. */
  it('does not call a custom renderer for an already-completed scene', async () => {
    const renderAdventure = vi.fn(() => <p>castle renderer</p>);
    isAdventureSessionCompleteMock.mockResolvedValue(true);

    renderInRouter(
      <StoryChapterRunner {...baseProps(adventureChapter())} renderAdventure={renderAdventure} />,
    );

    expect(await screen.findByText(/already finished this part/i)).toBeInTheDocument();
    expect(renderAdventure).not.toHaveBeenCalled();
  });
});
