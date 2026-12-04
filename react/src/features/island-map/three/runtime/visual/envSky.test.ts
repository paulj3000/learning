import { CubeTexture, EquirectangularReflectionMapping, SRGBColorSpace, Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { ImageRender } from '../../assets/envAssets';
import { createSkyBackground, cubeFaceRects } from './envSky';

const sky = (layout: 'EQUIRECTANGULAR' | 'CUBE_STRIP' | 'CUBE_GRID'): ImageRender => ({
  role: 'SKY',
  colourSpace: 'srgb',
  alphaMode: 'OPAQUE',
  alphaCutoff: 0.5,
  sky: { layout },
});

function imageTexture(width: number, height: number) {
  const texture = new Texture();
  texture.image = { width, height };
  return texture;
}

function fakeCanvas() {
  const drawImage = vi.fn();
  const make = vi.fn((size: number) => {
    const canvas = { width: size, height: size, getContext: () => ({ drawImage }) };
    return canvas as unknown as HTMLCanvasElement;
  });
  return { make, drawImage };
}

describe('cube face rectangles (E-3, A3)', () => {
  it('cuts a 6:1 strip left to right', () => {
    expect(cubeFaceRects('CUBE_STRIP', 600, 100)?.map((r) => [r.x, r.y, r.size])).toEqual([
      [0, 0, 100],
      [100, 0, 100],
      [200, 0, 100],
      [300, 0, 100],
      [400, 0, 100],
      [500, 0, 100],
    ]);
  });

  it('cuts a 3:2 grid: row 1 +X -X +Y, row 2 -Y +Z -Z', () => {
    expect(cubeFaceRects('CUBE_GRID', 300, 200)?.map((r) => [r.x, r.y])).toEqual([
      [0, 0],
      [100, 0],
      [200, 0],
      [0, 100],
      [100, 100],
      [200, 100],
    ]);
  });

  it('refuses a wrong aspect', () => {
    expect(cubeFaceRects('CUBE_STRIP', 600, 200)).toBeNull();
    expect(cubeFaceRects('CUBE_GRID', 300, 300)).toBeNull();
  });
});

describe('createSkyBackground (LAI-ENV-06)', () => {
  it('maps an equirectangular image (and a profile-less one) as the background, on a clone', () => {
    const texture = imageTexture(2048, 1024);
    for (const render of [sky('EQUIRECTANGULAR'), undefined]) {
      const built = createSkyBackground(texture, render)!;
      expect(built.background).not.toBe(texture);
      expect(built.background.mapping).toBe(EquirectangularReflectionMapping);
      expect(built.background.colorSpace).toBe(SRGBColorSpace);
      const disposed = vi.fn();
      built.background.addEventListener('dispose', disposed);
      built.dispose();
      expect(disposed).toHaveBeenCalledTimes(1);
    }
  });

  it('cuts a cube strip into a CubeTexture of six faces', () => {
    const { make, drawImage } = fakeCanvas();
    const built = createSkyBackground(imageTexture(600, 100), sky('CUBE_STRIP'), make)!;
    expect(built.background).toBeInstanceOf(CubeTexture);
    expect((built.background as CubeTexture).images).toHaveLength(6);
    expect(drawImage).toHaveBeenCalledTimes(6);
    expect(drawImage.mock.calls[5]!.slice(1, 5)).toEqual([500, 0, 100, 100]);
  });

  it('answers null (keep the colour) with no canvas or a wrong aspect', () => {
    expect(createSkyBackground(imageTexture(600, 100), sky('CUBE_STRIP'), () => null)).toBeNull();
    const { make } = fakeCanvas();
    expect(createSkyBackground(imageTexture(500, 100), sky('CUBE_STRIP'), make)).toBeNull();
    expect(createSkyBackground(new Texture(), sky('CUBE_GRID'), make)).toBeNull();
  });
});
