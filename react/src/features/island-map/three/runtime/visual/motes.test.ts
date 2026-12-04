import { describe, expect, it, vi } from 'vitest';
import type { EffectSpec } from '../locationManifest';
import { AdditiveBlending, NormalBlending, Texture } from 'three';
import { createMoteField, moteCountFor, moteHomes, risenHeight } from './motes';

const EFFECT: EffectSpec = {
  kind: 'MOTES',
  id: 'dust',
  area: { id: 'dust:area', minX: 0, maxX: 4, minZ: 0, maxZ: 2 },
  minY: 0.5,
  maxY: 2.5,
  color: 0xffe6a8,
  count: 60,
  seed: 3,
};

describe('motes', () => {
  it('caps the count by tier, with none at LOW', () => {
    expect(moteCountFor(EFFECT, 'LOW')).toBe(0);
    expect(moteCountFor(EFFECT, 'MEDIUM')).toBe(40);
    expect(moteCountFor(EFFECT, 'HIGH')).toBe(60);
    expect(createMoteField(EFFECT, 'LOW')).toBeNull();
  });

  it('scatters homes inside the volume, the same way every time', () => {
    const { homes } = moteHomes(EFFECT, 40);
    expect(moteHomes(EFFECT, 40).homes).toEqual(homes);
    for (let i = 0; i < 40; i += 1) {
      expect(homes[i * 3]).toBeGreaterThanOrEqual(0);
      expect(homes[i * 3]).toBeLessThanOrEqual(4);
      expect(homes[i * 3 + 1]).toBeGreaterThanOrEqual(0.5);
      expect(homes[i * 3 + 1]).toBeLessThanOrEqual(2.5);
      expect(homes[i * 3 + 2]).toBeGreaterThanOrEqual(0);
      expect(homes[i * 3 + 2]).toBeLessThanOrEqual(2);
    }
  });

  it('drifts as a pure function of time and stays near home', () => {
    const field = createMoteField(EFFECT, 'MEDIUM');
    if (!field) throw new Error('expected motes at MEDIUM');
    const positions = () =>
      Array.from(field.points.geometry.getAttribute('position').array as Float32Array);
    field.setTime(1);
    const atOne = positions();
    field.setTime(5);
    expect(positions()).not.toEqual(atOne);
    field.setTime(1);
    expect(positions()).toEqual(atOne);
    const { homes } = moteHomes(EFFECT, 40);
    atOne.forEach((value, index) => expect(Math.abs(value - homes[index])).toBeLessThan(0.2));
  });

  it('releases its geometry and material', () => {
    const field = createMoteField(EFFECT, 'HIGH');
    if (!field) throw new Error('expected motes at HIGH');
    const geometry = vi.spyOn(field.points.geometry, 'dispose');
    const material = vi.spyOn(field.points.material as { dispose(): void }, 'dispose');
    field.dispose();
    expect(geometry).toHaveBeenCalledTimes(1);
    expect(material).toHaveBeenCalledTimes(1);
  });
});

describe('motes with an Asset Library particle image and rise (LAI-ENV-06)', () => {
  const smoke: EffectSpec = {
    kind: 'MOTES',
    id: 'smoke',
    area: { id: 'smoke:area', minX: 0, maxX: 1, minZ: 0, maxZ: 1 },
    minY: 0,
    maxY: 2,
    color: 0x888888,
    count: 10,
    riseSpeed: 0.5,
    particleAssetId: 'tr-smoke-puff',
  };

  it('rises and wraps within the band, and falls when negative', () => {
    expect(risenHeight(0.5, 0, 2, 0.5, 1)).toBeCloseTo(1);
    expect(risenHeight(1.5, 0, 2, 0.5, 2)).toBeCloseTo(0.5);
    expect(risenHeight(0.5, 0, 2, -0.5, 2)).toBeCloseTo(1.5);
    expect(risenHeight(0.5, 0, 2, 0, 9)).toBe(0.5);
  });

  it('moves motes upward over time', () => {
    const field = createMoteField(smoke, 'HIGH')!;
    field.setTime(0);
    const position = field.points.geometry.getAttribute('position');
    const before = position.getY(0);
    field.setTime(0.5);
    expect(position.getY(0)).not.toBeCloseTo(before);
    field.dispose();
  });

  it('draws the image untinted with its blending and opacity, and frees its clone', () => {
    const field = createMoteField(smoke, 'HIGH')!;
    const shared = new Texture();
    field.useImage(shared, 'NORMAL', 0.6);
    const material = field.points.material as import('three').PointsMaterial;
    expect(material.map).not.toBe(shared);
    expect(material.map!.source).toBe(shared.source);
    expect(material.color.getHex()).toBe(0xffffff);
    expect(material.blending).toBe(NormalBlending);
    expect(material.opacity).toBe(0.6);
    field.useImage(shared, 'ADDITIVE', 1);
    expect(material.blending).toBe(AdditiveBlending);
    const disposed = vi.fn();
    material.map!.addEventListener('dispose', disposed);
    field.dispose();
    expect(disposed).toHaveBeenCalledTimes(1);
  });
});
