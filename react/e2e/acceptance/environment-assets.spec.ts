import type { Page } from '@playwright/test';
import { expect, parentWithChild, signInAs, test } from './support/fixtures';
import { enterCove } from './support/cove';

/**
 * LAI-ENV-04 (Trello #276, ADR-074) in a real browser against a local Django: Asset Library
 * materials and surface textures reach real WebGL meshes through the one resolver, with the
 * contract's colour spaces and tiling, and every fallback draws the authored colour.
 *
 * The images and the material are real library assets, seeded through the normal upload,
 * profile, licence and publish path by LAI 07's `seed_environment_fixture` (PR #231):
 *
 * - `e2e-env-checker`: a SURFACE texture, 1 m per repeat.
 * - `e2e-env-checker-material`: baseColor the checker, normal a flat OpenGL normal map,
 *   2 m per repeat, roughness 0.8.
 * - `e2e-env-missing-material`: resolves, but its baseColor map was never published.
 * - `e2e-env-unpublished`: a texture uploaded and profiled, never published.
 *
 * The scene that names them is test-only: the spec adds four flat planes to the cove's served
 * scene on the way to the browser (no shipped seed carries them). Everything after that is the
 * production path: region layout parse, validation, resolver, loader, builder, renderer.
 */

const AUTHORED = 0x3a7d44;
const FAR = 400; // well away from the cove's play area: decorative planes, nothing to walk on

const PLANES = {
  material: 'e2e-env-material-plane',
  surface: 'e2e-env-surface-plane',
  missing: 'e2e-env-missing-plane',
  unpublished: 'e2e-env-unpublished-plane',
} as const;

const ASSET_OF: Record<keyof typeof PLANES, string> = {
  material: 'e2e-env-checker-material',
  surface: 'e2e-env-checker',
  missing: 'e2e-env-missing-material',
  unpublished: 'e2e-env-unpublished',
};

function plane(key: keyof typeof PLANES, index: number) {
  const minX = FAR + index * 10;
  return {
    kind: 'FLAT_PLANE',
    id: PLANES[key],
    color: AUTHORED,
    area: { id: `${PLANES[key]}:area`, minX, maxX: minX + 8, minZ: FAR, maxZ: FAR + 8 },
    y: 0,
    materialAssetId: ASSET_OF[key],
  };
}

/** Adds the four test planes to the cove's served scene, on the way to the browser only. */
async function withTexturedPlanes(page: Page) {
  await page.route(/\/api\/v1\/children\/[^/]+\/regions\/treasure-rush-cove\/$/, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    const body = (await response.json()) as {
      region: { scene: { layout: { scenery?: unknown[] } } };
    };
    const layout = body.region.scene.layout;
    layout.scenery = [
      ...(layout.scenery ?? []),
      ...(Object.keys(PLANES) as (keyof typeof PLANES)[]).map(plane),
    ];
    await route.fulfill({ response, json: body });
  });
}

/**
 * Pins the render tier the view picks (`chooseRenderQuality`): a 4-core host (and GitHub's
 * runners) would otherwise get LOW, which samples base colour only by design.
 */
async function pinTier(page: Page, tier: 'MEDIUM' | 'LOW') {
  const cores = tier === 'LOW' ? 2 : 8;
  await page.addInitScript((value) => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => value });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => value });
  }, cores);
}

const material = (page: Page, name: string) =>
  page.evaluate((objectName) => window.__laiE2E!.material(objectName), name);

test.describe('Asset Library materials on runtime geometry (LAI-ENV-04)', () => {
  // The cove route may still be answering when a test ends; never let that fail the next one.
  test.afterEach(async ({ page }) => {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('a material, a surface texture and both fallbacks, end to end (MEDIUM) @tablet', async ({
    page,
    request,
    problems,
  }) => {
    const { parent, childId } = await parentWithChild(request, 'env-assets', {
      nickname: 'Robin',
      ageBand: 'PATHFINDER',
    });
    await pinTier(page, 'MEDIUM');
    await withTexturedPlanes(page);
    await signInAs(page, parent);
    await enterCove(page, childId);

    // The material: both maps, colour as sRGB and the normal map as data (E-8), roughness from
    // the factor, and 2 m per repeat on a metre-UV plane (0.5 repeats per metre, E-1).
    await expect
      .poll(async () => (await material(page, PLANES.material))?.name, { timeout: 20_000 })
      .toBe('env-material:e2e-env-checker-material');
    const built = (await material(page, PLANES.material))!;
    expect(built.roughness).toBeCloseTo(0.8);
    expect(built.map?.colorSpace).toBe('srgb');
    expect(built.map?.repeat[0]).toBeCloseTo(0.5);
    expect(built.normalMap?.colorSpace).toBe('');

    // A plain SURFACE texture: base colour only, at its own 1 m per repeat.
    await expect
      .poll(async () => (await material(page, PLANES.surface))?.name)
      .toBe('env-surface:e2e-env-checker');
    const surface = (await material(page, PLANES.surface))!;
    expect(surface.map?.colorSpace).toBe('srgb');
    expect(surface.map?.repeat[0]).toBeCloseTo(1);

    // A material whose map is unpublished: built, that slot drawn from its factor.
    await expect
      .poll(async () => (await material(page, PLANES.missing))?.name)
      .toBe('env-material:e2e-env-missing-material');
    expect((await material(page, PLANES.missing))!.map).toBeNull();

    // An unpublished texture: the authored primitive colour stays, and nothing errors.
    const unpublished = (await material(page, PLANES.unpublished))!;
    expect(unpublished.name).not.toMatch(/^env-/);
    expect(unpublished.color).toBe(AUTHORED);
    expect(unpublished.map).toBeNull();

    expect(problems.list()).toEqual([]);
  });

  test('LOW draws the base colour and skips the normal map, by design @tablet', async ({
    page,
    request,
    problems,
  }) => {
    const { parent, childId } = await parentWithChild(request, 'env-assets-low', {
      nickname: 'Sam',
      ageBand: 'PATHFINDER',
    });
    await pinTier(page, 'LOW');
    await withTexturedPlanes(page);
    await signInAs(page, parent);
    await enterCove(page, childId);
    await expect
      .poll(async () => (await material(page, PLANES.material))?.name, { timeout: 20_000 })
      .toBe('env-material:e2e-env-checker-material');
    const low = (await material(page, PLANES.material))!;
    expect(low.map?.colorSpace).toBe('srgb');
    expect(low.normalMap).toBeNull();
    expect(low.roughness).toBeCloseTo(0.8);
    expect(problems.list()).toEqual([]);
  });
});
