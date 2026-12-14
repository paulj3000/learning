import { vi } from 'vitest';
import type {
  AdventureEntry,
  AdventureEntryApi,
  EntryState,
} from '../features/adventures/lifecycle/entryApi';

/**
 * LAI-ADV-LIFECYCLE-01b test helper: a fake of Django's adventure entry API, for tests of pages
 * and scenes that open adventures through the real `AdventureEntryGate`.
 *
 * By default every adventure is NEW, so the gate starts it without a dialog and grants
 * `sessionIdFor(slug)`: the tests that existed before the gate keep their behaviour. Use it with
 *
 *   vi.mock('<path>/features/adventures/lifecycle/entryApi', async (importOriginal) => ({
 *     ...(await importOriginal<typeof import('<path>/features/adventures/lifecycle/entryApi')>()),
 *     createAdventureEntryApi: () => entryApiFake.api,
 *   }));
 */
export function entryFor(
  adventureSlug: string,
  state: EntryState = 'NEW',
  openSessionId: string | null = null,
): AdventureEntry {
  const actions: AdventureEntry['actions'] =
    state === 'NEW'
      ? ['START']
      : state === 'COMPLETED'
        ? ['PLAY_AGAIN', 'GO_BACK']
        : ['CONTINUE', 'START_OVER', 'GO_BACK'];
  return {
    version: 1,
    adventureSlug,
    title: null,
    state,
    actions,
    openSession:
      openSessionId === null
        ? null
        : {
            id: openSessionId,
            attempt: state === 'COMPLETED_WITH_ACTIVE_REPLAY' ? 2 : 1,
            status: 'ACTIVE',
            currentStepId: null,
            checkpoint: null,
            checkpointId: null,
            objectives: [],
            score: null,
          },
    completionCount: state === 'COMPLETED' || state === 'COMPLETED_WITH_ACTIVE_REPLAY' ? 1 : 0,
    attemptCount: state === 'NEW' ? 0 : 1,
    mayStartNew: true,
  };
}

export interface EntryApiFake {
  api: AdventureEntryApi;
  /** The session the gate grants for an adventure. Change it per test if needed. */
  sessionIdFor: (adventureSlug: string) => string;
}

export function createEntryApiFake(
  sessionIdFor: (adventureSlug: string) => string = (slug) => `session-${slug}`,
): EntryApiFake {
  const fake: EntryApiFake = {
    sessionIdFor,
    api: {
      get: vi.fn(async (slug: string) => entryFor(slug)),
      decide: vi.fn(async (slug: string) => {
        const sessionId = fake.sessionIdFor(slug);
        return {
          entry: entryFor(slug, 'IN_PROGRESS', sessionId),
          sessionId,
          created: true,
          replayed: false,
        };
      }),
    },
  };
  return fake;
}

/** One shared fake per test file (each file has its own module graph). */
export const entryApiFake = createEntryApiFake();
