import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * LAI 12 N1: in-world code moves the child only through `useGuardedNavigate`, so every move made
 * in code (an adventure start, a walk-in door, a launch) waits for the unsaved-work warning
 * (LAI-NAV-16g). A raw react-router `useNavigate` here would skip it.
 */
const SRC = join(__dirname, '..');
const IN_WORLD = ['features/island-map', 'features/region-play'];

function sources(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const RAW_NAVIGATE = /\buseNavigate\b/;

describe('in-world navigation goes through the unsaved-work guard (N1)', () => {
  it('no in-world source uses react-router useNavigate directly', () => {
    const offenders = IN_WORLD.flatMap((dir) => sources(join(SRC, dir)))
      .filter((path) => RAW_NAVIGATE.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SRC, path));
    expect(offenders).toEqual([]);
  });

  it('the scan sees the files it guards, and catches a raw call', () => {
    const files = IN_WORLD.flatMap((dir) => sources(join(SRC, dir))).map((p) => relative(SRC, p));
    expect(files).toContain(
      'features/island-map/three/extensions/regionPlay/RegionPlayCompanion.tsx',
    );
    expect(files).toContain('features/island-map/StorykeeperCastleWorldView.tsx');
    expect(RAW_NAVIGATE.test('const navigate = useNavigate();')).toBe(true);
    expect(RAW_NAVIGATE.test('const navigate = useGuardedNavigate();')).toBe(false);
  });
});
