import { describe, expect, it } from 'vitest';
import type { ThreeLocationManifest } from './locationManifest';
import { sceneExit } from './ThreeLocationWorldView';

/**
 * LAI-NAV-03, owner decision D-NAV-3 (2026-12-07): leaving North Pole Village returns the child
 * to the North Pole Realm page under its own named exit, like Firepeak's named harbor exit. The
 * authored "Go back to the harbor" label never names a link that does not go to the harbor.
 */
const CHILD = 'child-1';
const sceneOf = (regionId: string) =>
  ({
    regionId,
    title: regionId,
    copy: { altNav: { label: 'Go back to the harbor', to: '' } },
  }) as unknown as ThreeLocationManifest;

describe('sceneExit for the LAI 03 scenes (D-NAV-3, D1-R)', () => {
  it('returns North Pole Village to the North Pole Realm page, named', () => {
    expect(sceneExit(CHILD, sceneOf('north-pole-village'))).toEqual({
      href: `/island/${CHILD}/realms/north-pole`,
      label: 'Back to North Pole',
    });
  });

  it('keeps that named exit when the North Pole Realm card carried its page', () => {
    expect(
      sceneExit(CHILD, sceneOf('north-pole-village'), `/island/${CHILD}/realms/north-pole`),
    ).toEqual({ href: `/island/${CHILD}/realms/north-pole`, label: 'Back to North Pole' });
  });

  it.each(['firepeak-volcano', 'firepeak-heart', 'dragons-sanctuary', 'fossil-ridge-camp'])(
    'returns %s to Welcome Harbor, named as the harbor',
    (regionId) => {
      expect(sceneExit(CHILD, sceneOf(regionId))).toEqual({
        href: `/island/${CHILD}`,
        label: 'Back to Welcome Harbor',
      });
    },
  );

  it('never calls the North Pole exit a harbor exit', () => {
    expect(sceneExit(CHILD, sceneOf('north-pole-village'))?.label).not.toMatch(/harbor/i);
  });
});
