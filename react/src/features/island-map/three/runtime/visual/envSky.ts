import { CubeTexture, EquirectangularReflectionMapping, SRGBColorSpace, type Texture } from 'three';
import type { ImageRender, SkyLayout } from '../../assets/envAssets';

/**
 * LAI-ENV-06 (Trello #278, ADR-074): an Asset Library sky as the scene background.
 *
 * - `EQUIRECTANGULAR` (2:1, and any sky with no layout): the image itself, mapped as an
 *   equirectangular background. Nothing is copied.
 * - `CUBE_STRIP` (6:1) and `CUBE_GRID` (3:2, A3): the faces are cut out on a canvas into a
 *   `CubeTexture`, in Three.js order +X, -X, +Y, -Y, +Z, -Z.
 *
 * Decorative and static (no motion, so nothing to do under reduced motion). Fog never touches a
 * background. Anything that cannot be built (no canvas, a wrong aspect) answers `null`, and the
 * authored background colour stays.
 */

export interface FaceRect {
  x: number;
  y: number;
  size: number;
}

/** Where each cube face sits in the image, in Three.js order (+X, -X, +Y, -Y, +Z, -Z). */
export function cubeFaceRects(
  layout: Exclude<SkyLayout, 'EQUIRECTANGULAR'>,
  width: number,
  height: number,
): FaceRect[] | null {
  if (layout === 'CUBE_STRIP') {
    const size = width / 6;
    if (Math.abs(size - height) > height * 0.01) return null;
    return [0, 1, 2, 3, 4, 5].map((index) => ({ x: index * size, y: 0, size }));
  }
  const size = width / 3;
  if (Math.abs(size - height / 2) > height * 0.01) return null;
  // A3: row 1 is +X, -X, +Y; row 2 is -Y, +Z, -Z.
  return [0, 1, 2, 3, 4, 5].map((index) => ({
    x: (index % 3) * size,
    y: Math.floor(index / 3) * size,
    size,
  }));
}

export interface SkyBackground {
  background: Texture;
  dispose(): void;
}

type CanvasFactory = (size: number) => HTMLCanvasElement | null;

function defaultCanvas(size: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

export function createSkyBackground(
  texture: Texture,
  render: ImageRender | undefined,
  makeCanvas: CanvasFactory = defaultCanvas,
): SkyBackground | null {
  const layout = render?.sky?.layout ?? 'EQUIRECTANGULAR';
  if (layout === 'EQUIRECTANGULAR') {
    const background = texture.clone();
    background.mapping = EquirectangularReflectionMapping;
    background.colorSpace = SRGBColorSpace;
    background.needsUpdate = true;
    return { background, dispose: () => background.dispose() };
  }
  const image = texture.image as CanvasImageSource & { width?: number; height?: number };
  const width = image?.width ?? 0;
  const height = image?.height ?? 0;
  if (!width || !height) return null;
  const rects = cubeFaceRects(layout, width, height);
  if (!rects) return null;
  const faces: HTMLCanvasElement[] = [];
  for (const rect of rects) {
    const canvas = makeCanvas(Math.round(rect.size));
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return null;
    context.drawImage(
      image,
      rect.x,
      rect.y,
      rect.size,
      rect.size,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    faces.push(canvas);
  }
  const background = new CubeTexture(faces);
  background.colorSpace = SRGBColorSpace;
  background.needsUpdate = true;
  return { background, dispose: () => background.dispose() };
}
