import { getAccessToken } from '../auth';
import { createApiClient, type ApiClient } from '../client';
import { DJANGO_API_CONFIG, type DjangoApiConfig } from '../config';
import type { PlatformingSetting } from './types';

/**
 * A child's saved gameplay settings (TR2-06, ADR-077, GitHub #187):
 * `GET|PATCH children/<id>/gameplay-settings/`. Parent-only on the server: no token is 401,
 * another family's child is the same 404 as an unknown one, and a child session or the game
 * runtime is 401. The game never calls this; it reads the setting from the region bootstrap.
 * The setting changes how hard the jumps are, never grading, evidence, scoring or rewards.
 */

export const PLATFORMING_ORDER: readonly PlatformingSetting[] = [
  'RELAXED',
  'STANDARD',
  'CHALLENGE',
];

export interface GameplaySettings {
  platforming: PlatformingSetting;
  /** The easiest setting the child may pick for one visit; never harder than `platforming`. */
  easiestAllowed: PlatformingSetting;
  /** Whether the parent has saved settings for this child (otherwise these are the defaults). */
  saved: boolean;
}

export function gameplaySettingsPath(childId: string): string {
  return `children/${encodeURIComponent(childId)}/gameplay-settings/`;
}

function isSetting(value: unknown): value is PlatformingSetting {
  return typeof value === 'string' && (PLATFORMING_ORDER as readonly string[]).includes(value);
}

/** The server's answer, or `null` when any field is missing, unknown or out of order. */
export function parseGameplaySettings(raw: unknown): GameplaySettings | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { platforming, easiestAllowed, saved } = raw as Record<string, unknown>;
  if (!isSetting(platforming) || !isSetting(easiestAllowed) || typeof saved !== 'boolean') {
    return null;
  }
  if (!isWithin(easiestAllowed, platforming)) return null;
  return { platforming, easiestAllowed, saved };
}

/** True when `easiest` is no harder than `setting`. */
export function isWithin(easiest: PlatformingSetting, setting: PlatformingSetting): boolean {
  return PLATFORMING_ORDER.indexOf(easiest) <= PLATFORMING_ORDER.indexOf(setting);
}

export interface GameplaySettingsApi {
  get(signal?: AbortSignal): Promise<GameplaySettings>;
  save(
    change: Pick<GameplaySettings, 'platforming' | 'easiestAllowed'>,
    signal?: AbortSignal,
  ): Promise<GameplaySettings>;
}

export function createGameplaySettingsApi(client: ApiClient, childId: string): GameplaySettingsApi {
  const path = gameplaySettingsPath(childId);
  const read = (data: unknown): GameplaySettings => {
    const parsed = parseGameplaySettings(data);
    if (!parsed) throw new Error('the gameplay settings answer was not valid');
    return parsed;
  };
  return {
    async get(signal) {
      const response = await client.request('GET', path, signal ? { signal } : {});
      return read(response.data);
    },
    async save(change, signal) {
      const response = await client.request('PATCH', path, {
        body: { platforming: change.platforming, easiestAllowed: change.easiestAllowed },
        ...(signal ? { signal } : {}),
      });
      return read(response.data);
    },
  };
}

/** The API for a child, or `null` when this build has no Django API. */
export function gameplaySettingsApiFor(
  childId: string,
  config: DjangoApiConfig = DJANGO_API_CONFIG,
): GameplaySettingsApi | null {
  if (!childId) return null;
  return createGameplaySettingsApi(
    createApiClient({ baseUrl: config.baseUrl, getAccessToken }),
    childId,
  );
}
