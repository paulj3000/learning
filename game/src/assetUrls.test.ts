import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * LAI-16 (`docs/assets/ASSET-ADOPTION-REPORT.md` section 1): the engine names assets by id and
 * never by file. `react/.../assets/noHardCodedAssetUrls.test.ts` guards `react/src`; this is the
 * same rule for `game/src`, which that test does not scan. A bundled asset path or a storage or
 * CDN host in engine code would bypass the asset registry and the Django resolver.
 */
const SRC = fileURLToPath(new URL('.', import.meta.url));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** A string literal starting with a bundled asset directory, e.g. `'/models/rock.gltf'`. */
const BUNDLED_PATH = /['"`]\/(models|textures|audio)\//;
/** A literal naming a model, texture or sound file, e.g. `'npc-pip.glb'`. */
const ASSET_FILE = /['"`][^'"`\s]*\.(glb|gltf|ktx2|png|jpe?g|webp|mp3|ogg|wav)['"`]/i;
/** A storage or CDN host. */
const STORAGE_HOST = /amazonaws\.com|cloudfront\.net|amplifyapp\.com/;

describe('engine asset references', () => {
  const files = sourceFiles(SRC);

  it('scans the whole engine source tree', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it.each([
    ['a bundled asset path', BUNDLED_PATH],
    ['an asset file name', ASSET_FILE],
    ['a storage host', STORAGE_HOST],
  ])('never hard-codes %s', (_label, pattern) => {
    const leaks = files
      .filter((path) => pattern.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SRC, path));
    expect(leaks).toEqual([]);
  });

  it('would catch each kind of leak', () => {
    expect(BUNDLED_PATH.test("load('/models/rock.gltf')")).toBe(true);
    expect(ASSET_FILE.test("const url = 'npc-pip.glb';")).toBe(true);
    expect(STORAGE_HOST.test('https://x.s3.amazonaws.com/a')).toBe(true);
    expect(ASSET_FILE.test("const id = 'npc-pip';")).toBe(false);
  });
});
