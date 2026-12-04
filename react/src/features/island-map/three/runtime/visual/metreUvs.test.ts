import { BoxGeometry, PlaneGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { boxUvsToMetres, planeUvsToMetres } from './metreUvs';

const range = (values: number[]) => [Math.min(...values), Math.max(...values)];

describe('metre UVs (LAI-ENV-04)', () => {
  it('makes one UV unit one metre on a plane', () => {
    const plane = new PlaneGeometry(8, 3);
    planeUvsToMetres(plane, 8, 3);
    const uv = plane.getAttribute('uv');
    const us = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
    const vs = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
    expect(range(us)).toEqual([0, 8]);
    expect(range(vs)).toEqual([0, 3]);
  });

  it('scales each box face by its own size', () => {
    const box = new BoxGeometry(4, 2, 6);
    boxUvsToMetres(box, 4, 2, 6);
    const uv = box.getAttribute('uv');
    const face = (index: number) => {
      const vertices = [0, 1, 2, 3].map((corner) => index * 4 + corner);
      return [
        Math.max(...vertices.map((vertex) => uv.getX(vertex))),
        Math.max(...vertices.map((vertex) => uv.getY(vertex))),
      ];
    };
    expect(face(0)).toEqual([6, 2]); // +X: depth by height
    expect(face(2)).toEqual([4, 6]); // +Y: width by depth
    expect(face(4)).toEqual([4, 2]); // +Z: width by height
  });
});
