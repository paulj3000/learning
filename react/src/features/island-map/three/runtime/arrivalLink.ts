import { ARRIVAL_FROM_PARAM, isArrivalRegionId } from '@lai/game-engine/navigation';

/**
 * NAV-ENGINE-04b: the `?from=<regionId>` link parameter a scene-to-scene portal carries (see
 * `arrival.ts`). Kept apart from `arrival.ts` so `portals.ts` can use it without a cycle.
 */

/** Appends `?from=<fromRegionId>` to a scene href. Unchanged without a valid, different region. */
export function withArrivalFrom(href: string, fromRegionId: string | undefined): string {
  if (!isArrivalRegionId(fromRegionId)) return href;
  const separator = href.includes('?') ? '&' : '?';
  return `${href}${separator}${ARRIVAL_FROM_PARAM}=${encodeURIComponent(fromRegionId)}`;
}

/** The region a link says the child came from, when it is well formed and not this region. */
export function readArrivalFrom(
  search: URLSearchParams,
  regionId: string,
  knownRegionIds?: ReadonlySet<string>,
): string | undefined {
  const from = search.get(ARRIVAL_FROM_PARAM);
  if (!isArrivalRegionId(from) || from === regionId) return undefined;
  if (knownRegionIds && !knownRegionIds.has(from)) return undefined;
  return from;
}
