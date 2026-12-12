/**
 * NAV-ENGINE-02c: Django's destination access answer, `GET children/<id>/destinations/`
 * (NAV-ENGINE-02a, `docs/PLAY_API.md`). Read at runtime and checked: a different contract
 * version, or a malformed answer, is an error, which callers treat as unknown (fail closed).
 * A hidden destination is simply absent from the lists.
 */
import { SERVER_ACCESS_VERSION, type ServerAccess } from '@lai/game-engine/navigation';
import { childPath, djangoClient } from '../../../api/djangoClient';
import { ApiError } from '../../../api/errors';
import { read, type Reader } from '../../../api/parse';

function optionalString(r: Reader): string | undefined {
  return r.value === undefined || r.value === null ? undefined : r.string();
}

function decision(r: Reader) {
  const reason = optionalString(r.field('reason'));
  const hint = optionalString(r.field('hint'));
  const missing =
    r.field('missing').value === undefined
      ? undefined
      : r.field('missing').array((m) => m.string());
  return {
    open: r.field('open').boolean(),
    ...(reason !== undefined ? { reason } : {}),
    ...(hint !== undefined ? { hint } : {}),
    ...(missing !== undefined ? { missing } : {}),
  };
}

export function destinationAccess(r: Reader): ServerAccess {
  const version = r.field('version').integer();
  if (version !== SERVER_ACCESS_VERSION) {
    throw new ApiError('invalid_response', { code: `destinations version ${version}` });
  }
  return {
    version,
    places: r.field('places').array((p) => ({ slug: p.field('slug').string(), ...decision(p) })),
    areas: r
      .field('areas')
      .array((a) => ({ regionId: a.field('regionId').string(), ...decision(a) })),
  };
}

export async function getDestinationAccess(childId: string): Promise<ServerAccess> {
  const response = await djangoClient().request('GET', childPath(childId, 'destinations/'));
  return read(response.data, destinationAccess);
}
