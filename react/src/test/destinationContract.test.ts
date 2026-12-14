import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { portalPath } from '../features/portal/exit/adventureRoutes';
import { locationWorldPath } from '../features/island-map/three/runtime/locationWorldPath';
import { adventurePath } from '../features/region-play/useAdventureLaunch';
import { FIREPEAK_STORYBOOK_CONTRACT } from '../features/region-play/firepeak/storybookContract';

/**
 * NAV-ENGINE (Engine Completion Directive item 6): every destination the Navigation Engine's
 * own surfaces open is spelled by the central builders, `portalPath` (`adventureRoutes.ts`) and
 * `locationWorldPath`, which encode every segment. A hand-built `/island/${id}/locations/...`
 * would be a second spelling that can drift from the routes and the `safeReturnPath` allowlist.
 *
 * Scope: the 3D runtime and its extensions, the portal (destinations, exits) and region play.
 * The Phaser world views and other pages outside the engine still spell some of these paths;
 * they are listed in `docs/engineering/navigation/destination-contract-evidence.md`, not
 * enforced here (ADR-020: Phaser is bug-fix only until deleted).
 */

const SRC = resolve(__dirname, '..');
const SCOPED_DIRS = ['features/island-map/three', 'features/portal', 'features/region-play'];
/** The two builders themselves. */
const BUILDERS = new Set([
  'features/portal/exit/adventureRoutes.ts',
  'features/island-map/three/runtime/locationWorldPath.ts',
]);
const DESTINATION_SEGMENT = '(?:locations|explore|realms|worlds|travel)';
/** `/island/${...}/<destination>`, `'/island/' + id + '/<destination>'` and the like. */
const HAND_BUILT = new RegExp(
  String.raw`/island/(?:\$\{[^}]*\}|['"\x60]\s*\+[^\n]*?)/` + DESTINATION_SEGMENT + String.raw`\b`,
);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function handBuilt(): string[] {
  return SCOPED_DIRS.flatMap((dir) => sourceFiles(join(SRC, dir)))
    .map((path) => relative(SRC, path).split(sep).join('/'))
    .filter((file) => !BUILDERS.has(file))
    .flatMap((file) =>
      readFileSync(join(SRC, file), 'utf8')
        .split('\n')
        .flatMap((line, index) => (HAND_BUILT.test(line) ? [`${file}:${index + 1}`] : [])),
    );
}

describe('destinations resolve through the central contract', () => {
  it('no engine, portal or region-play file spells a destination path by hand', () => {
    expect(handBuilt()).toEqual([]);
  });

  it('the guard sees the forms it forbids', () => {
    for (const line of [
      'to={`/island/${childId}/locations/${slug}`}',
      'navigate(`/island/${id}/explore/firepeak-heart`)',
      "const href = '/island/' + childId + '/realms';",
    ]) {
      expect(HAND_BUILT.test(line), line).toBe(true);
    }
    for (const line of [
      'portalPath(childId, { kind: "place", locationSlug })',
      'to={`/island/${childId}/stories/${slug}`}',
      "path: '/island/:childId/locations/:locationSlug'",
    ]) {
      expect(HAND_BUILT.test(line), line).toBe(false);
    }
  });

  it('the paths moved onto the builders are unchanged for ordinary ids', () => {
    expect(locationWorldPath('child-1', 'firepeak-heart')).toBe(
      '/island/child-1/explore/firepeak-heart',
    );
    expect(FIREPEAK_STORYBOOK_CONTRACT.discovery.areaRoute('child-1')).toBe(
      '/island/child-1/explore/firepeak-heart',
    );
    expect(
      portalPath('child-1', { kind: 'adventure', locationSlug: 'bay', templateSlug: 'bridge' }),
    ).toBe('/island/child-1/locations/bay/adventures/bridge');
    expect(
      adventurePath('child-1', {
        placeSlug: 'firepeak-heart',
        adventureId: 'the-heart-of-firepeak',
        returnTo: { regionId: 'firepeak-heart' },
      } as Parameters<typeof adventurePath>[1]),
    ).toBe(
      '/island/child-1/locations/firepeak-heart/adventures/the-heart-of-firepeak' +
        '?returnTo=%2Fisland%2Fchild-1%2Fexplore%2Ffirepeak-heart',
    );
  });

  it('a hostile id cannot add path segments any more', () => {
    expect(portalPath('a/../b', { kind: 'adventure', locationSlug: 'x', templateSlug: 'y' })).toBe(
      '/island/a%2F..%2Fb/locations/x/adventures/y',
    );
  });
});
