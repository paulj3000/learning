/**
 * React hook: fetches the published Living World environment profile for a realm
 * and converts it to a CapabilityRequest for the Game Engine.
 *
 * Returns `null` while loading.  Returns `undefined` when no published profile
 * exists (the game engine runs with safe defaults).  Returns the profile config
 * when available.
 *
 * Authentication: requires an authenticated session (Cognito JWT is forwarded by
 * the fetch client).
 */

import { useEffect, useState } from 'react';
import type { RealmEnvironmentProfile } from '@lai/game-engine';

export type ProfileState = RealmEnvironmentProfile | null | undefined;

const PROFILE_CACHE = new Map<string, RealmEnvironmentProfile | undefined>();

async function fetchProfile(realmSlug: string): Promise<RealmEnvironmentProfile | undefined> {
  const cached = PROFILE_CACHE.get(realmSlug);
  if (cached !== undefined || PROFILE_CACHE.has(realmSlug)) return cached;

  try {
    const res = await fetch(`/api/v1/living-world/profiles/${realmSlug}/`, {
      headers: { 'Accept': 'application/json' },
      credentials: 'include',
    });
    if (res.status === 204) {
      PROFILE_CACHE.set(realmSlug, undefined);
      return undefined;
    }
    if (!res.ok) {
      PROFILE_CACHE.set(realmSlug, undefined);
      return undefined;
    }
    const data = await res.json();
    const profile: RealmEnvironmentProfile = data.client_config ?? data;
    PROFILE_CACHE.set(realmSlug, profile);
    return profile;
  } catch {
    return undefined;
  }
}

export function invalidateProfileCache(realmSlug?: string) {
  if (realmSlug) {
    PROFILE_CACHE.delete(realmSlug);
  } else {
    PROFILE_CACHE.clear();
  }
}

/**
 * State:
 *   null      = still loading
 *   undefined = no published profile (use defaults)
 *   profile   = loaded config
 */
export function useLivingWorldProfile(realmSlug: string | null): ProfileState {
  const [state, setState] = useState<ProfileState>(null);

  useEffect(() => {
    if (!realmSlug) {
      setState(undefined);
      return;
    }
    setState(null);
    let cancelled = false;

    fetchProfile(realmSlug).then((profile) => {
      if (!cancelled) setState(profile);
    });

    return () => {
      cancelled = true;
    };
  }, [realmSlug]);

  return state;
}
