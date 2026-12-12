import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getChildProfile, useStoryProgress } = vi.hoisted(() => ({
  getChildProfile: vi.fn(),
  useStoryProgress: vi.fn(),
}));

vi.mock('../features/child-profile/api', () => ({ getChildProfile }));
vi.mock('../features/story/useStoryProgress', () => ({ useStoryProgress }));

import { DRAGON_OF_EMBER_MOUNTAIN } from '../features/story/content';
import { StoryPage } from './StoryPage';

function renderStory(storySlug: string) {
  return render(
    <MemoryRouter initialEntries={[`/island/child-1/stories/${storySlug}`]}>
      <Routes>
        <Route path="/island/:childId/stories/:storySlug" element={<StoryPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function expectStandardExits() {
  const row = await screen.findByRole('list', { name: 'Ways back' });
  expect(within(row).getByRole('button', { name: 'Back to Welcome Harbor' })).toBeInTheDocument();
  expect(within(row).getByRole('button', { name: 'Leave island' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Back to the map/ })).not.toBeInTheDocument();
}

const band = DRAGON_OF_EMBER_MOUNTAIN.supportedAgeBands[0];

beforeEach(() => {
  vi.clearAllMocks();
  getChildProfile.mockResolvedValue({ id: 'child-1', ageBand: band, aiEnabled: false });
});

/**
 * LAI-15 (D-NAV-16): a story page's ways out are the island's standard exits. Its own
 * "Back to the map" links went to the same page as "Back to Welcome Harbor" under a name for a
 * page that no longer exists, so they were removed; the finished card names the harbor.
 */
describe('StoryPage ways out', () => {
  it('an unknown story offers only the standard exits', async () => {
    renderStory('no-such-story');
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not find that story.');
    await expectStandardExits();
  });

  it('a failed profile load offers only the standard exits', async () => {
    getChildProfile.mockRejectedValue(new Error('offline'));
    renderStory(DRAGON_OF_EMBER_MOUNTAIN.slug);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong loading this story.',
    );
    await expectStandardExits();
  });

  it('the finished card leads to the Welcome Harbor page by its name', async () => {
    useStoryProgress.mockReturnValue({
      loadState: 'ready',
      progress: {
        id: 'p1',
        childProfileId: 'child-1',
        storyId: DRAGON_OF_EMBER_MOUNTAIN.slug,
        currentChapterId: DRAGON_OF_EMBER_MOUNTAIN.chapters.at(-1)!.id,
        completedChapterIds: DRAGON_OF_EMBER_MOUNTAIN.chapters.map((chapter) => chapter.id),
        storyFlags: {},
        startedAt: '2026-01-01T00:00:00.000Z',
        lastPlayedAt: '2026-01-01T00:00:00.000Z',
        completedAt: '2026-01-01T00:00:00.000Z',
      },
      chapter: null,
      flags: {},
      setFlag: vi.fn(),
      completeChapter: vi.fn(),
    });
    renderStory(DRAGON_OF_EMBER_MOUNTAIN.slug);
    expect(await screen.findByRole('heading', { name: 'Story complete!' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Welcome Harbor' })).toHaveAttribute(
      'href',
      '/island/child-1',
    );
    expect(screen.queryByRole('link', { name: /Back to the map/ })).not.toBeInTheDocument();
  });
});
