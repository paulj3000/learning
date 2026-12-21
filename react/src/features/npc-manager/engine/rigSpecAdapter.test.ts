import { describe, expect, it } from 'vitest';
import { jointMapFromRig, socketOffsetsFromRig } from './rigSpecAdapter';
import { JOINT_PROFILES } from './rigCompatibility';

describe('rig spec adapter', () => {
  it('converts rotation degrees to radians and keeps defaults out', () => {
    const out = socketOffsetsFromRig({
      head: { position: [0, 0.2, 0], rotation: [180, 0, 0] },
      back: { scale: [1, 1, 0] },
      tail: { position: [1, 1, 1] },
    });
    expect(out.head?.position).toEqual([0, 0.2, 0]);
    expect(out.head?.rotation?.[0]).toBeCloseTo(Math.PI);
    expect(out.back).toEqual({}); // a zero scale is refused
    expect('tail' in out).toBe(false); // not a canonical socket
  });
  it('drops malformed input instead of throwing', () => {
    expect(socketOffsetsFromRig(null)).toEqual({});
    expect(socketOffsetsFromRig({ head: { position: [0, 'x', 0] } })).toEqual({ head: {} });
  });
  it('accepts a complete joint map only', () => {
    const full = { ...JOINT_PROFILES['d21-test-rig'] };
    expect(jointMapFromRig(full)).toEqual(full);
    const partial: Record<string, string> = { ...full };
    delete partial.head;
    expect(jointMapFromRig(partial)).toBeNull();
    expect(jointMapFromRig('x')).toBeNull();
  });
});
