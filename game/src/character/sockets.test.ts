import { describe, expect, it } from 'vitest';
import {
  AVATAR_SOCKETS,
  CANONICAL_SOCKET_IDS,
  fromCanonicalSocket,
  toCanonicalSocket,
  validateAvatarDefinition,
} from './avatar';

describe('canonical sockets (cae.v0 section 5)', () => {
  it('has five engine sockets, one per canonical id, including feet', () => {
    expect(AVATAR_SOCKETS).toHaveLength(5);
    expect(AVATAR_SOCKETS).toContain('feet');
    expect(AVATAR_SOCKETS.map(toCanonicalSocket).sort()).toEqual([...CANONICAL_SOCKET_IDS].sort());
  });

  it('maps the dotted hand names both ways and leaves the rest alone', () => {
    expect(toCanonicalSocket('hand.left')).toBe('hand_left');
    expect(toCanonicalSocket('hand.right')).toBe('hand_right');
    for (const id of CANONICAL_SOCKET_IDS) {
      const socket = fromCanonicalSocket(id);
      expect(socket).toBeDefined();
      expect(toCanonicalSocket(socket!)).toBe(id);
    }
  });

  it('refuses ids that are not canonical, including the dotted forms', () => {
    for (const id of ['hand.left', 'hand.right', 'face', '', 'Head']) {
      expect(fromCanonicalSocket(id)).toBeUndefined();
    }
  });

  it('a definition may name a feet socket and still refuses an unknown one', () => {
    const base = {
      id: 'a',
      assetId: 'a',
      eyeHeight: 1.2,
      animationMap: {},
      sockets: { feet: 'Foot_L' },
    };
    const ok = validateAvatarDefinition(base);
    const bad = validateAvatarDefinition({ ...base, sockets: { wings: 'Wing' } });
    expect(JSON.stringify(ok)).not.toContain('is not a socket');
    expect(JSON.stringify(bad)).toContain('is not a socket');
  });
});
