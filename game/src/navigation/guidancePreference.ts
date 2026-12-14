/**
 * NAV-ENGINE-03c: the child's guidance preference, remembered on this device per child profile,
 * the same way as the camera view and sprint mode (`camera/cameraPreference.ts`).
 *
 * `default` follows the age band's profile (owner decision OD-12: Sprouts frequent, Pathfinders
 * moderate, Explorers optional); `on` always shows the way; `off` never does. Nothing is stored for
 * `default`, so a profile change later reaches every child who never chose. Only the choice is
 * stored, under a key holding the profile id: no name, no progress. Storage that is missing or
 * refuses (private mode, a full quota, blocked site data) means `default`.
 */

import type { GuidancePreference } from './objectiveGuidance';

export interface GuidancePreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY_PREFIX = 'lai:guidance:';

export function guidancePreferenceKey(childId: string): string {
  return `${KEY_PREFIX}${childId}`;
}

function defaultStorage(): GuidancePreferenceStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    // Accessing localStorage itself throws where site data is blocked.
    return null;
  }
}

export function loadGuidancePreference(
  childId: string,
  storage: GuidancePreferenceStorage | null = defaultStorage(),
): GuidancePreference {
  try {
    const value = storage?.getItem(guidancePreferenceKey(childId));
    return value === 'on' || value === 'off' ? value : 'default';
  } catch {
    return 'default';
  }
}

export function saveGuidancePreference(
  childId: string,
  preference: GuidancePreference,
  storage: GuidancePreferenceStorage | null = defaultStorage(),
): void {
  try {
    if (preference === 'default') storage?.removeItem(guidancePreferenceKey(childId));
    else storage?.setItem(guidancePreferenceKey(childId), preference);
  } catch {
    // A preference that cannot be saved is still applied for this visit.
  }
}
