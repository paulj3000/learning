import type { BufferGeometry } from 'three';

/**
 * LAI-ENV-04: rewrites a plane's or a box's UVs so one UV unit is one metre, so a texture
 * repeats at its own metres per repeat on every face, whatever the mesh's size (E-1).
 * `PlaneGeometry(width, height)` and `BoxGeometry(width, height, depth)` with one segment
 * per side only, as the runtime builds them.
 */
export function planeUvsToMetres(geometry: BufferGeometry, width: number, height: number): void {
  scaleUvs(geometry, () => [width, height]);
}

/** Box faces in Three.js order: +X, -X (depth by height), +Y, -Y (width by depth), +Z, -Z. */
export function boxUvsToMetres(
  geometry: BufferGeometry,
  width: number,
  height: number,
  depth: number,
): void {
  const faces: [number, number][] = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
  scaleUvs(geometry, (vertex) => faces[Math.min(5, Math.floor(vertex / 4))]!);
}

function scaleUvs(geometry: BufferGeometry, sizeOf: (vertex: number) => [number, number]): void {
  const uv = geometry.getAttribute('uv');
  if (!uv) return;
  for (let index = 0; index < uv.count; index += 1) {
    const [u, v] = sizeOf(index);
    uv.setXY(index, uv.getX(index) * u, uv.getY(index) * v);
  }
  uv.needsUpdate = true;
}
