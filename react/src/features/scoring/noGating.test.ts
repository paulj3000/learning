import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * ADR-099: nothing is gated by points, stars, XP, levels or currency. The only code outside this
 * feature that may import it is a display surface (notifications, the parent panel, the child
 * summary). Anything else reading scoring (a route guard, a content or hint selector) would be a
 * way to gate play by score, so it fails here until the owner approves it.
 */
const SRC = resolve(__dirname, '../..');
const ALLOWED_OUTSIDE = new Set(['routes/ChildDashboard.tsx', 'routes/LocationWorldPage.tsx']);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : files(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('scoring never gates play', () => {
  it('is imported by display surfaces only', () => {
    const importers = files(SRC)
      .filter((f) => !f.includes(`${join('features', 'scoring')}`))
      .filter((f) =>
        /from\s+['"][^'"]*features\/scoring(\/[^'"]*)?['"]/.test(readFileSync(f, 'utf8')),
      )
      .map((f) =>
        f
          .slice(SRC.length + 1)
          .split('\\')
          .join('/'),
      );
    expect(importers.filter((f) => !ALLOWED_OUTSIDE.has(f))).toEqual([]);
  });

  it('the two display surfaces use no totals, level or currency', () => {
    for (const file of ALLOWED_OUTSIDE) {
      const text = readFileSync(join(SRC, file), 'utf8');
      expect(text).not.toMatch(/\.totals\b|\.level\b|learningPoints|\.coins\b|\.xp\b/);
    }
  });
});
